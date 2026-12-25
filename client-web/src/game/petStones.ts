/** "Tụ Linh Bảo Thạch": stones for the gear of pets. They lie in a bag of their own and are known there by their place. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export interface Stone { readonly name: string; readonly picture: string; readonly level: number; readonly next: number; readonly prop: number; readonly amount: number; readonly silver: number; readonly melts: number; readonly isEnergy: boolean }
export interface StoneSkill { readonly name: string; readonly words: string; readonly isActive: boolean }
export interface StoneData { readonly stones: Readonly<Record<string, Stone>>; readonly skills: Readonly<Record<string, StoneSkill>>; readonly rules: readonly string[]; readonly guide: string }
export interface Pile { readonly place: number; readonly id: number; readonly count: number; readonly skill: number }
export interface Inlaid { readonly id: number; readonly skill: number }

export const [FULL, HOLES, FOR_ENERGY] = [5, 6, 5];
export const ENERGY = "energyStone";
/** What a new skill costs: one that makes a skill of the pet stronger, or one that always works. */
export const COSTS = { active: 1000, passive: 500 } as const;
const KINDS = { active: 2, passive: 1 } as const;
export type Way = keyof typeof COSTS;
const PROPS: Readonly<Record<number, string>> = { 1: "HP", 2: "MP", 4: "Công VL", 5: "Công MP", 6: "Phòng VL", 7: "Phòng MP", 8: "Chính Xác", 9: "Né", 13: "Bạo Kích", 31: "Kháng Bạo", 11: "Tốc", 10: "Phản Kích", 61: "Kháng Xuyên", 34: "Miễn Tử", 72: "Phá Kích", 43: "Kháng Choáng", 44: "Kháng Hỗn Loạn", 46: "Kháng Độc", 45: "Kháng Mê", 52: "Loạn Chính Xác", 53: "Choáng Chính Xác", 54: "Độc Chính Xác", 56: "Mê Chính Xác" };
export const propWords = ({ prop, amount }: Stone): string => `${PROPS[prop] ?? `Thuộc tính ${prop}`} +${amount}`;

const partsOf = (value: Value | undefined): readonly (readonly [place: number, parts: readonly Value[]])[] =>
  Object.entries(Array.isArray(value) ? value : dict(value)).flatMap(([place, parts]) => (parts && typeof parts === "object" ? [[Number(place), listOf(parts)] as const] : []));
export const bagOf = (value: Value | undefined): readonly Pile[] => partsOf(value).map(([place, [id, count, skill]]) => ({ place, id: Number(id), count: Number(count), skill: Number(skill) || 0 })).filter(({ id, count }) => id > 0 && count > 0);
/** The stones in a piece of gear, by hole from 1. The server says -1 for none. */
export const inlaidOf = (value: Value | undefined): ReadonlyMap<number, Inlaid> => new Map(partsOf(value).map(([hole, [id, , skill]]) => [hole, { id: Number(id), skill: Number(skill) || 0 }]));
/** Where a stone goes: the first hole takes only stones with energy, the others take any. */
export function holeFor({ isEnergy }: Stone, inlaid: ReadonlyMap<number, Inlaid>): number | undefined {
  return Array.from({ length: HOLES }, (_, index) => index + 1).find((hole) => !inlaid.has(hole) && (hole > 1 || isEnergy));
}
/** Stones of a pile that are not chosen yet. */
export const leftOf = ({ place, count }: Pile, chosen: readonly (Pile | undefined)[]): number => count - chosen.filter((one) => one?.place === place).length;

/** The server tells with this why it refuses. */
const NOTE = "onSystemMidMsgOrNote";
const changed = async (session: Session, call: string, ...parts: readonly Value[]): Promise<readonly Pile[]> => bagOf(await session.askUnless(NOTE, call, ...parts));
const own = (session: Session): number => Number(session.self.id ?? 0);
export const readBag = async (session: Session): Promise<readonly Pile[]> => bagOf(await session.askList("initPetStonePanel", own(session)));
export const readInlaid = async (session: Session, gear: number): Promise<ReadonlyMap<number, Inlaid>> => inlaidOf(await session.ask("getPetStoneByEid", gear));
export const fuse = (session: Session, { place }: Pile, count: number): Promise<readonly Pile[]> => changed(session, "composePetStone", place, count, own(session));
export const giveEnergy = (session: Session, piles: readonly Pile[]): Promise<readonly Pile[]> => changed(session, "absorbPetStone", piles.map(({ place }) => place), own(session));
export const melt = (session: Session, { place }: Pile, count: number): Promise<readonly Pile[]> => changed(session, "resolvePetStone", place, count, own(session));
async function inlay(session: Session, call: string, ...parts: readonly Value[]): Promise<readonly Pile[]> {
  const answer = dict(await session.askUnless(NOTE, call, ...parts));
  if (answer.bagData === undefined) throw new Error("Chưa thực hiện được.");
  return bagOf(answer.bagData);
}
export const setStone = (session: Session, gear: number, hole: number, { place }: Pile): Promise<readonly Pile[]> => inlay(session, "petStoneSet", gear, hole, place, own(session));
export const takeStone = (session: Session, gear: number, hole: number): Promise<readonly Pile[]> => inlay(session, "removePetStone", gear, hole, own(session), gear);
/** Draws a new skill for a stone with energy. One of a pile gets a place of its own. */
export async function drawSkill(session: Session, { place }: Pile, way: Way): Promise<{ readonly bag: readonly Pile[]; readonly place: number }> {
  const answer = dict(await session.askUnless(NOTE, "changePetStoneEnergy", place, own(session), KINDS[way]));
  if (answer.bagData === undefined) throw new Error("Chưa luyện được.");
  return { bag: bagOf(answer.bagData), place: Number(answer.newSid) };
}
