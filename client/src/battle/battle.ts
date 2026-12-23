import type { BattleActRequest, BattleRewards, BattleRound, BattleStarted, ErrorCode, Fighter, Outcome, Skill, Step } from "@protocol";
import { RefusedError } from "../net/connection.ts";

const STEP_MS = 650;
const LONGEST_ROUND_MS = 9000;
const ROUND_END_MS = 450;

/**
 * choosing: waiting for the player. waiting: an order is on its way. playing: a round is being shown.
 * finishing: asking for the rewards. done: the summary can be shown.
 */
export type BattlePhase = "choosing" | "waiting" | "playing" | "finishing" | "done";

export interface BattlePort {
  act(order: BattleActRequest): Promise<unknown>;
  finish(): Promise<BattleRewards>;
  onRefused(code: ErrorCode): void;
  /** The server no longer holds the character in this battle. */
  onReleased(): void;
}

interface Playback {
  readonly round: BattleRound;
  readonly stepMs: number;
  readonly index: number;
  readonly nextAt: number;
}

const isUp = (fighter: Fighter | undefined): fighter is Fighter => fighter !== undefined && fighter.hp > 0;

/** One battle: takes orders, and shows each round step by step before the next choice. */
export class Battle {
  readonly ownPlace: number;
  private readonly turnMs: number;
  private current: BattlePhase = "choosing";
  private shown: readonly Fighter[];
  private step: Step | undefined;
  private playback: Playback | undefined;
  private queue: readonly BattleRound[] = [];
  private choiceEndsAt: number;
  private result: Outcome | undefined;
  private reward: BattleRewards | undefined;
  private aimed: { readonly enemy?: number; readonly ally?: number; readonly last?: number } = {};

  constructor(
    started: BattleStarted,
    private readonly port: BattlePort,
    private readonly now: () => number = () => performance.now(),
  ) {
    this.ownPlace = started.ownPlace;
    this.turnMs = started.turnSeconds * 1000;
    this.shown = started.fighters;
    this.choiceEndsAt = now() + this.turnMs;
  }

  get phase(): BattlePhase {
    return this.current;
  }
  get fighters(): readonly Fighter[] {
    return this.shown;
  }
  /** The step on screen now. A new object for every step. */
  get currentStep(): Step | undefined {
    return this.step;
  }
  get outcome(): Outcome | undefined {
    return this.result;
  }
  get rewards(): BattleRewards | undefined {
    return this.reward;
  }
  get secondsLeft(): number {
    return Math.max(0, Math.ceil((this.choiceEndsAt - this.now()) / 1000));
  }
  get me(): Fighter | undefined {
    return this.fighterAt(this.ownPlace);
  }

  /** The enemy the player tapped, or the first one still standing. */
  get enemyTarget(): number {
    const tapped = this.fighterAt(this.aimed.enemy);
    return (isUp(tapped) ? tapped : this.shown.find((one) => one.side === "enemy" && isUp(one)))?.place ?? 0;
  }
  get allyTarget(): number {
    return this.fighterAt(this.aimed.ally)?.place ?? this.ownPlace;
  }

  aim(place: number): void {
    const fighter = this.fighterAt(place);
    if (fighter) this.aimed = { ...this.aimed, [fighter.side]: place, last: place };
  }

  attack(): Promise<void> {
    return this.order({ action: "attack", target: this.enemyTarget });
  }
  defend(): Promise<void> {
    return this.order({ action: "defend" });
  }
  escape(): Promise<void> {
    return this.order({ action: "escape" });
  }
  useItem(itemId: string): Promise<void> {
    return this.order({ action: "item", itemId });
  }
  useSkill(skill: Skill): Promise<void> {
    return this.order({ action: "skill", skillId: skill.id, target: this.targetOf(skill) });
  }

  receive(round: BattleRound): void {
    this.queue = [...this.queue, round];
    if (!this.playback) this.playNext();
  }

  tick(): void {
    const { playback } = this;
    if (!playback || this.now() < playback.nextAt) return;
    const { round, index, stepMs } = playback;
    const step = round.steps[index];
    if (!step) return this.endRound(round);
    this.step = step;
    this.shown = this.shown.map((fighter) => {
      if (step.kind === "defeated") return fighter.place === step.place ? { ...fighter, hp: 0 } : fighter;
      return fighter.place === step.target && !step.missed ? { ...fighter, hp: step.targetHp } : fighter;
    });
    const isLast = index === round.steps.length - 1;
    this.playback = { ...playback, index: index + 1, nextAt: this.now() + stepMs + (isLast ? ROUND_END_MS : 0) };
  }

  private fighterAt(place: number | undefined): Fighter | undefined {
    return this.shown.find((fighter) => fighter.place === place);
  }

  private targetOf(skill: Skill): number {
    switch (skill.target) {
      case "self":
        return this.ownPlace;
      case "ally":
      case "all_allies":
        return this.allyTarget;
      case "other":
        return this.aimed.last ?? this.enemyTarget;
      default:
        return this.enemyTarget;
    }
  }

  private async order(order: Pick<BattleActRequest, "action"> & Partial<BattleActRequest>): Promise<void> {
    if (this.current !== "choosing") return;
    this.current = "waiting";
    try {
      await this.port.act({ target: 0, skillId: 0, itemId: "", ...order });
    } catch (error) {
      if (!(error instanceof RefusedError)) return;
      if (error.code === "not_in_battle") return this.finish();
      if (this.isWaiting()) this.current = "choosing";
      this.port.onRefused(error.code);
    }
  }

  /** A round may have arrived while an order was on its way. */
  private isWaiting(): boolean {
    return this.current === "waiting";
  }

  private playNext(): void {
    const [round, ...rest] = this.queue;
    if (!round) return;
    this.queue = rest;
    this.current = "playing";
    const stepMs = Math.min(STEP_MS, LONGEST_ROUND_MS / Math.max(round.steps.length, 1));
    this.playback = { round, stepMs, index: 0, nextAt: this.now() };
  }

  private endRound(round: BattleRound): void {
    this.playback = undefined;
    this.step = undefined;
    this.shown = round.fighters;
    if (round.ended) {
      this.result = round.outcome || undefined;
      void this.finish();
      return;
    }
    this.current = "choosing";
    this.choiceEndsAt = this.now() + this.turnMs;
    this.playNext();
  }

  private async finish(): Promise<void> {
    this.current = "finishing";
    try {
      this.reward = await this.port.finish();
    } catch (error) {
      if (!(error instanceof RefusedError)) return;
      if (error.code === "in_battle") {
        this.current = "choosing";
        return;
      }
    }
    this.current = "done";
    this.port.onReleased();
  }
}
