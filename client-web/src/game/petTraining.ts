/** The rules and calls of the training window for pets. The server decides everything again, so this only tells the player beforehand. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import { chanceIn } from "./liveRates.ts";
import { growthRank, idOf, isFighting, looksOf, numbersOf, type Pet } from "./pets.ts";
import { md5 } from "../net/md5.ts";
import type { Session } from "./session.ts";

export const Pill = { points: 1, aptitude: 2, star: 3, growth: 4, clear: 5, blessing: 6, lucky: 7, spirit: 8 } as const;
export type PillKind = (typeof Pill)[keyof typeof Pill];
/** What every pill does and how strongly, as in the item table of the server. */
type Power = readonly [kind: PillKind, power: number];
const PILLS: ReadonlyMap<number, Power> = new Map<number, Power>([
  [1526, [Pill.points, 1]],
  ...[275, 276, 277, 278, 279].map((id, index) => [id, [Pill.aptitude, index + 1]] as const),
  ...[1652, 1653, 1654, 1655, 1656].map((id, index) => [id, [Pill.aptitude, index + 1]] as const),
  ...([[1651, 2], [274, 5], [280, 6], [281, 7], [282, 8], [404, 9], [405, 10], [406, 11], [407, 12], [408, 13]] as const).map(([id, power]) => [id, [Pill.star, power]] as const),
  [283, [Pill.growth, 10]], [1870, [Pill.growth, 1]], [2245, [Pill.clear, 1]], [2276, [Pill.blessing, 1]],
  [2325, [Pill.lucky, 1]], [2326, [Pill.lucky, 1]], [3014, [Pill.spirit, 1]],
]);
export const pillOf = (template: number): readonly [kind: PillKind, power: number] | undefined => PILLS.get(template);

export const Rank = { white: 0, green: 1, blue: 2, purple: 3, orange: 4 } as const;
export const RANKS = ["trắng", "lục", "lam", "tím", "cam"] as const;
export const growthOf = (pet: Pet): number => Number(numbersOf(pet).growRate ?? 0) || 0;
export const rankOf = (pet: Pet): number => growthRank(growthOf(pet));
export const isLocked = (pet: Pet): boolean => numberOf(pet, "binded") > 0;
const DIVINE = 10;
export const isDivine = (pet: Pet): boolean => numberOf(looksOf(pet), "classIds") === DIVINE;

/** The chance to reach the next star, from star 1 to star 12, and the better one under the sign for clever pets. */
const STAR_ODDS = [100, 100, 90, 80, 70, 60, 50, 30, 30, 30, 30, 20] as const;
const CLEVER_ODDS = [100, 100, 100, 100, 100, 90, 75, 50, 50, 50, 50, 35] as const;
const CLEVER = 3262;
export const isClever = (auras: ReadonlyMap<number, { readonly state: number }>): boolean => [...auras.values()].some(({ state }) => state === CLEVER);
export const RISKY_STAR = 8;
export const starsOf = (pet: Pet): number => numberOf(numbersOf(pet), "upgradeNum");
export const starOdds = (stars: number, clever = false): number | undefined => chanceIn("rate_pet_star", stars, (clever ? CLEVER_ODDS : STAR_ODDS)[stars], clever ? 1 : 0);

const FUSION_ODDS = [100, 80, 50, 30] as const;
/** VIP 3 and higher add 1 to 7 for purple pets. */
const FIRST_VIP = 2;
export const FUSED = 4;
const SENIOR_ODDS: Readonly<Record<number, readonly number[]>> = { [Rank.blue]: [50, 53, 58, 65, 74, 85, 100], [Rank.purple]: [30, 33, 36, 40, 44, 49, 54, 60, 66, 73, 81, 90, 100] };
export const fusionOdds = (rank: number, vip: number): number | undefined => (rank === Rank.purple ? chanceIn("rate_pet_fusion", rank, FUSION_ODDS[rank]) + Math.max(0, vip - FIRST_VIP) : chanceIn("rate_pet_fusion", rank, FUSION_ODDS[rank]));
export const seniorOdds = (rank: number, count: number): number | undefined => chanceIn(rank === Rank.purple ? "rate_pet_senior_purple" : "rate_pet_senior_blue", count - FUSED, SENIOR_ODDS[rank]?.[count - FUSED]);
export const mostSenior = (rank: number): number => (SENIOR_ODDS[rank] ? SENIOR_ODDS[rank].length + FUSED - 1 : 0);
export const seniorPills = (rank: number, count: number): number => (rank === Rank.purple ? 2 * count : 1);

