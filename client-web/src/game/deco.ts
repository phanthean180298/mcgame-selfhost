/** "Hồn Khí Vương Tộc": the four vessels with their shapes and runes, the bags of runes and pieces, and the secret treasures. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Owned } from "./items.ts";
import { bagOf } from "./workshop.ts";
import type { Things } from "./items.ts";

export type Gives = readonly (readonly [kind: number, amount: number])[];
export interface Shape { readonly id: number; readonly position: number; readonly name: string; readonly words: string; readonly picture: string; readonly gold: number; /** 1 and 0 mean for ever. */ readonly minutes: number; readonly gives: Gives; readonly suit: readonly [suit: number, linked: number, link: number] }
export interface VesselLevel { readonly level: number; readonly next: number; readonly silver: number; readonly money: number; readonly rate: number; /** HP, both attacks and speed. */ readonly gives: readonly number[] }
export type RuneRow = readonly [name: string, kind: number, quality: number, level: number, prop: number, amount: number, worth: number, cost: number, next: number, picture: string];
export type TreasureRow = readonly [name: string, kind: number, level: number, star: number, silver: number, prop: number, amount: number, picture: string];
export interface Recipe { readonly id: number; readonly level: number; readonly kind: number; readonly needs: readonly (readonly [template: number, count: number, color: number])[] }
export interface DecoData {
  readonly shapes: readonly Shape[]; readonly levels: Readonly<Record<string, VesselLevel>>; readonly runes: Readonly<Record<string, RuneRow>>;
  readonly chips: Readonly<Record<string, { readonly rune: number; readonly count: number; readonly picture: string }>>;
  readonly treasures: Readonly<Record<string, TreasureRow>>; readonly recipes: readonly Recipe[];
  readonly pictures: { readonly shapes: string; readonly narrow: string; readonly wide: string; readonly ring: string; readonly anvil: string; readonly names: readonly string[]; readonly lights: readonly string[]; readonly vessels: readonly (readonly string[])[] };
}
export const RUNE_PLACES = 16;
export const RuneBag = { character: 0, pet: 1 } as const;
/** Levels of a vessel that open the places, always one for the character and one for the pet. */
/** The buff "Đội Quân Sắt Thép" adds this many points to the chance of raising a vessel. */
export const LUCK = 10;
const LUCKY = 3264;
export const isLucky = (auras: ReadonlyMap<number, { readonly state: number }>): boolean => [...auras.values()].some(({ state }) => state === LUCKY);
export const PLACE_LEVELS = [5, 10, 15, 20, 25, 30, 40, 50] as const;
/** Levels of a vessel for the second and the third look. */
export const LOOK_LEVELS = [0, 30, 50] as const;

export interface Vessel { readonly position: number; readonly row: number; readonly shape: number; readonly isShown: boolean; readonly look: number; readonly runes: readonly number[]; readonly owned: ReadonlySet<number> }
/** The server writes the owned shapes as {r:[0,1],s:{5:1}}, with or without quotes, or sends them as they are. */
export function ownedIn(flag: Value | undefined): ReadonlySet<number> {
  if (typeof flag !== "string") return new Set(Object.entries(dict(dict(flag ?? null).s ?? null)).filter(([, on]) => Number(on) !== 0).map(([id]) => Number(id)));
  const words = /"?s"?\s*:\s*\{([^}]*)\}/.exec(flag)?.[1] ?? "";
  return new Set([...words.matchAll(/"?(\d+)"?\s*:\s*"?(\d+)"?/g)].filter(([, , on]) => Number(on) !== 0).map(([, id]) => Number(id)));
}
export const vesselsOf = (info: Value | undefined): readonly Vessel[] => Object.entries(dict(info ?? null)).map(([key, value]) => {
  const about = dict(value);
  return {
    position: Number(about.position ?? key), row: Number(about.hid ?? 0), shape: Number(about.did ?? 0), isShown: Number(about.isShow ?? 0) > 0, look: Math.max(1, Number(about.showLvl ?? 1)),
    runes: Array.from({ length: RUNE_PLACES }, (_, index) => Number(about[`r${index + 1}`] ?? 0)), owned: ownedIn(about.activeFlag),
  };
}).sort((one, two) => one.position - two.position);
/** Every ten levels a vessel looks better, and from the tenth on a light stands round it. */
export const vesselPicture = ({ pictures }: DecoData, position: number, level: number): string => pictures.vessels[position - 1]![Math.min(5, Math.floor(level / 10))]!;
export const vesselLight = ({ pictures }: DecoData, level: number): string | undefined => (level < 10 ? undefined : pictures.lights[Math.min(5, Math.floor(level / 10)) - 1]);

