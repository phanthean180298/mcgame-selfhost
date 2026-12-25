/** "Năng Lượng Tự Nhiên": elements are gathered in the order of six hidden formulas, new ones every noon. */
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";
import type { Value } from "../net/channel.ts";

export const LEAST_LEVEL = 70;
export const [FREE_REFRESHES, FREE_PICKS, STEP_COST, PICK_POINTS, KEPT] = [10, 12, 5, 12, 4];
export const ELEMENTS = ["", "Thổ", "Diệm", "Thủy", "Điện", "Băng", "Thánh", "Ám", "Lôi", "Phong", "Quang", "Hỏa", "Sương"] as const;
export const LENGTHS = [2, 2, 3, 3, 4, 4] as const;
export const AWARDS = [90, 90, 140, 140, 195, 195] as const;
const LOOK_COSTS = [180, 180, 280, 280, 380, 380] as const;
export const lookCost = (formula: number): number => LOOK_COSTS[formula] ?? 0;

export interface Energy {
  readonly awards: readonly number[];
  /** A formula that is still hidden is empty. */
  readonly formulas: readonly (readonly number[])[];
  readonly gathered: readonly number[]; readonly lit: readonly number[];
  readonly picks: number; readonly bought: number; readonly refreshes: number;
}
/** A completed formula, and all points that came with it. */
export interface Won { readonly formula: number; readonly points: number; readonly isFirst: boolean }
const whole = (value: Value | undefined): number => Number(value ?? 0) || 0;
const numbers = (value: Value | undefined): readonly number[] => listOf(value).map(whole).filter((one) => one > 0);

export function energyOf(value: Value | undefined): Energy {
  const all = dict(value);
  const [awards, formulas] = [numbers(all.award), listOf(all.formula)];
  return { awards: awards.length > 0 ? awards : AWARDS, formulas: LENGTHS.map((_, index) => numbers(formulas[index])), gathered: numbers(all.starsNow).slice(-KEPT), lit: numbers(all.starsToPick), picks: whole(all.pickCount), bought: whole(all.buyPickCount), refreshes: whole(all.refreshCount) };
}
export const withLit = (old: Energy, refreshes: Value | undefined, lit: Value | undefined): Energy => ({ ...old, refreshes: whole(refreshes), lit: numbers(lit) });
/** What stands after an element was gathered. The fifth one pushes the first one out, and a completed formula takes its own away. */
export function afterPick(old: Energy, news: Value | undefined): { readonly energy: Energy; readonly won: Won | undefined } {
  const { sid, leftTimes, buyTimes, newStars, refreshTimes, result } = dict(news);
  const next = { ...withLit(old, refreshTimes, newStars), picks: whole(leftTimes), bought: whole(buyTimes), gathered: [...old.gathered, whole(sid)].slice(-KEPT) };
  if (!result) return { energy: next, won: undefined };
  const { fid, formula, aid, mult, stars } = dict(result);
  const [which, times] = [whole(fid), whole(mult)];
  const energy = { ...next, gathered: numbers(stars), formulas: next.formulas.map((one, index) => (index === which ? numbers(formula) : one)) };
  return { energy, won: { formula: which, isFirst: times > 1, points: whole(aid) * (times > 1 ? times + 1 : 1) } };
}
/** How many elements of a formula were already gathered, counted from its start. */
export function reached(formula: readonly number[], gathered: readonly number[]): number {
  for (let count = Math.min(formula.length - 1, gathered.length); count > 0; count--) if (gathered.slice(-count).every((one, index) => one === formula[index])) return count;
  return 0;
}
export const pickCost = ({ picks, bought }: Energy): number => (picks > 0 ? 0 : STEP_COST + bought);
export const refreshCost = ({ refreshes }: Energy): number => (refreshes > 0 ? 0 : STEP_COST);

/** The server answers these three with news, see the listeners of the window. */
export const askEnergy = (session: Session): Promise<unknown> => session.askQuiet("getAstrologicData");
export const refresh = (session: Session): Promise<unknown> => session.askQuiet("refreshStars");
export const pick = (session: Session, element: number): Promise<unknown> => session.askQuiet("pickStar", element);
/** Answers the formula, or nothing when the server refused with a note. */
export async function look(session: Session, formula: number): Promise<readonly number[]> { return numbers((await session.ask("lookFormula", formula)).formula); }