const RESTING = 3;
const GEAR_PLACES = 8;
/** What a pet still wears keeps it from being used up, and the original says which. */
export function whyKept(pet: Pet): string | undefined {
  if (Array.from({ length: GEAR_PLACES }, (_, index) => numberOf(numbersOf(pet), `equ${index + 1}`)).some((gear) => gear > 0)) return "Phải gỡ trang bị của pet phụ trước khi dung hợp";
  return Object.values(dict(dict(pet.soulInfo).data)).some(Boolean) ? "Pet phụ không thể có Mệnh Hồn" : undefined;
}
const isResting = (pet: Pet): boolean => !isFighting(pet) && [0, RESTING].includes(numberOf(pet, "state"));
/** A pet that is out, wears gear or carries souls cannot be used up. */
export const canBeUsedUp = (pet: Pet): boolean => isResting(pet) && !whyKept(pet);
/** Resting pets of the same kind and colour, also those that wear something. */
export const alikeOf = (main: Pet, all: readonly Pet[]): readonly Pet[] =>
  all.filter((pet) => idOf(pet) !== idOf(main) && numberOf(pet, "tid") === numberOf(main, "tid") && rankOf(pet) === rankOf(main) && isResting(pet));
/** Which pets can be used up for this one. */
export const partnersOf = (main: Pet, all: readonly Pet[]): readonly Pet[] => alikeOf(main, all).filter(canBeUsedUp);

const LUCK = 20;
const luckOf = (): number => chanceIn("rate_pet_luck_stone", 0, LUCK);
const ILLUSION_ODDS: Readonly<Record<number, readonly [divine: number, other: number]>> = { [Rank.purple]: [15, 10], [Rank.orange]: [30, 15] };
const SAME_KIND = 20;
export const illusionPets = (main: Pet, all: readonly Pet[]): readonly Pet[] => all.filter((pet) => idOf(pet) !== idOf(main) && rankOf(pet) >= Rank.purple && canBeUsedUp(pet));
/** The chance to give an aptitude of one pet to another. Every lucky stone adds the same. */
export function illusionOdds(main: Pet, cost: Pet, stones: number): number | undefined {
  const [one, two] = [main, cost].map((pet) => ILLUSION_ODDS[rankOf(pet)]?.[isDivine(pet) ? 0 : 1]);
  if (one === undefined || two === undefined || !isLocked(main)) return undefined;
  const same = numberOf(looksOf(main), "classId") === numberOf(looksOf(cost), "classId");
  return Math.min(100, (same ? one + two + SAME_KIND : (one + two) / 2) + stones * luckOf());
}
/** Stones that would bring the chance past the full hundred are not taken, as in the original. */
export function usefulStones(main: Pet, cost: Pet, stones: number): number {
  const bare = illusionOdds(main, cost, 0);
  return bare === undefined || luckOf() <= 0 ? stones : Math.min(stones, Math.max(0, Math.ceil((100 - bare) / luckOf())));
}
const PURPLE_STONE = 2325;
/** Purple stones work only where a purple pet is used up. */
export const stoneFits = (template: number, cost: Pet | undefined): boolean => template !== PURPLE_STONE || !cost || rankOf(cost) === Rank.purple;

export const APTITUDES = [["Strength", "Lực"], ["Agility", "Xảo"], ["Stamina", "Nhẫn"], ["Intelligence", "Trí"], ["Energy", "Thần"]] as const;
const HIGHEST = 1.2;
/** The points of a pet as they count now, and those not given yet. */
export const pointsOf = (pet: Pet): readonly (readonly [name: string, amount: number])[] =>
  [...APTITUDES.map(([key, name]) => [name, numberOf(numbersOf(pet), `final${key}`)] as const), ["Điểm", numberOf(numbersOf(pet), "lastPoint")]];
