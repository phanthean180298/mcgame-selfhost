/** The pets of the character and what the messages of the server do to them. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";

/** Pets keep the names of the server, because many windows and messages use them. */
export type Pet = Dict;
export type Pets = ReadonlyMap<number, Pet>;
export const PetState = { fight: 1, rest: 3 } as const;
export const PLACES = 15;
export const CLOSED = -1;

/** Some messages wrap a pet in "data", others do not. */
export const petOf = (value: Value | undefined): Pet => {
  const about = dict(value);
  return "data" in about ? { ...about, ...dict(about.data) } : about;
};
export const idOf = (pet: Pet): number => numberOf(pet, "id");
export const petsOf = (all: Value | undefined): Pets => new Map(listOf(all).map(petOf).map((pet) => [idOf(pet), pet]));

const without = (all: Pets, id: number): Pets => new Map([...all].filter(([other]) => other !== id));
const change = (all: Pets, id: number, news: (pet: Pet) => Dict): Pets => {
  const pet = all.get(id);
  return pet ? new Map([...all, [id, { ...pet, ...news(pet) }]]) : all;
};
export const PET_CHANGES: Readonly<Record<string, (all: Pets, ...parts: readonly Value[]) => Pets>> = {
  onAddPet: (all, value) => { const pet = petOf(value); return idOf(pet) > 0 ? new Map([...all, [idOf(pet), pet]]) : all; },
  onDelPet: (all, id) => without(all, Number(id)),
  onDeletePet: (all, id) => without(all, Number(id)),
  /** Either one named value or a whole pet. */
  onUpdatePet: (all, id, key, value) => {
    if (typeof key === "string") return change(all, Number(id), () => ({ [key]: value ?? null }));
    const news = petOf(id);
    return change(all, idOf(news), () => news);
  },
  onRefreshPetProp: (all, value) => { const { id, s } = dict(value); return change(all, Number(id), (pet) => ({ property: { ...dict(pet.property), ...dict(s) } })); },
};
/** The numbers of a pet lie one level deeper, and only some of them outside too. */
export const numbersOf = (pet: Pet): Dict => ({ ...pet, ...dict(pet.property) });
export const looksOf = (pet: Pet): Dict => dict(pet.creatureData);
export const isFighting = (pet: Pet): boolean => numberOf(pet, "state") === PetState.fight;
/** The fighting pet first, then the strongest. */
export const inOrder = (all: Pets): readonly Pet[] =>
  [...all.values()].sort((one, two) => Number(isFighting(two)) - Number(isFighting(one)) || numberOf(two, "level") - numberOf(one, "level") || idOf(one) - idOf(two));
const GROWTHS = [1.1, 1.3, 1.6, 2, 2.5] as const;
/** How good a pet is, from 0 to 4. Its name wears the colour of it. */
export const growthRank = (growth: number): number => { const rank = GROWTHS.findIndex((most) => growth <= most); return rank < 0 ? GROWTHS.length - 1 : rank; };
/** The rank a pet shows, from its growth with the fractions kept: 1.8 is purple. */
export const shownRank = (pet: Pet): number => growthRank(Number(pet.growRate ?? 0) || 0);
/** The list of the original: one kind or all, sorted by template or by growth, the largest first. */
export function listedPets(all: readonly Pet[], kind: number, byGrowth: boolean): readonly Pet[] {
  const keys = byGrowth ? ["growRate", "tid"] : ["tid", "growRate"];
  const worth = (pet: Pet, key: string): number => Number(pet[key] ?? 0) || 0;
  return all.filter((pet) => kind === 0 || numberOf(looksOf(pet), "classId") === kind).sort((one, two) => keys.reduce((found, key) => found || worth(two, key) - worth(one, key), 0));
}
const LEVELS_ABOVE = 5;
/** Why a pet may not fight beside a character of this level, or nothing. The same two rules as in the original. */
export function whyNotFight(pet: Pet, level: number): string {
  const needed = numberOf(looksOf(pet), "useLv");
  if (numberOf(pet, "level") - LEVELS_ABOVE > level) return `Không thể triệu hồi pet có cấp độ cao hơn cấp độ nhân vật ${LEVELS_ABOVE} cấp!`;
  return needed > level ? `Không thể triệu hồi pet có cấp độ cao hơn nhân vật!\nNgười chơi cần đạt cấp ${needed} mới có thể thuần phục pet.` : "";
}
export const nameOf = (pet: Pet): string => String(pet.petName ?? looksOf(pet).name ?? "Pet");
/** What stands in every skill place: a skill number, 0 for empty, or CLOSED. */
export const skillPlaces = (pet: Pet): readonly number[] => Array.from({ length: PLACES }, (_, index) => Number(pet[`skill${index + 1}`] ?? CLOSED));

/** What a pet has by itself, with the part of it that came with its feathers, what was added, and what counts in the end. */
export interface Talent { readonly name: string; readonly own: number; readonly grown: number; readonly more: number; readonly final: number }
const TALENTS = [["Strength", "Lực"], ["Agility", "Xảo"], ["Stamina", "Nhẫn"], ["Intelligence", "Trí"], ["Energy", "Thần"]] as const;
/** What the last four stars add to the growth, as the original and the server reckon. */
const STAR_GROWTH: Readonly<Record<number, number>> = { 9: 0.1, 10: 0.3, 11: 0.35, 12: 0.4 };
export const starGrowth = (stars: number): number => STAR_GROWTH[stars] ?? 0;
/** What strengthening adds to the growth in all: what the pills gave and what the last stars give on top. Twelve stars of 0.13 are 1.96, not 1.56. */
export const strengthened = (about: Pet): number => (Number(about.growRateAdd ?? 0) || 0) + starGrowth(numberOf(about, "upgradeNum"));
/** The five talents. The last number is what counts: all of them times the growth, as the original reckons. */
export function talentsOf(about: Pet): readonly Talent[] {
  const growth = (Number(about.growRate ?? 0) || 0) + (Number(about.growRateAdd ?? 0) || 0);
  return TALENTS.map(([key, name]) => {
    const grown = numberOf(about, `apt${key}Evolution`);
    const own = numberOf(about, `apt${key}`) + grown;
    const more = numberOf(about, `apt${key}Ex`);
    return { name, own, grown, more, final: Math.round((own + more) * growth) };
  });
}
