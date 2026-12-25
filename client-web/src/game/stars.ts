/** The star palace: twelve stars that are raised one after the other, their quality, and the fights on the star map. Rules and prices as in the original. */
import { dict, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import { numberOf } from "./hero.ts";
import type { Session } from "./session.ts";

export type StarStep = readonly [id: number, adds: number, starsNeeded: number, money: number, level: number, seconds: number];
export interface StarSign { readonly name: string; readonly words: string; readonly picture: string }
export interface StarData { readonly steps: readonly (readonly StarStep[])[]; readonly signs: readonly StarSign[]; /** The items that raise the quality of a star. */ readonly flowers: readonly number[]; readonly guides: readonly string[] }
export interface Star { readonly level: number; /** When the running step ends, or 0. */ readonly ends: number; readonly quality: number }
export type Stars = readonly Star[];

export const STARS = 12;
export const LEAST_LEVEL = 80;
export const MOST_QUALITY = 5;
export const SHARD_MINUTES = 5;
const FIRST_SHARD = 3316;
export const shardOf = (type: number): number => FIRST_SHARD + type - 1;
export const SHORT = ["B.Dương", "K.Ngưu", "SO Tử", "Cự Giải", "Sư Tử", "Xử Nữ", "Th.Bình", "Hổ Cáp", "N.Mã", "Ma Kết", "B.Bình", "S.Ngư"] as const;
const GAINS = ["Giới hạn HP", "Tấn công vật lý", "Né tránh", "Phòng ngự vật lý", "Bạo kích", "Kháng bạo", "Chính xác", "Trạng thái có hại", "Tấn công ma pháp", "Phòng ngự ma pháp", "Kháng trạng thái có hại", "Tốc độ"] as const;
const IN_PERCENT = new Set([8, 11]);

export function starsOf(all: Value | undefined): Stars {
  const known = dict(all);
  return Array.from({ length: STARS }, (_, index) => {
    const one = dict(known[index + 1]);
    return { level: Number(one.level ?? 0) || 0, ends: Math.max(0, Number(one.finishDate ?? 0) || 0), quality: Number(one.addition ?? 1) || 1 };
  });
}
export const totalOf = (stars: Stars): number => stars.reduce((sum, { level }) => sum + level, 0);
/** The star that is being raised, 1 to 12, or 0. */
export const raisingOf = (stars: Stars): number => stars.findIndex(({ ends }) => ends > 0) + 1;
export const nextOf = (type: number, stars: Stars, { steps }: StarData): StarStep | undefined => steps[type - 1]?.[stars[type - 1]?.level ?? 0];

export interface Need { readonly words: string; readonly met: boolean }
export function needsOf([, , total, money, level, seconds]: StarStep, stars: Stars, self: Dict): readonly Need[] {
  return [
    { words: `Cấp độ Tinh Cung yêu cầu：${total}`, met: totalOf(stars) >= total },
    { words: `Cấp độ nhân vật yêu cầu：${level}`, met: numberOf(self, "level") >= level },
    { words: `Số bạc thăng cấp yêu cầu：${money.toLocaleString("vi-VN")}`, met: Math.max(numberOf(self, "money"), numberOf(self, "moneyBind")) >= money },
    { words: `Thời gian thăng cấp yêu cầu：${clock(seconds)}`, met: true },
  ];
}
/** Days stand before the hours, as in the original. */
export function clock(seconds: number): string {
  const left = Math.max(0, Math.ceil(seconds));
  const two = (value: number): string => String(Math.floor(value)).padStart(2, "0");
  const day = Math.floor(left / 86_400);
  return `${day > 0 ? `${day} ngày ` : ""}${two((left % 86_400) / 3600)}:${two((left % 3600) / 60)}:${two(left % 60)}`;
}
/** Minutes as the window for speed writes them. */
export const daysOf = (minutes: number): string => `${Math.floor(minutes / 1440)} ngày ${Math.floor((minutes % 1440) / 60)} giờ ${minutes % 60} phút`;
/** What a star adds, in the words of the original. */
export const gainWords = (type: number, adds: number): string => `${GAINS[type - 1]!} kích ${Math.round(adds * 100) / 100}${IN_PERCENT.has(type) ? "%" : ""}`;
/** What every star adds now. */
export function gainsOf(stars: Stars, { steps }: StarData): readonly (readonly [name: string, amount: string])[] {
  return stars.map(({ level, quality }, index) => {
    const adds = (steps[index]?.[level - 1]?.[1] ?? 0) * quality;
    return [GAINS[index]!, `+${Math.round(adds * 100) / 100}${IN_PERCENT.has(index + 1) ? "%" : ""}`] as const;
  });
}
export const qualityColour = (quality: number): number => (quality <= 1 ? 0 : Math.min(4, Math.ceil(quality) - 1));

const [FIRST_CHANCE, MORE_CHANCE] = [[1, 0.045, 0.0225, 0.01125, 0.005625], [0, 0.015, 0.0075, 0.00375, 0.001875]] as const;
const QUALITY_MONEY = [300, 4500, 18_000, 1200, 36_000, 18_000, 36_000, 36_000, 4500, 1200, 18_000, 9000] as const;
const MONEY_TIMES = 20;
/** The chance and the silver of raising the quality with so many flowers. */
export function qualityOdds(type: number, quality: number, flowers: number): { readonly chance: number; readonly money: number } {
  const colour = qualityColour(quality);
  const chance = flowers > 0 ? Math.min(1, FIRST_CHANCE[colour]! * flowers + MORE_CHANCE[colour]!) : 0;
  return { chance, money: Math.round(QUALITY_MONEY[type - 1]! * MONEY_TIMES * chance * quality) };
}
/** Fewest flowers that already make it certain. */
export function flowersFor(quality: number): number {
  const colour = qualityColour(quality);
  return Math.ceil((1 - MORE_CHANCE[colour]!) / FIRST_CHANCE[colour]! - 1e-9);
}
export const shardsFor = (ends: number, now: number): number => Math.max(0, Math.ceil((ends - now) / (SHARD_MINUTES * 60_000)));

/** Keeps what the server answers, or fails when it answered nothing of use. */
function keep(session: Session, all: Value | undefined): Stars {
  if (Object.keys(dict(all)).length === 0) throw new Error("Chưa làm được. Hãy xem lại điều kiện.");
  session.learnStars(all!);
  return starsOf(all);
}
export const starsNow = (session: Session): Stars => starsOf(session.self.starsData);
export const beginStar = async (session: Session, step: number): Promise<Stars> => keep(session, await session.ask("beginStarLvUp", step));
export const finishStar = async (session: Session, type: number): Promise<Stars> => keep(session, await session.ask("finishStarLvUp", type));
export const cancelStar = async (session: Session, type: number): Promise<Stars> => keep(session, await session.ask("cancelStarLvUp", type));
/** Answers how many shards were used. */
export async function speedStar(session: Session, type: number, all: boolean, count: number, item: number): Promise<number> {
  const { d, n } = await session.ask("speedUpStarLvUp", type, all, count, item);
  keep(session, d);
  return Number(n ?? 0);
}
/** The news comes on its own just before the answer. */
export async function raiseQuality(session: Session, type: number, count: number, item: number): Promise<boolean> {
  const { f, d } = await session.askFor("onAddStarAddition", "addStarAddition", type, count, item);
  if (d) session.learnStars({ ...dict(session.self.starsData), [type]: d });
  return Boolean(f);
}
