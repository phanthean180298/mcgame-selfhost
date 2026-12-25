/** The cart of the big shop: goods paid with gold, bought all at once. */
import { GOLD, type Good } from "./shop.ts";

export interface InCart { readonly good: Good; readonly count: number }
export const MOST_GOODS = 20;
const goldOf = ([, , , prices]: Good): number => (prices.length === 1 && prices[0]![0] === GOLD ? prices[0]![1] : 0);
export const costOfLine = ({ good, count }: InCart): number => goldOf(good) * count;
export const totalOf = (cart: readonly InCart[]): number => cart.reduce((sum, line) => sum + costOfLine(line), 0);
/** Why something can't go into the cart. */
export function whyNotInCart(cart: readonly InCart[], good: Good): string | undefined {
  if (goldOf(good) === 0) return "Xe hàng chỉ nhận món trả bằng K.phiếu hoặc Vcoin.";
  if (good[4] === 1) return "Món này chỉ trả bằng Vcoin, hãy mua riêng.";
  if (cart.length >= MOST_GOODS) return "Xe hàng đã đầy";
  return cart.some((line) => line.good[0] === good[0]) ? "Trong xe hàng đã có vật phẩm cùng loại" : undefined;
}
/** What the server wants: how many of every place of the shop. */
export const orderOf = (cart: readonly InCart[]): Readonly<Record<string, number>> => Object.fromEntries(cart.map(({ good, count }) => [String(good[0]), count]));
