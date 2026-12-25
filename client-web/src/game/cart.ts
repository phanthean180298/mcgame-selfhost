/** The cart of the big shop: goods paid with gold, bought all at once. */
import { GOLD, type Good, type Price } from "./shop.ts";

export interface InCart { readonly good: Good; readonly count: number }
export const MOST_GOODS = 20;
const goldOf = ([, , , prices]: Good): number => (prices.length === 1 && prices[0]![0] === GOLD ? prices[0]![1] : 0);
export const costOfLine = ({ good, count }: InCart): number => goldOf(good) * count;
export const totalOf = (cart: readonly InCart[]): number => cart.reduce((sum, line) => sum + costOfLine(line), 0);
/** Why something can't go into the cart. */
export function whyNotInCart(cart: readonly InCart[], good: Good): string | undefined {
  if (goldOf(good) === 0) return "Xe hàng chỉ nhận món trả bằng K.phiếu hoặc vàng.";
  if (good[4] === 1) return "Món này chỉ trả bằng vàng, hãy mua riêng.";
  if (cart.length >= MOST_GOODS) return "Xe hàng đã đầy";
  return cart.some((line) => line.good[0] === good[0]) ? "Trong xe hàng đã có vật phẩm cùng loại" : undefined;
}
/** What the server wants: the place in the shop, how many, and the price the player read if the server told it. */
export const orderOf = (cart: readonly InCart[], shown: (id: number) => readonly Price[] | undefined = () => undefined): readonly (readonly (number | readonly Price[])[])[] =>
  cart.map(({ good, count }) => { const prices = shown(good[0]) && good[3]; return prices ? [good[0], count, prices] : [good[0], count]; });