export interface Aptitude { readonly name: string; readonly own: number; readonly most: number; readonly more: number; /** What the feathers of an evolved pet add. */ readonly feathers: number }
export const aptitudesOf = (pet: Pet): readonly Aptitude[] => APTITUDES.map(([key, name]) => ({
  name, own: numberOf(numbersOf(pet), `apt${key}`), most: Math.round((Number(looksOf(pet)[`apt${key}`] ?? 0) || 0) * HIGHEST), more: numberOf(numbersOf(pet), `apt${key}Ex`), feathers: numberOf(numbersOf(pet), `apt${key}Evolution`),
}));

export type Told = Dict;
/** An empty answer means the server refused. Its reason comes as a note of its own. */
async function deed(session: Session, call: string, ...args: readonly Value[]): Promise<Told> {
  const answer = await session.ask(call, ...args);
  if (Object.keys(answer).length === 0) throw new Error("Chưa làm được việc này.");
  return answer;
}
const kept = (session: Session, pet: Pet, news: Dict): void => session.keepPet(idOf(pet), news);

export async function addStar(session: Session, pet: Pet, pill: number, blessing: number): Promise<boolean> {
  const { flag, starNum, growRateAdd } = await deed(session, "petStar", idOf(pet), pill, blessing || null);
  kept(session, pet, { upgradeNum: starNum!, growRateAdd: growRateAdd! });
  return flag === true;
}
export async function clearStars(session: Session, pet: Pet, pill: number): Promise<void> {
  await deed(session, "petStarClear", idOf(pet), pill);
  kept(session, pet, { upgradeNum: 0, growRateAdd: 0 });
}
export async function fuse(session: Session, main: Pet, used: readonly number[], senior: boolean): Promise<boolean> {
  const ids = [idOf(main), ...used];
  const { flag, grow } = await (senior ? deed(session, "seniorPetJoin", ids) : deed(session, "petJoin", ...ids));
  if (flag) kept(session, main, { growRate: grow! });
  return flag === true;
}
export interface Washed { readonly before: number; readonly after: number }
const washed = ({ before, after }: Told): Washed => ({ before: Number(before), after: Number(after) });
export async function washAptitude(session: Session, pet: Pet, pill: number): Promise<Washed> {
  const answer = await deed(session, "petXsd", idOf(pet), pill);
  kept(session, pet, { [String(answer.t)]: answer.num! });
  return washed(answer);
}
export async function washGrowth(session: Session, pet: Pet, pill: number): Promise<Washed> {
  const answer = await deed(session, "petPzXsd", idOf(pet), pill);
  kept(session, pet, { growRate: answer.num! });
  return washed(answer);
}
export async function resetPoints(session: Session, pet: Pet, pill: number): Promise<void> {
  if ((await deed(session, "petXd", idOf(pet), pill)).f !== true) throw new Error("Pet tẩy điểm phải là thần thú đã khóa.");
}
/** Gives the new number if it worked. It counts only after keepIllusion. The server wants the second password. */
export async function makeIllusion(session: Session, main: Pet, cost: number, stone: number, stones: number, kind: number, second: string): Promise<number | undefined> {
  const { isHint, value } = await deed(session, "petEat", idOf(main), cost, stone, stones, kind, md5(second));
  return isHint ? Number(value) : undefined;
}
export async function keepIllusion(session: Session, pet: Pet): Promise<void> {
  const { propName, value } = await deed(session, "ensurePetEat", idOf(pet));
  kept(session, pet, { [String(propName)]: value! });
}
export async function changeElement(session: Session, pet: Pet, element: number): Promise<void> {
  await deed(session, "elementPet", idOf(pet), element);
  kept(session, pet, { element });
}
/** The base money of the levels 1 to 5, 6 to 10 and so on. A new element costs a tenth of it. */
const LEVEL_MONEY = [2380, 2783, 3657, 5135, 7420, 10780, 15551, 22137, 31007, 42700, 57820, 77039, 101097, 130799, 167020, 210700, 262847, 324537, 396911, 481180, 578620, 690575, 818457, 963743, 1127980, 1312780, 1510278, 1725180, 1955780, 2206784, 2475287, 2758873] as const;
const [LEVELS, SHARE] = [5, 0.1] as const;
export const elementCost = (level: number): number => Math.round(LEVEL_MONEY[Math.min(LEVEL_MONEY.length, Math.max(1, Math.ceil(level / LEVELS))) - 1]! * SHARE);
