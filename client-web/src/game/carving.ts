/** "Không Gian Điêu Khắc": a tower for five pets, and the carvings that make every fighting pet stronger. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import { teamFor, teamOf, PLACES, type Team } from "./petArena.ts";
import type { Session } from "./session.ts";

export const [PARTS, CARVINGS, STEPS, TOP_FLOOR, TOP_MASTER, PER_MASTER] = [8, 6, 20, 150, 48, 20];
/** Floors passed that open each carving of a part. */
export const OPENS = [0, 20, 40, 60, 80, 100] as const;
const PRICES = [10, 20, 50] as const;
const LOG_LINES = 30;

export interface Carving { readonly stat: number; readonly amounts: readonly number[]; readonly costs: readonly number[] }
export interface CarvingData {
  readonly parts: readonly (readonly Carving[])[];
  readonly masters: readonly (readonly (readonly [stat: number, amount: number])[])[];
  readonly prizes: readonly (readonly [item: number, papers: number])[];
  readonly names: Readonly<Record<number, string>>; readonly icons: Readonly<Record<number, string>>;
  readonly towerRules: string; readonly carvingRules: string;
}
export interface Tower {
  readonly floor: number; readonly papers: number; readonly free: number; readonly bought: number; readonly buys: number; readonly exchanges: number; readonly goldExchanges: number;
  /** Steps of each carving, 0 to 20. */
  readonly steps: readonly (readonly number[])[];
  readonly master: number; readonly team: Team;
}
export interface Climber { readonly name: string; readonly kind: number; readonly level: number; readonly floor: number }

const teamFrom = (value: Value | undefined): Team => { const all = dict(value); return teamOf(Object.fromEntries(PLACES.flatMap((place, index) => { const one = all[index + 1]; return one ? [[place, one]] : []; }))); };
/** This window numbers the places 1 to 5 from the left. */
export const confOf = (team: Team): Record<string, Value> => Object.fromEntries(PLACES.flatMap((place, index) => {
  const one = teamFor(team)[place];
  return one ? [[String(index + 1), { ...dict(one), pos: index + 1, cmdList: [] }]] : [];
}));

export function towerOf(papers: Value | undefined, carved: Value | undefined): Tower {
  const [now, state] = [dict(papers), dict(carved)];
  const count = (name: string): number => Number(now[name]) || 0;
  const parts = dict(state.p);
  return {
    floor: Math.max(0, count("ppvefloor")), papers: count("kp"), free: count("freeTime"), bought: count("goldClgTime"), buys: count("goldTime"), exchanges: count("awardTime"), goldExchanges: count("gold4awardTimeDaily"),
    steps: Array.from({ length: PARTS }, (_, part) => { const all = dict(parts[`s${part}`]); return Array.from({ length: CARVINGS }, (_, at) => (Number(all[at]) || 0) % 100); }),
    master: Number(state.mlv) || 0, team: teamFrom(state.ppveConfig),
  };
}
export const isOpen = ({ floor }: Tower, carving: number): boolean => floor >= OPENS[carving]!;
export const priceOfTry = ({ buys }: Tower): number => PRICES[Math.min(Math.max(buys, 0), PRICES.length - 1)]!;
export const stepsIn = ({ steps }: Tower): number => steps.flat().reduce((sum, step) => sum + step, 0);
/** What all carvings give together, by stat. */
export function sumOf({ parts }: CarvingData, { steps }: Tower): ReadonlyMap<number, number> {
  const all = steps.flatMap((carvings, part) => carvings.flatMap((step, at) => { const one = parts[part]![at]!; return step > 0 ? [[one.stat, one.amounts[step - 1]!] as const] : []; }));
  return all.reduce((sum, [stat, amount]) => new Map([...sum, [stat, (sum.get(stat) ?? 0) + amount]]), new Map<number, number>());
}
/** The three floors in the window, from the bottom. */
export const floorsAt = (floor: number): readonly number[] => { const first = Math.max(1, floor); return [first, first + 1, first + 2].filter((one) => one <= TOP_FLOOR); };

const RESULTS: Readonly<Record<number, (floor: number) => string>> = { 1: (floor) => `Khiêu chiến thành công! Đến tầng ${floor}`, 2: () => "Rất tiếc! Khiêu chiến thất bại! Hãy thử lại!" };
const NOT_OVER = "Rất tiếc! Khiêu chiến thất bại! Chưa đánh bại đối thủ trong 24 lượt";
/** The medal of the master changes after 20 and after 40 ranks. */
export const medalOf = (master: number): number => (master < 1 ? 0 : master <= 20 ? 1 : master <= 40 ? 2 : 3);

export class Carvings {
  now: Tower | undefined;
  climbers: readonly Climber[] = [];
  rank = -1;
  log: readonly string[] = [];
  changed: () => void = () => undefined;

  constructor(private readonly session: Session) {
    session.listen("onUpdatePPVEPanel", (papers, carved) => { this.now = towerOf(papers, carved); this.changed(); });
    session.listen("updatePPRankView", (all, rank) => this.ranked(all, rank));
    session.listen("onSendReplayPPVEPanel", (result, floor, _, all, rank) => {
      this.log = [...this.log, (RESULTS[Number(result)] ?? (() => NOT_OVER))(Number(floor))].slice(-LOG_LINES);
      if (all) this.ranked(all, rank); else this.changed();
    });
  }
  private ranked(all: Value | undefined, rank: Value | undefined): void {
    this.climbers = listOf(all).map((row) => { const one = dict(row); return { name: String(one.name ?? ""), kind: Number(one.classId) || 0, level: Number(one.level) || 0, floor: Number(one.floorNum) || 0 }; });
    this.rank = typeof rank === "number" ? rank : -1;
    this.changed();
  }
  read(): void { this.session.sendOnly("initPPVEPanel"); this.session.sendOnly("getPPVERank"); }
  fight(): void { this.session.sendOnly("challengeNextFloor"); }
  buyTry(): void { this.session.sendOnly("increaseChallengeTimeByGold"); }
  exchange(): void { this.session.sendOnly("exchangeKP"); }
  exchangeForGold(): void { this.session.sendOnly("exchangeKPByGold"); }
  carve(part: number, carving: number): void { this.session.sendOnly("ppLevelUpPetIcon", { partIndex: part, iconIndex: carving, level: this.now?.steps[part]?.[carving] ?? 0, isLocked: false }); }
  async save(team: Team): Promise<void> { await this.session.askFor("onUpdatePPVEPanel", "savePPVEConf", confOf(team)); }
}
