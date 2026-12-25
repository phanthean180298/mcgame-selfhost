/** "Mạo Hiểm Bí Cảnh": a walk of 103 places by dice. What the server says about it, and the state of the walk. */
import { dict, listOf } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import type { Session } from "./session.ts";

export const [LAST_PLACE, MOST_BOUGHT, PLAIN, LUCKY] = [103, 50, 1, 2];
export const PRICES: Readonly<Record<number, number>> = { [PLAIN]: 20, [LUCKY]: 50 };
/** What stands here never goes away. */
const STAYS: ReadonlySet<number> = new Set([14, 34, 49, 57, 64, 90]);
/** Seconds between two throws of the automatic walk, and after a trap. */
const [PAUSE, TRAP_PAUSE] = [120, 420];
const LOG_LINES = 60;
export interface Place { readonly x: number; readonly y: number; readonly look: string; readonly tip: string }
export interface RealmData { readonly ground: string; readonly faces: readonly string[]; readonly tray: string; readonly holds: Readonly<Record<number, string>>; readonly places: readonly Place[]; readonly words: readonly string[] }
export interface Walk {
  readonly at: number; readonly gone: ReadonlySet<number>; readonly plain: number; readonly lucky: number; readonly bought: number;
  /** Buy without asking, for the plain and the lucky dice. */
  readonly quiet: readonly [boolean, boolean];
  /** What holds the walker: 0 nothing, 1 a wound, 14 to 17 a trap. */
  readonly hold: number; readonly isAuto: boolean;
}
export interface RankRow { readonly rank: number; readonly name: string; readonly value: number }
export interface Friend { readonly id: number; readonly name: string }
/** What waited at the place where the walker stopped. */
export interface Stop { readonly kind: number; readonly value: number }

const quietOf = (value: Value | undefined): readonly [boolean, boolean] => { const all = dict(value); return [Number(all.pt) === 1, Number(all.xy) === 1]; };
export function walkOf(board: Value | undefined, hold: Value | undefined, auto: Value | undefined): Walk {
  const all = dict(board);
  return {
    at: Number(all.atGridNum) || 1, gone: new Set(listOf(all.haveGo).map(Number).filter((place) => !STAYS.has(place))), plain: Number(all.ptSZnum) || 0, lucky: Number(all.xySZnum) || 0, bought: Number(all.allSZBuyNum) || 0,
    quiet: quietOf(all.check), hold: dict(hold).flag ? 0 : Number(dict(hold).type) || 0, isAuto: Boolean(dict(auto).play),
  };
}
/** The walk after some steps, with the place where it ends used up. */
export const walked = (walk: Walk, steps: number): Walk => { const at = Math.min(LAST_PLACE, walk.at + steps); return { ...walk, at, gone: STAYS.has(at) ? walk.gone : new Set([...walk.gone, at]) }; };
export const [START_AGAIN, FIGHT, PORTAL, SPRING] = [6, 7, 9, 13];
/** Where the walker stands once the stop is settled. */
export const settled = (walk: Walk, { kind, value }: Stop): Walk => kind === START_AGAIN ? { ...walk, at: 1, gone: new Set() } : kind === PORTAL || kind === SPRING ? { ...walk, at: value } : kind === FIGHT && value === 0 ? { ...walk, hold: walk.hold || 1 } : walk;
export const pauseAfter = (hold: number): number => (hold >= 14 ? TRAP_PAUSE : PAUSE);
const rowsOf = (value: Value | undefined, column: string): readonly RankRow[] => listOf(value).map((row) => { const one = dict(row); return { rank: Number(one.rank), name: String(one.name ?? ""), value: Number(one[column]) || 0 }; });

export class SecretRealm {
  walk: Walk | undefined;
  scores: readonly RankRow[] = [];
  speeds: readonly RankRow[] = [];
  friends: readonly Friend[] = [];
  log: readonly string[] = [];
  /** Throws left of the automatic walk, as far as this window knows. */
  autoLeft = 0;
  nextAt = 0;
  changed: () => void = () => undefined;
  stopped: (stop: Stop) => void = () => undefined;
  held: (hold: number) => void = () => undefined;
  thrown: (steps: number) => void = () => undefined;
  noted: (index: number) => void = () => undefined;
  priced: (what: "rescue" | "hurry", gold: number) => void = () => undefined;
  called: (name: string, id: number) => void = () => undefined;
  rescued: () => void = () => undefined;

