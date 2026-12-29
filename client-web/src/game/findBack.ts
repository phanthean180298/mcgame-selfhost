/** "Hồi phục": the experience of the daily quests a player missed yesterday, bought back for silver (70%) or gold (100%). */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export const LEAST_LEVEL = 50;
export type Pay = 1 | 2;
interface Kind { readonly key: string; readonly call: string; readonly name: string; readonly picture: string; readonly rounds: number; readonly silver: number; readonly gold: number; readonly forSilver: string; readonly forGold: string; readonly least?: number; readonly forPet?: boolean; readonly isLost?: boolean }
export const KINDS: readonly Kind[] = [
  { key: "xiuxing", call: "findBackXiuXing", name: "Nhiệm vụ tu hành", picture: "4130220000001", rounds: 1, silver: 200_000, gold: 10, forSilver: "70% exp", forGold: "100% exp", least: 70 },
  { key: "xueyuan", call: "findBackXueYuan", name: "Nhiệm vụ nghề", picture: "4130220000004", rounds: 2, silver: 100_000, gold: 5, forSilver: "70% exp người và pet", forGold: "100% exp người và pet,có thể nhận vật phẩm" },
  { key: "chongwu", call: "findBackChongWu", name: "Tu luyện pet", picture: "4130220000012", rounds: 1, silver: 400_000, gold: 10, forSilver: "70% exp pet", forGold: "100% exp pet", forPet: true },
  { key: "panjun", call: "findBackPanJun", name: "Nhiệm Vụ Trị An", picture: "4130220000002", rounds: 1, silver: 300_000, gold: 30, forSilver: "70% exp và chiến tích", forGold: "100% exp, chiến tích, bạc và vật phẩm", isLost: true },
  { key: "feimo", call: "findBackFeiMo", name: "Nhiệm Vụ Trừ Ma", picture: "4130220000003", rounds: 1, silver: 300_000, gold: 30, forSilver: "70% exp", forGold: "100% exp, Kết Tinh Trí Thạch và vật phẩm", isLost: true },
];
export const BOUNTY_PICTURE = "4130220000006";
const [BOUNTIES, REFRESHES] = [10, 4];
export const [BOUNTY_GOLD, BANNER_GOLD, BANNER_SILVER] = [5, 5, 100_000];
/** The banners by colour. The last one brings a colour by chance. */
export const BANNERS = [[1330, "Trắng", 1], [1331, "Lục", 2], [1332, "Lam", 8], [1333, "Tím", 12], [1335, "Cam", 20], [731, "Đông Huyền", 2]] as const;
const [GREEN, ANY_BANNER] = [1, 5];
const COLOURS = ["#FFFFFF", "#00FF00", "#0066FF", "#FF00FF", "#FA5B05"] as const;
/** The name of a quality with the mark of its colour (colouredWords.ts). */
export function colourName(colour: number): string {
  const one = colour === ANY_BANNER ? GREEN : colour;
  return `{${COLOURS[one] ?? COLOURS[0]}|【${BANNERS[one]?.[1] ?? BANNERS[0][1]}】}`;
}
const timesOf = (colour: number): number => BANNERS[colour]?.[2] ?? 1;

export interface Missed { readonly kind: Kind; readonly count: number; readonly exp: number }
export interface Bounties { readonly done: number; readonly refreshed: number; readonly colour: number; readonly base: number }
export interface Missing { readonly missed: readonly Missed[]; readonly bounties: Bounties }
const boundsOf = (done: Value | undefined, refreshed: Value | undefined, colour: Value | undefined, exp: Value | undefined): Bounties => ({ done: Number(done) || 0, refreshed: Number(refreshed) || 0, colour: Number(colour) || 0, base: Number(exp) || 0 });
export function missingOf(value: Value | undefined, level: number): Missing {
  const [num, exp] = [dict(dict(value).num), dict(dict(value).exp)];
  const missed = KINDS.filter(({ least = 0 }) => level >= least).map((kind) => ({ kind, count: kind.rounds - (Number(num[kind.key]) || 0), exp: Math.floor(Number(exp[kind.key]) || 0) })).filter(({ count }) => count > 0);
  return { missed, bounties: boundsOf(num.xuanshang_num, num.xuanshang_refresh, num.xuanshang_color, exp.xuanshang) };
}
/** What is still to buy back of the bounties: the quests first, then their refreshes. */
export const bountyWork = ({ done, refreshed }: Bounties): "quests" | "refreshes" | undefined => (done < BOUNTIES ? "quests" : refreshed < REFRESHES ? "refreshes" : undefined);
/** What one more bounty of this colour would give. */
export const bountyExp = ({ base }: Bounties, colour: number): number => Math.floor(base * timesOf(colour));
export const leftOf = (bounties: Bounties): number => (bountyWork(bounties) === "quests" ? BOUNTIES - bounties.done : REFRESHES - bounties.refreshed);
export const isEmpty = ({ missed, bounties }: Missing): boolean => missed.length === 0 && !bountyWork(bounties);
/** The answer to a purchase tells what is left of that kind. */
export function afterBuying({ missed, bounties }: Missing, value: Value | undefined): Missing {
  const { type, num, exp, refresh, color } = dict(value);
  const bought = KINDS[Number(type) - 1];
  return bought ? { missed: missed.filter(({ kind }) => kind !== bought), bounties } : { missed, bounties: type === undefined ? bounties : boundsOf(num, refresh, color, exp) };
}
