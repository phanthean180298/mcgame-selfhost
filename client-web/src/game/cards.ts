/** "Thẻ Bài Pha Lê": five cards from six pictures, paid in crystals by the kind of hand. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

export interface CardData { readonly ground: string; readonly back: string; readonly faces: readonly string[]; readonly rules: string }
export interface Cards { readonly most: number; readonly used: number; /** Pictures from 1 to 6, empty before the cards are dealt. */ readonly hand: readonly number[]; readonly swapPrice: number }
export type Marks = readonly boolean[];
export const FROM_LEVEL = 80;
export const HAND = 5;
const [SWAP_STEP, FREE_PLAYS, PLAY_PRICE, PLAY_STEP, PLAY_TOP] = [5, 5, 20, 5, 40];
export const KINDS: readonly (readonly [name: string, crystals: number])[] = [["Thùng 5 lá", 144000], ["Sảnh 5 lá", 90000], ["Tứ quý", 54000], ["Cù lũ", 30000], ["Sảnh 4 lá", 18000], ["Thùng 3 lá", 12000], ["2 đôi", 7200], ["1 đôi", 3600], ["Không", 600]];
export const valueOf = (kind: number, level: number): number => Math.ceil((KINDS[kind]![1] * (1 + (level - 60) * 0.0125)) / 2);

/** Which line of the list a hand is on, counted from 0. */
export function kindOf(hand: readonly number[]): number {
  const kinds = [...new Set(hand)].sort((one, two) => one - two);
  const most = Math.max(...kinds.map((kind) => hand.filter((card) => card === kind).length));
  const span = (from: number, to: number): number => kinds[to]! - kinds[from]!;
  switch (kinds.length) {
    case 1: return 0;
    case 2: return most === 4 ? 2 : 3;
    case 3: return most === 3 ? 5 : 6;
    case 4: return span(0, 3) === 3 ? 4 : 7;
    default: return span(0, 4) === 4 ? 1 : span(0, 3) === 3 || span(1, 4) === 3 ? 4 : 8;
  }
}
/** After a swap the server names only the new cards. */
export function cardsOf(answer: Value, before: readonly number[] = []): Cards {
  const all = dict(answer);
  const hand = all.flag === true ? [] : Array.from({ length: HAND }, (_, index) => Number(all[`s${index + 1}`] ?? before[index]) || 0);
  return { most: Number(all.max) || 0, used: Number(all.now) || 0, hand, swapPrice: (Number(all.changeTime) || 0) * SWAP_STEP };
}
export const playPrice = ({ most }: Cards): number => Math.min(PLAY_PRICE + (most - FREE_PLAYS) * PLAY_STEP, PLAY_TOP);

const SAYS = "onSystemSay";
export const readCards = async (session: Session): Promise<Cards> => cardsOf(await session.ask("initCardPlayPanel"));
export const deal = async (session: Session): Promise<Cards> => cardsOf(await session.askUnless(SAYS, "startGame"));
export const swap = async (session: Session, { hand }: Cards, marks: Marks): Promise<Cards> => cardsOf(await session.askUnless(SAYS, "changeCard", ...marks), hand);
export const take = async (session: Session): Promise<number> => Number(dict(await session.askUnless(SAYS, "getCardAward")).point) || 0;
export const addPlay = async (session: Session): Promise<void> => { await session.askUnless(SAYS, "addPlayTime"); };
