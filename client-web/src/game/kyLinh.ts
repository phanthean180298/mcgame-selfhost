/** "Kỳ Linh": three more lines on gear above level 150. The first page rolls all three, the second one only those that are not locked. */
import type { Owned } from "./items.ts";
import type { Session } from "./session.ts";
import type { SpiritLine } from "./gearExtras.ts";
import type { ItemRow } from "../ui/data.ts";

export const STONE = 5974;
export const LINES = 3;
export const FORGE_COST = 4;
const [RECAST_COST, LOCK_COST, ABOVE] = [6, 5, 150];
export type Locks = readonly boolean[];
export interface KyLinhData { readonly plans: readonly (readonly number[])[]; readonly rules: string; readonly gains: readonly string[] }

/** Which of the six lists of the original belongs to a piece of gear. */
export function planOf([, , , level, , , , type]: ItemRow): number | undefined {
  if (level <= ABOVE) return undefined;
  if (type >= 100 && type < 300) return 0;
  if (type >= 300 && type <= 305) return 3 + Math.floor((type - 300) / 2);
  return type === 400 || type === 401 ? 1 : type === 402 || type === 403 ? 2 : undefined;
}
export const linesOf = (thing: Owned | undefined): readonly SpiritLine[] => thing?.extras?.spirits ?? [];
export const recastCost = (locks: Locks): number => RECAST_COST + LOCK_COST * locks.filter(Boolean).length;
/** A full line that is not locked would be lost. */
export const wouldLose = (lines: readonly SpiritLine[], locks: Locks): boolean => lines.some(({ value, most }, index) => value === most && !locks[index]);

const auto = (buys: boolean): string => (buys ? "auto" : "");
/** The piece comes with its new lines before the answer. When the server refuses it tells the reason itself. */
export const forge = async (session: Session, id: number, buys: boolean): Promise<boolean> => (await session.askUnless("onMidNote", "updateQiLingProp", id, auto(buys))) === true;
export const recast = async (session: Session, id: number, locks: Locks, buys: boolean): Promise<boolean> =>
  (await session.askUnless("onMidNote", "updateChongZhu", id, ...Array.from({ length: LINES }, (_, index) => (locks[index] ? "lock" : "")), auto(buys))) === true;