  constructor(private readonly session: Session) {
    session.listen("onSecretTreasureHuntGetData", (board, hold, auto) => {
      this.walk = walkOf(board, hold, auto);
      if (this.walk.isAuto && this.nextAt === 0) this.wait();
      this.changed();
    });
    session.listen("onSetSecTreaHuntSZnum", (value) => { const all = dict(value); this.put({ plain: Number(all.pt) || 0, lucky: Number(all.xy) || 0, bought: Number(all.all) || 0, quiet: quietOf(all.check) }); });
    session.listen("onSetSecTreaHuntIfCheck", (value) => this.put({ quiet: quietOf(value) }));
    session.listen("onSetSecTreaHuntCanPlay", (free, hold) => {
      const [before, now] = [this.walk?.hold ?? 0, free ? 0 : Number(hold) || 1];
      this.put({ hold: now });
      if (now === 0 || now === before) return;
      if (this.walk?.isAuto) this.wait();
      this.held(now);
    });
    session.listen("onSetSecTreaHuntPlayStop", (kind, value) => {
      const stop = { kind: Number(kind), value: Number(value) || 0 };
      if (this.walk) this.walk = settled(this.walk, stop);
      if (this.walk?.isAuto) this.wait();
      this.stopped(stop);
      this.changed();
    });
    session.listen("onSetSecTreaHuntAutoPlay", (on) => { if (on) this.wait(); else [this.autoLeft, this.nextAt] = [0, 0]; this.put({ isAuto: Boolean(on) }); });
    session.listen("onSecTreaHuntAutoPlay", (steps) => {
      this.autoLeft = Math.max(0, this.autoLeft - 1);
      this.nextAt = 0;
      if (this.walk) this.put({ plain: Math.max(0, this.walk.plain - 1), hold: 0 });
      this.thrown(Number(steps) || 0);
    });
    session.listen("onSetSecTreaHuntJieChuGold", (gold) => this.priced("rescue", Number(gold) || 0));
    session.listen("onSetSecTreaHuntGold", (gold) => this.priced("hurry", Number(gold) || 0));
    session.listen("onSTHSysMidNote", (index) => this.noted(Number(index)));
    session.listen("onGetSTHScoreRank", (rows) => { this.scores = rowsOf(rows, "score"); this.changed(); });
    session.listen("onGetSTHSpeedRank", (rows) => { this.speeds = rowsOf(rows, "time"); this.changed(); });
    session.listen("onGetOnlFriend", (rows) => { this.friends = listOf(rows).map((row) => ({ id: Number(dict(row).cid), name: String(dict(row).name ?? "") })); this.changed(); });
    session.listen("OnSTHForHelp", (name, id) => this.called(String(name), Number(id)));
    session.listen("STHcancelTripResult", () => { session.sendOnly("friendSecTreaHuntJiechu"); this.rescued(); });
  }
  private wait(): void { this.nextAt = Date.now() + pauseAfter(this.walk?.hold ?? 0) * 1000; }
  private put(news: Partial<Walk>): void { if (this.walk) { this.walk = { ...this.walk, ...news }; this.changed(); } }
  note(words: string): void { this.log = [...this.log, words].slice(-LOG_LINES); this.changed(); }

  async mayEnter(): Promise<boolean> { const answer = await this.session.ask("sthPlayIsInGroup"); return Boolean(answer.openflag && answer.group); }
  read(): void { this.session.sendOnly("getSecretTreasureHuntData"); }
  /** Steps of a throw. Nothing when it was refused. */
  async throw(die: number, number = 0): Promise<number> {
    const { num } = die === PLAIN ? await this.session.ask("SecretTreasureHuntGo") : await this.session.ask("SecretTreasureHuntGoXY", number);
    const steps = Number(num) || 0;
    if (steps > 0 && this.walk) this.put(die === PLAIN ? { plain: this.walk.plain - 1 } : { lucky: this.walk.lucky - 1 });
    return steps;
  }
  /** The figure has arrived: now the server says what waits there. */
  arrive(steps: number): void { if (this.walk) this.walk = walked(this.walk, steps); this.session.sendOnly("afterSTHPlayerStop"); }
  buy(die: number, count: number): void { this.session.sendOnly("buySecTreaHuntSZ", die, count); }
  setQuiet(die: number, quiet: boolean): void { this.session.sendOnly("setSTHIfCheck", die, quiet ? 1 : 0); }
  askRescue(): void { this.session.sendOnly("getTreaHuntJiechuGold"); }
  payRescue(): void { this.session.sendOnly("SecTreaHuntGoldJiechu"); }
  readRanks(): void { this.session.sendOnly("getSTHScoreRank"); this.session.sendOnly("getSTHSpeedRank"); }
  readFriends(): void { this.session.sendOnly("getFriendOnlList"); }
  callFriend(id: number): void { this.session.sendOnly("STHForHelp", id); }
  answerCall(id: number, isYes: boolean): void { this.session.sendOnly("STHCancelTrip", id, isYes); }
  startAuto(throws: number): void { this.autoLeft = throws; this.log = []; this.session.sendOnly("autoPlaySecretTreasureHunt", throws); }
  stopAuto(): void { this.session.sendOnly("stopAutoPlaySecretTreasureHunt"); }
  nextAuto(): void { this.nextAt = 0; this.session.sendOnly("autoSecretTeasureHuntComplete"); }
  askHurry(): void { this.session.sendOnly("getSecretTreasureHuntLiJiGold"); }
  payHurry(): void { this.session.sendOnly("AutoPlaySecretTreasureHuntLiJi"); }
}
