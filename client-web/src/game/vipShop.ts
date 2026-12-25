/** The shop for VIP: six goods that change every four hours, cheaper with a higher VIP level, each to be bought once. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

/** Limits of the server: internal/application/shop/vip_refresh.go. */
export const [REFRESH_PRICE, REFRESHES] = [20, 5];
const EQUIPMENT = 19;

export interface Offer { readonly id: number; readonly equipment: boolean; readonly template: number; readonly price: number; readonly before: number; readonly isSold: boolean }
export interface Bought { readonly who: string; readonly equipment: boolean; readonly template: number; readonly at: number }
export interface VipShop { readonly offers: readonly Offer[]; readonly changesAt: number; readonly bought: readonly Bought[] }

export const boughtOf = (value: Value | undefined): readonly Bought[] => listOf(value).map(dict)
  .map(({ cName, type, itemId, time }) => ({ who: String(cName ?? ""), equipment: Number(type) === EQUIPMENT, template: Number(itemId), at: Number(time) }))
  .toSorted((one, two) => two.at - one.at);

/** Undefined for those who are not VIP; the server tells them why. */
export function vipShopOf(value: Value | undefined): VipShop | undefined {
  const { flag, vipShop, reflashTime, shopDynamic } = dict(value);
  if (flag !== true) return undefined;
  const offers = listOf(vipShop).map(dict).map(({ id, type, itemId, gold, priceAll, flag: sold }) => ({ id: Number(id), equipment: Number(type) === EQUIPMENT, template: Number(itemId), price: Number(gold), before: Number(priceAll), isSold: sold === true }));
  return { offers, changesAt: Number(reflashTime ?? 0), bought: boughtOf(shopDynamic) };
}
export const readVipShop = async (session: Session): Promise<VipShop | undefined> => vipShopOf(await session.ask("getVipShopConfig"));
export const changeOffers = async (session: Session): Promise<VipShop | undefined> => vipShopOf(await session.ask("getVipShopCharConfig"));
/** The shop after buying, or nothing if the server refused. */
export async function buyOffer(session: Session, shop: VipShop, id: number): Promise<VipShop | undefined> {
  const { flag, shopDynamic } = dict(await session.ask("buyVipShopItem", id, 1));
  if (flag !== true) return undefined;
  return { ...shop, offers: shop.offers.map((offer) => (offer.id === id ? { ...offer, isSold: true } : offer)), bought: boughtOf(shopDynamic) };
}
