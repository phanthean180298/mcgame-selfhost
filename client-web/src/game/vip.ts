/** "Đặc quyền VIP": three cards that open it, nine levels, and what may be taken every day or month. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface Right { readonly id: number; readonly words: string; readonly short: string; readonly kind: number; readonly times: number; readonly amounts: readonly string[]; readonly marks: readonly string[] }
export interface VipData { readonly rights: readonly Right[]; readonly rules: string }
export interface Taken { readonly day: string; readonly type: number; readonly time: number }
export interface Vip { readonly level: number; readonly card: number; readonly experience: number; readonly until: number; readonly taken: Readonly<Record<string, Taken>>; readonly canCatchUp: boolean }

export const LEVELS = [{ name: "Trắng", words: "{#FFFFFF|Trắng}" }, { name: "Lục", words: "{#00FF00|Lục}" }, { name: "Lam", words: "{#0066FF|Lam}" }, { name: "Tím", words: "{#FF33FF|Tím}" }, { name: "Cam", words: "{#FA5B05|Cam}" }, { name: "Vàng", words: "{#FFFF00|Vàng}" }, { name: "Đỏ", words: "{#FF0000|Đỏ}" }, { name: "Bạch Kim", words: "{#000000|Bạch Kim}" }, { name: "Kim Cương", words: "{#00FF00|[}{#FF33FF|Kim }{#EEBB22|Cương}{#FF0000|]}" }] as const;
export const CARDS = [{ card: 3, name: "Thẻ Nửa Năm", color: "#0066FF", days: 180, gold: 2888 }, { card: 2, name: "Thẻ Quý", color: "#00FF00", days: 90, gold: 1688 }, { card: 1, name: "Thẻ Tháng", color: "#FFFFFF", days: 30, gold: 688 }] as const;
/** From how much experience each level counts. */
export const STEPS = [0, 15_000, 45_000, 105_000, 205_000, 355_000, 555_000, 805_000, 1_105_000] as const;
/** Opens a window, is taken now and then, always works, catches up on what was missed. */
export const RightKind = { opens: 1, taken: 2, always: 3, catchesUp: 4 } as const;
const [DAILY, DAY] = [1, 86_400_000];

export function vipOf(value: Value | undefined, before?: Vip): Vip {
  const answer = dict(value);
  const data = dict(answer.data);
  const taken = answer.processFlag === undefined ? before?.taken ?? {} : Object.fromEntries(Object.entries(dict(answer.processFlag)).map(([id, one]) => [id, takenOf(one)]));
  return { level: Number(answer.flag ?? answer.level) || 0, card: Number(data.activeType) || 0, experience: Number(data.pmExp) || 0, until: (Number(data.activeTime) || 0) + (Number(data.keepDay) || 0) * DAY, taken, canCatchUp: answer.findback === undefined ? before?.canCatchUp ?? false : answer.findback === true };
}
export const takenOf = (value: Value | undefined): Taken => { const one = dict(value); return { day: String(one.day ?? ""), type: Number(one.type) || 0, time: Number(one.time) || 0 }; };
export const wordsAt = ({ words, amounts }: Right, level: number): string => words.replaceAll("{num}", amounts[level - 1] ?? "");
export const rightsAt = (rights: readonly Right[], level: number): readonly Right[] => rights.filter(({ marks }) => marks[level - 1] !== "×");
/** How often a right was used in this day or month. The marks of the server are those of the original. */
export function usedNow({ id }: Right, { taken }: Vip, now: Date): number {
  const one = taken[id];
  if (!one) return 0;
  const today = one.type === DAILY ? `${now.getMonth()}|${now.getDate()}|${now.getDay()}` : String(now.getMonth());
  return one.day === today ? one.time : 0;
}
/** How much of the bar is full: every level has the same length. */
export function shareOf(experience: number): number {
  const at = STEPS.findLastIndex((least) => experience >= least);
  const next = STEPS[at + 1];
  return next === undefined ? 1 : (at + (experience - STEPS[at]!) / (next - STEPS[at]!)) / (STEPS.length - 1);
}
/** A lower card than the running one is not sold. */
export function whyNotBuy(vip: Vip, card: number): string { return vip.level > 0 && card < vip.card ? "Không thể đổi sang thẻ thấp hơn." : ""; }
/** The words of the original, with its marks for colours. */
export function askWords(vip: Vip, { card, name, color, days, gold }: (typeof CARDS)[number]): string {
  if (vip.level <= 0 || vip.card <= 0) return `Tiêu ${gold} để mua {${color}|${name}} (${days} ngày)?`;
  return card === vip.card ? "Xác nhận mua kéo dài thời gian VIP?" : "Đổi thẻ thấp thì không thể kéo dài thời gian VIP, xác nhận đổi?";
}
export const readVip = async (session: Session): Promise<Vip> => vipOf(await session.ask("initPmData"));
