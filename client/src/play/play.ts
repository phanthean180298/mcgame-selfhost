import type { Bag, BagItem, ChatMessage, ChatScope, ErrorCode, EventMessage, OperationName, Operations, SelfState, Skill, WorldEntered } from "@protocol";
import { Battle } from "../battle/battle.ts";
import { RefusedError } from "../net/connection.ts";
import { World } from "../world/world.ts";

const CHAT_KEPT = 100;
const SAY_GAP_MS = 1200;
const USE_GAP_MS = 900;
const TAKE_OFF_GAP_MS = 1200;
/** One battle or one gift can change many things in the bag at once. */
const BAG_DELAY_MS = 400;

/** The server has one code for every item it refuses; for equipment the likely reasons are known. */
export type PlayProblem = ErrorCode | "cannot_wear";

export interface PlayPort {
  request<K extends OperationName>(op: K, data: Operations[K]["request"]): Promise<Operations[K]["reply"]>;
  onRefused(problem: PlayProblem): void;
}

/** What one character has while it is in the game. Outlives maps, battles and lost connections. */
export class Play {
  private place: World;
  private fight: Battle | undefined;
  private numbers: SelfState | undefined;
  private said: readonly ChatMessage[] = [];
  private things: Bag = { items: [] };
  private known: readonly Skill[] = [];
  private bagTimer: ReturnType<typeof setTimeout> | undefined;
  private isBagBusy = false;
  private bagFreeAt = 0;
  private sayFreeAt = 0;

  constructor(entered: WorldEntered, private readonly port: PlayPort) {
    this.place = this.createWorld(entered);
  }

  get world(): World {
    return this.place;
  }
  get battle(): Battle | undefined {
    return this.fight;
  }
  get self(): SelfState | undefined {
    return this.numbers;
  }
  get chat(): readonly ChatMessage[] {
    return this.said;
  }
  get bag(): Bag {
    return this.things;
  }
  get skills(): readonly Skill[] {
    return this.known;
  }
  get canSay(): boolean {
    return Date.now() >= this.sayFreeAt;
  }
  get canTouchBag(): boolean {
    return !this.isBagBusy && !this.fight && Date.now() >= this.bagFreeAt;
  }
  get isDefeated(): boolean {
    return this.numbers?.hp === 0 && !this.fight;
  }

  /** After a gate, or after coming back from a lost connection. */
  enterWorld(entered: WorldEntered): void {
    this.place = this.createWorld(entered);
    if (this.fight?.phase !== "done") this.fight = undefined;
  }

  /** Once per connection: what the server does not send on its own. */
  loadOwnThings(): void {
    void this.loadSkills();
    void this.loadBag();
  }

  handle(message: EventMessage): void {
    switch (message.event) {
      case "self.changed": {
        const hasNewLevel = this.numbers !== undefined && this.numbers.level !== message.data.level;
        this.numbers = message.data;
        if (hasNewLevel) void this.loadSkills();
        break;
      }
      case "chat.message":
        this.said = [...this.said, message.data].slice(-CHAT_KEPT);
        break;
      case "battle.started":
        this.place.hold();
        this.fight = new Battle(message.data, {
          act: (order) => this.port.request("battle.act", order),
          finish: () => this.port.request("battle.finish", {}),
          onRefused: (code) => this.port.onRefused(code),
          onReleased: () => this.place.release(),
        });
        break;
      case "battle.round":
        this.fight?.receive(message.data);
        break;
      case "bag.changed":
        clearTimeout(this.bagTimer);
        this.bagTimer = setTimeout(() => void this.loadBag(), BAG_DELAY_MS);
        break;
      default:
        this.place.handle(message);
    }
  }

  tick(): void {
    this.place.tick();
    this.fight?.tick();
  }

  closeBattle(): void {
    if (this.fight?.phase === "done") this.fight = undefined;
  }

  /** True when the server took the message; it comes back as an event. */
  async say(scope: ChatScope, line: string): Promise<boolean> {
    if (!this.canSay) return false;
    this.sayFreeAt = Date.now() + SAY_GAP_MS;
    return (await this.ask("chat.say", { scope, text: line })) !== undefined;
  }

  use(item: BagItem): Promise<void> {
    return this.touchBag("bag.use", item, USE_GAP_MS);
  }

  takeOff(item: BagItem): Promise<void> {
    return this.touchBag("bag.take_off", item, TAKE_OFF_GAP_MS);
  }

  leave(): void {
    clearTimeout(this.bagTimer);
  }

  private createWorld(entered: WorldEntered): World {
    return new World(entered, {
      move: (point) => this.port.request("world.move", { x: point.x, y: point.y }),
      useGate: (gateId) => this.port.request("world.use_gate", { gateId }),
      goSafe: () => this.port.request("world.go_safe", {}),
      onRefused: (code) => this.port.onRefused(code),
    });
  }

  private async touchBag(op: "bag.use" | "bag.take_off", { id, kind }: BagItem, gapMs: number): Promise<void> {
    if (!this.canTouchBag) return;
    this.isBagBusy = true;
    const isPuttingOn = op === "bag.use" && kind === "equipment";
    const bag = await this.ask(op, { id }, (code) => (isPuttingOn && code === "not_usable" ? "cannot_wear" : code));
    if (bag) this.things = bag;
    this.isBagBusy = false;
    this.bagFreeAt = Date.now() + gapMs;
  }

  private async loadBag(): Promise<void> {
    this.things = (await this.ask("bag.list", {})) ?? this.things;
  }

  private async loadSkills(): Promise<void> {
    this.known = (await this.ask("battle.skills", {}))?.skills ?? this.known;
  }

  /** Nothing when refused or cut off; the player has then been told by the toast or the reconnect note. */
  private async ask<K extends OperationName>(
    op: K,
    data: Operations[K]["request"],
    explain: (code: ErrorCode) => PlayProblem = (code) => code,
  ): Promise<Operations[K]["reply"] | undefined> {
    try {
      return await this.port.request(op, data);
    } catch (error) {
      if (error instanceof RefusedError) this.port.onRefused(explain(error.code));
      return undefined;
    }
  }
}
