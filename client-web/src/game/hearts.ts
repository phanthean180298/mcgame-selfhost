/** "Ma Tâm": hearts of monsters in five vessels with seven holes each. Hearts that stand on one line make a combination. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { chanceIn } from "./liveRates.ts";
import { STATS } from "./obsidian.ts";
import type { Session } from "./session.ts";
import { plainNumber } from "./numbers.ts";

/** Hearts with following numbers: `amounts` and `melts` go up colour by colour from `color`. */
export interface HeartFamily { readonly first: number; readonly color: number; readonly name: string; readonly picture: string; readonly kind: number; readonly prop: number; readonly words: string; readonly amounts: readonly number[]; readonly melts: readonly number[] }
export interface ComboData { readonly name: string; readonly kinds: readonly number[]; readonly lines: readonly number[]; readonly prop: number; readonly amounts: readonly number[]; readonly most: number }
export interface VesselData { readonly name: string; readonly dust: number; readonly gold: number; readonly rate: number; readonly lines: readonly number[] }
export interface HoleData { readonly diamonds: number; readonly level: number; readonly gold: number; readonly kind: number }
export interface HeartData { readonly families: readonly HeartFamily[]; readonly combos: Readonly<Record<string, ComboData>>; readonly vessels: Readonly<Record<string, VesselData>>; readonly holes: Readonly<Record<string, HoleData>> }
export interface Heart { readonly id: number; readonly name: string; readonly picture: string; readonly kind: number; readonly color: number; readonly prop: number; readonly amount: number; readonly melts: number; readonly words: string }
export interface Held { readonly id: number; readonly count: number }
/** A hole holds a heart, is empty (0) or still shut (undefined). */
export interface Hearts { readonly bag: readonly (readonly Held[])[]; readonly holes: readonly (readonly (number | undefined)[])[]; readonly levels: readonly number[]; readonly combos: readonly (readonly { readonly id: number; readonly color: number; readonly talent: number }[])[] }

export const KINDS = ["Người", "Thú", "Thực vật", "Máy", "Ma", "Long", "BOSS"] as const;
const BAGS = ["ren", "shou", "zhi", "ji", "mo", "lon", "te"] as const;
export const [VESSELS, HOLES, MOST_LEVEL, MOST_COLOR] = [5, 7, 6, 5];
export const [DUST, STONE] = ["monsterHeart", "mhjingshi"];
export const STONE_GOLD = 800;
/** Hearts for one try to fuse. */
export const [FEWEST_FUSED, MOST] = [2, 5];
/** Chance in percent to leave a colour (0 to 4) for the next one with 1 to 5 hearts, from MonsterHeartPanel. */
const RATES = [[0, 25, 50, 75, 100], [0, 20, 40, 60, 80], [0, 15, 30, 45, 60], [0, 10, 20, 30, 40], [0, 1, 5, 10, 20]] as const;
export const rateOf = (color: number, count: number): number => chanceIn("rate_heart", color, RATES[color]?.[count - 1], count - FEWEST_FUSED) ?? 0;
export const STONE_ITEM = 5884;
/** The number of a combination in its own vessel, from 1 on: it gives the lines their colour. */
const [IN_PLACE, IN_VESSEL] = [100, 10];
const placeOf = (combo: number): number => Math.floor(combo / IN_PLACE) % IN_VESSEL;
const [UNIT, PERCENT] = [10_000, 100];
const SHARES: ReadonlySet<number> = new Set([59, 60, 62, 63]);
const MORE_STATS: Readonly<Record<number, string>> = { 2: "MP", 8: "Chính xác", 9: "Né", 10: "Phản", 12: "Combo", 32: "Debuff Chính Xác", 58: "Kháng Debuff", 71: "SThương Bạo", 72: "Phá Kích" };
const format = plainNumber(4);
export const statName = (prop: number): string => STATS.find(([one]) => one === prop)?.[1] ?? MORE_STATS[prop] ?? `Thuộc tính ${prop}`;
export const statWords = (prop: number, amount: number): string => `${statName(prop)} +${SHARES.has(prop) ? `${format.format(amount / PERCENT)}%` : format.format(amount / UNIT)}`;

