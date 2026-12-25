/** The four games of the festival. As in the original the game is played here and the server hears the result; it limits the plays of a day and pays once for each. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export type GameKey = "hideAndSeek" | "TwoSame" | "magicPower" | "speed";
export interface Rule { readonly key: GameKey; readonly name: string; readonly most: number; readonly gold: number }
export const GAMES: readonly Rule[] = [{ key: "hideAndSeek", name: "Thẻ Bài Kỳ Diệu", most: 8, gold: 5 }, { key: "TwoSame", name: "Ma Trận Bắt Thú", most: 8, gold: 5 }, { key: "magicPower", name: "Năng Lượng Bảo Thạch", most: 8, gold: 7 }, { key: "speed", name: "Cuộc Đua Kịch Tính", most: 3, gold: 10 }];

export interface Named { readonly name: string; readonly picture: string }
export interface SmallGamesData { readonly cards: readonly string[]; readonly rules: readonly string[]; readonly chest: string; readonly foe: string; readonly faces: readonly string[]; readonly pets: readonly Named[]; readonly stones: readonly Named[]; readonly cutter: Named; readonly squares: Readonly<Record<Square | "start" | "end", Named>> }

export interface Plays { readonly played: number; readonly total: number; readonly wins: number; readonly losses: number; readonly hasPrize: boolean; /** Where a race that was left stands. */ readonly race?: { readonly mine: number; readonly theirs: number } }
export function playsOf(answer: Value, game: GameKey): Plays {
  const { playTimes, playTotalTimes, winTimes, lostTimes, awardFlag, extend } = dict(answer);
  const wins = Number(winTimes) || 0;
  const { myStep, pcStep } = dict(extend ?? null);
  const plays = { played: Number(playTimes) || 0, total: Number(playTotalTimes) || 0, wins, losses: Number(lostTimes) || 0, hasPrize: game === "speed" ? Number(awardFlag ?? -1) >= 0 : wins > Number(awardFlag ?? wins) };
  return Number(myStep) > 1 ? { ...plays, race: { mine: Number(myStep), theirs: Number(pcStep) || 1 } } : plays;
}

export type Chance = () => number;
export const between = (least: number, most: number, chance: Chance = Math.random): number => least + Math.floor(chance() * (most - least + 1));
export function shuffled<Kind>(all: readonly Kind[], chance: Chance = Math.random): readonly Kind[] {
  const left = [...all];
  return all.map(() => left.splice(between(0, left.length - 1, chance), 1)[0]!);
}
export const picked = <Kind>(all: readonly Kind[], count: number, chance: Chance = Math.random): readonly Kind[] => shuffled(all, chance).slice(0, count);

export const [CARDS, SHOWN, LOOK_TIME] = [18, 6, 3000] as const;
export const [PAIRS, PAIRS_TO_WIN] = [8, 4] as const;

export const [STONE_PLACES, CUTS, NEAR] = [16, 5, 30] as const;
/** What a stone of each kind may weigh. */
export const WEIGHTS: readonly (readonly [number, number])[] = [[1, 5], [6, 10], [11, 30], [31, 50], [51, 100], [101, 199], [200, 499], [500, 999]];
export const [CHEST, CUT] = [[2000, 3500], [100, 199]] as const;
/** The nearer to the goal, the less the scale says. */
export const scaleWords = (weight: number): string => (weight >= 2000 ? `${String(weight).slice(0, 2)}**` : weight >= 1000 ? `${String(weight).slice(0, 3)}*` : String(weight));
export const isNear = (weight: number, goal: number): boolean => Math.abs(weight - goal) <= NEAR;

export type Square = "exp" | "money" | "goods" | "step";
export const END = 49;
export const SQUARES: ReadonlyMap<number, Square> = new Map(Object.entries({
  exp: [2, 8, 13, 18, 26, 30, 39, 45], money: [4, 10, 16, 23, 35, 46], goods: [9, 21, 37], step: [6, 14, 28, 40],
}).flatMap(([kind, places]) => places.map((place) => [place, kind as Square] as const)));
export const moved = (from: number, by: number): number => Math.max(1, Math.min(END, from + by));
/** The same face never comes twice in a row. */
export function thrown(last: number, chance: Chance = Math.random): number { const faces = [1, 2, 3, 4, 5, 6].filter((face) => face !== last); return faces[between(0, faces.length - 1, chance)]!; }
/** Up to six squares on or back, never none. */
export function jump(chance: Chance = Math.random): number { const by = between(1, 12, chance); return by > 6 ? by - 6 : -by; }