const WHOLE = new Set([1, 4, 5, 6, 7, 11]);
const SHARES = new Set([34, 59, 60, 62, 63, 71]);
const PROPS: Readonly<Record<number, string>> = {
  1: "HP", 4: "Công VL", 5: "Công MP", 6: "Phòng VL", 7: "Phòng MP", 8: "Chính xác", 9: "Né tránh", 11: "Tốc độ", 13: "Bạo kích", 14: "Xuyên PN", 31: "Kháng Bạo", 32: "Debuff chính xác", 34: "Miễn tử",
  58: "Kháng Debuff", 59: "Miễn giảm sát thương VL", 60: "Miễn giảm sát thương MP", 61: "Kháng xuyên", 62: "Tăng sát thương VL", 63: "Tăng sát thương MP", 71: "Sát thương bạo kích",
};
const tidy = (amount: number): number => Number(amount.toFixed(4));
/** Runes and treasures keep some numbers in ten thousandths and some in hundredths of a percent. */
export const shownAmount = (prop: number, amount: number): number => tidy(WHOLE.has(prop) ? amount : SHARES.has(prop) ? amount / 100 : amount / 10_000);
export const givesWords = (prop: number, shown: number): string => `${PROPS[prop] ?? `Thuộc tính ${prop}`}+${tidy(shown)}${SHARES.has(prop) ? "%" : ""}`;
export const amountWords = (prop: number, amount: number): string => givesWords(prop, shownAmount(prop, amount));

/** What all runes of a vessel give, those of the character or those of the pet. */
export function runesGive({ runes }: DecoData, vessel: Vessel, bag: number): readonly string[] {
  const all = new Map<number, number>();
  vessel.runes.forEach((id, index) => { const row = index % 2 === bag ? runes[id] : undefined; if (row) all.set(row[4], (all.get(row[4]) ?? 0) + row[5]); });
  return [...all].map(([prop, amount]) => amountWords(prop, amount));
}

export interface Pile { readonly at: number; readonly id: number; readonly count: number }
const pilesIn = (value: Value | undefined, id: string, count: string): readonly Pile[] => {
  const all = Array.isArray(value) ? listOf(value).map((one, index) => [String(index), one] as const) : Object.entries(dict(value ?? null));
  return all.map(([at, one]) => ({ at: Number(at), id: Number(dict(one)[id] ?? 0), count: Number(dict(one)[count] ?? 0) })).filter((pile) => pile.id > 0 && pile.count > 0).sort((one, two) => one.at - two.at);
};
export interface Runes { readonly bags: readonly [character: readonly Pile[], pet: readonly Pile[]]; /** The rune that lies on the place for raising. */ readonly anvil: number }
export function runesOf(value: Value | undefined): Runes {
  const about = dict(value ?? null);
  const { upLvlHole: hole } = about;
  return { bags: [pilesIn(about.chaBag, "r", "n"), pilesIn(about.petBag, "r", "n")], anvil: Number(typeof hole === "object" && hole !== null ? dict(hole).r ?? 0 : hole ?? 0) };
}
export const chipsOf = (value: Value | undefined): readonly Pile[] => pilesIn(value, "chipId", "num");
export const treasuresOf = (value: Value | undefined): readonly Pile[] => pilesIn(value, "mid", "num");
/** By kind the treasures that have been made once. */
export const bookOf = (value: Value | undefined): ReadonlyMap<number, ReadonlySet<number>> => {
  const about = dict(value ?? null);
  return new Map(Object.entries(dict(about.kind ?? about)).map(([kind, ids]) => [Number(kind), new Set((Array.isArray(ids) ? listOf(ids) : Object.values(dict(ids))).map(Number))]));
};
export interface Making { readonly learned: ReadonlySet<number>; readonly level: number; readonly points: number }
export function makingOf(value: Value | undefined): Making {
  const about = dict(value ?? null);
  const learned = about.learnedRec ?? null;
  return { learned: new Set(Array.isArray(learned) ? listOf(learned).map(Number) : Object.keys(dict(learned)).map(Number)), level: Math.max(1, Number(about.skiLvl ?? 1)), points: Number(about.skiPt ?? 0) };
}
/** Points for the next level of the skill; the sixth is the last. */
export const SKILL_POINTS: readonly number[] = [100, 250, 700, 1000, 2000];
/** Gold for one more try, by how many were bought today. */
const TRY_PRICES = [[5, 20], [10, 30], [15, 40], [20, 50], [25, 60], [40, 70]] as const;
export const tryPrice = (bought: number): number | undefined => TRY_PRICES.find(([below]) => bought < below)?.[1];
/** A material must have exactly the colour of the recipe. */
export const materialsFor = ({ needs }: Recipe, things: Things): readonly (Owned | undefined)[] => needs.map(([template, count, color]) => bagOf(things, (one) => one.template === template && one.color === color && one.count >= count)[0]);
