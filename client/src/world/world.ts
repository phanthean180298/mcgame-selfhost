import type { ErrorCode, EventMessage, Gate, MapInfo, WorldEntered } from "@protocol";
import { RefusedError } from "../net/connection.ts";
import { clampToMap, distance, roundPoint, samePoint, type Point } from "./geometry.ts";
import { advance, glideTo, headingTo, placedAt, standing, type Track } from "./track.ts";

export const WALK_SPEED = 300;
/** Counted from the reply, so two points can never reach the server less than 600 ms apart. */
const MOVE_GAP_MS = 610;
const GATE_GAP_MS = 1200;
/** Inside the server's 200 units, with room for rounding. */
const GATE_REACH = 180;
/** On a bad line the character waits here instead of walking away from what the server knows. */
const MAX_LEAD = 600;
const MAX_STEP_MS = 1000;

export interface WorldPort {
  move(point: Point): Promise<unknown>;
  useGate(gateId: string): Promise<unknown>;
  goSafe(): Promise<unknown>;
  onRefused(code: ErrorCode): void;
}

/** One visit to one map. A new `world.entered` always makes a new World. */
export class World {
  readonly map: MapInfo;
  private self: Track;
  private others: ReadonlyMap<string, Track>;
  private accepted: Point;
  private isLed = false;
  private isBusy = false;
  private isHeld = false;
  private gateId: string | undefined;
  private nextMoveAt: number;
  private nextGateAt: number;
  private nextSafeAt = 0;
  private lastTick: number | undefined;

  constructor(
    entered: WorldEntered,
    private readonly port: WorldPort,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.map = entered.map;
    // The server counts from the last move or gate on the map before this one.
    this.nextMoveAt = now() + MOVE_GAP_MS;
    this.nextGateAt = now() + GATE_GAP_MS;
    this.self = standing(entered.self);
    this.accepted = this.self.at;
    this.others = new Map(entered.others.map((actor) => [actor.id, standing(actor)]));
  }

  get me(): Track {
    return this.self;
  }

  get everyone(): readonly Track[] {
    return [...this.others.values(), this.self];
  }

  get otherCount(): number {
    return this.others.size;
  }

  get gateInReach(): Gate | undefined {
    return this.map.gates
      .filter((gate) => distance(gate, this.self.at) <= GATE_REACH)
      .sort((a, b) => distance(a, this.self.at) - distance(b, this.self.at))[0];
  }

  walkTo(point: Point): void {
    this.gateId = undefined;
    this.headTo(point);
  }

  /** Walks to the gate if needed, then goes through it. */
  passGate(gateId: string): void {
    const gate = this.map.gates.find((candidate) => candidate.id === gateId);
    if (!gate) return;
    this.gateId = gateId;
    this.headTo(gate);
  }

  stop(): void {
    this.gateId = undefined;
    this.self = placedAt(this.self, this.self.at);
  }

  /** A battle has begun: nobody walks until `release`. */
  hold(): void {
    this.stop();
    this.isHeld = true;
  }

  release(): void {
    this.isHeld = false;
    this.nextMoveAt = this.now() + MOVE_GAP_MS;
  }

  /** The server answers with an instant move of this character. */
  async goSafe(): Promise<void> {
    if (this.isHeld || this.now() < this.nextSafeAt) return;
    this.stop();
    this.nextSafeAt = this.now() + GATE_GAP_MS;
    try {
      await this.port.goSafe();
    } catch (error) {
      if (error instanceof RefusedError) this.port.onRefused(error.code);
    } finally {
      this.nextMoveAt = this.now() + MOVE_GAP_MS;
    }
  }

  handle(message: EventMessage): void {
    switch (message.event) {
      case "world.actor_joined": {
        const { actor } = message.data;
        if (actor.id !== this.self.actor.id) this.others = new Map(this.others).set(actor.id, standing(actor));
        break;
      }
      case "world.actor_left": {
        const { actorId } = message.data;
        this.others = new Map([...this.others].filter(([id]) => id !== actorId));
        break;
      }
      case "world.actor_moved": {
        const { actorId, x, y, instant } = message.data;
        const shift = (track: Track): Track => (instant ? placedAt : glideTo)(track, { x, y });
        if (actorId === this.self.actor.id) {
          this.gateId = undefined;
          this.accepted = { x, y };
          this.isLed = true;
          this.self = shift(this.self);
          break;
        }
        const track = this.others.get(actorId);
        if (track) this.others = new Map(this.others).set(actorId, shift(track));
        break;
      }
    }
  }

  tick(): void {
    const now = this.now();
    const seconds = Math.min(now - (this.lastTick ?? now), MAX_STEP_MS) / 1000;
    this.lastTick = now;
    this.others = new Map([...this.others].map(([id, track]) => [id, advance(track, seconds)]));
    if (this.isLed || distance(this.self.at, this.accepted) < MAX_LEAD) this.self = advance(this.self, seconds);
    this.report(now);
  }

  private headTo(point: Point): void {
    if (this.isHeld) return;
    this.isLed = false;
    this.self = headingTo(this.self, clampToMap(point, this.map), WALK_SPEED);
  }

  private report(now: number): void {
    if (this.isBusy || this.isLed || this.isHeld) return;
    const gate = this.map.gates.find((candidate) => candidate.id === this.gateId);
    if (gate && distance(this.accepted, gate) <= GATE_REACH) {
      if (now >= this.nextGateAt) void this.sendGate(gate.id);
      return;
    }
    const point = clampToMap(roundPoint(this.self.at), this.map);
    if (now >= this.nextMoveAt && !samePoint(point, this.accepted)) void this.sendMove(point);
  }

  private async sendMove(point: Point): Promise<void> {
    this.isBusy = true;
    try {
      await this.port.move(point);
      if (!this.isLed) this.accepted = point;
    } catch (error) {
      if (error instanceof RefusedError) this.putBack(error.code);
    } finally {
      this.nextMoveAt = Math.max(this.nextMoveAt, this.now() + MOVE_GAP_MS);
      this.isBusy = false;
    }
  }

  private async sendGate(gateId: string): Promise<void> {
    this.isBusy = true;
    this.self = placedAt(this.self, this.self.at);
    try {
      await this.port.useGate(gateId);
      this.gateId = undefined;
    } catch (error) {
      if (!(error instanceof RefusedError)) return;
      if (error.code === "too_fast") return;
      this.gateId = undefined;
      this.port.onRefused(error.code);
    } finally {
      this.nextGateAt = this.now() + GATE_GAP_MS;
      this.isBusy = false;
    }
  }

  /** After any refusal the server still has the last accepted point. */
  private putBack(code: ErrorCode): void {
    if (this.isLed) return;
    const { to } = this.self;
    this.self = placedAt(this.self, this.accepted);
    if (code === "too_fast") {
      this.self = headingTo(this.self, to, WALK_SPEED);
      return;
    }
    this.gateId = undefined;
    if (!this.isHeld) this.port.onRefused(code);
  }
}