export function heartOf(id: number, { families }: HeartData): Heart | undefined {
  const family = families.find(({ first, amounts }) => id >= first && id < first + amounts.length);
  if (!family) return undefined;
  const step = id - family.first;
  const { name, picture, kind, prop, words } = family;
  return { id, name, picture, kind, prop, words, color: family.color + step, amount: family.amounts[step]!, melts: family.melts[step]! };
}
const bagOf = (value: Value | undefined): Hearts["bag"] => BAGS.map((name) => Object.values(dict(dict(value)[name])).map((one) => ({ id: Number(dict(one).itemId), count: Number(dict(one).n) })).filter(({ count }) => count > 0).toSorted((one, two) => one.id - two.id));
const levelsOf = (value: Value | undefined): readonly number[] => Array.from({ length: VESSELS }, (_, at) => Math.max(1, Number(dict(value)[at + 1]) || 1));
export function withData(before: Hearts, value: Value | undefined): Hearts {
  const { hadActHole, hadActCombine, heartBoxLev } = dict(value);
  const holes = Array.from({ length: VESSELS }, (_, vessel) => Array.from({ length: HOLES }, (_, hole) => { const held = Number(dict(dict(hadActHole)[vessel + 1])[hole + 1] ?? 0); return held === 0 ? undefined : Math.max(0, held); }));
  const combos = Array.from({ length: VESSELS }, (_, vessel) => Object.entries(dict(dict(hadActCombine)[vessel + 1])).map(([id, one]) => ({ id: Number(id), color: Number(dict(one).color), talent: Number(dict(one).talent) })));
  return { ...before, holes, combos, levels: levelsOf(heartBoxLev) };
}
export const withBag = (before: Hearts, bag: Value | undefined): Hearts => ({ ...before, bag: bagOf(bag) });
export const withLevels = (before: Hearts, levels: Value | undefined): Hearts => ({ ...before, levels: levelsOf(levels) });
export const heartsOf = (value: Value | undefined): Hearts => withData({ bag: bagOf(dict(value).bag), holes: [], combos: [], levels: [] }, dict(value).data);

export const vesselOf = (vessel: number, { levels }: Hearts, { vessels }: HeartData): VesselData => vessels[(vessel + 1) * 10 + levels[vessel]!]!;
export const holeOf = (vessel: number, hole: number, { holes }: HeartData): HoleData => holes[(vessel + 1) * 10 + hole + 1]!;
/** What the lit combinations of a vessel give now. */
export function comboWords(vessel: number, hearts: Hearts, data: HeartData): readonly { readonly name: string; readonly gives: string; readonly lines: readonly number[]; readonly place: number }[] {
  const { rate } = vesselOf(vessel, hearts, data);
  return hearts.combos[vessel]!.flatMap(({ id, color, talent }) => {
    const combo = data.combos[id];
    return combo ? [{ place: placeOf(id), name: combo.name, lines: combo.lines, gives: statWords(combo.prop, Math.ceil((talent / UNIT) * rate * (combo.amounts[color - 1] ?? 0))) }] : [];
  });
}
/** The first open and empty hole that takes this kind. */
export function placeFor(heart: Heart, vessel: number, hearts: Hearts, data: HeartData): number | undefined {
  const at = hearts.holes[vessel]!.findIndex((held, hole) => held === 0 && fits(heart, holeOf(vessel, hole, data)));
  return at < 0 ? undefined : at;
}
export const fits = ({ kind }: Heart, hole: HoleData): boolean => hole.kind < 0 || hole.kind === kind;

export const readHearts = async (session: Session): Promise<Hearts> => heartsOf(await session.ask("initMonsterHeartData"));
/** These get no answer; the server pushes what has changed, or a note why not. */
export const setHeart = (session: Session, { id, kind }: Heart, vessel: number, hole: number): void => session.sendOnly("monsterHeartSet", id, hole + 1, vessel + 1, kind);
export const takeHeart = (session: Session, vessel: number, hole: number): void => session.sendOnly("monsterHeartReMove", hole + 1, vessel + 1);
export const openHole = (session: Session, vessel: number, hole: number, withGold: boolean): void => session.sendOnly(withGold ? "openHoleMonsterHeart" : "openHoleMonsterHeartJingang", vessel + 1, hole + 1);
export const raiseVessel = (session: Session, vessel: number): void => session.sendOnly("upgradeMonsterHeartBox", vessel + 1);
export const meltHeart = (session: Session, id: number, count: number): void => session.sendOnly("resolveMonsterHeart", id, count);
export const fuseHeart = (session: Session, id: number, count: number, all: boolean, stone: boolean, gold: boolean): void => session.sendOnly("upgradeMonsterHeartItem", all, id, count, stone, gold);
