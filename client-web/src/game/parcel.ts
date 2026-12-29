/** What a player puts into a mail and what he may ask for it (MailManagerPanel, MailPanel): silver, gold, one thing of the bag or one pet, and a payment. */
import type { Value } from "../net/channel.ts";
import { BAG_PAGES, pagesOf } from "./bag.ts";
import { numberOf } from "./hero.ts";
import { lying, Places, type Owned } from "./items.ts";
import type { Mail } from "./mail.ts";
import { idOf, type Pet } from "./pets.ts";
import type { Session } from "./session.ts";

export interface Coins { readonly money: number; readonly gold: number }
/** Nothing in `gives` or `asks` means that its box is not ticked. */
export interface Parcel { readonly thing?: Owned; readonly pet?: Pet; readonly gives?: Coins; readonly asks?: Coins }
type Self = Session["self"];
const [BAG_TABLE, PET_TABLE, NOTHING, ON_DELIVERY] = [9, 39, -1, 1];
const isSome = (coins: Coins | undefined): boolean => coins !== undefined && (coins.money > 0 || coins.gold > 0);
const holds = ({ thing, pet, gives }: Parcel): boolean => thing !== undefined || pet !== undefined || isSome(gives);

/** The words for the server, always with every field as the original sends them. */
export function parcelWords({ thing, pet, gives, asks }: Parcel): Readonly<Record<string, Value>> {
  return {
    codFlag: asks ? ON_DELIVERY : NOTHING, codMoney: asks?.money ?? 0, codGold: asks?.gold ?? 0, money: gives?.money ?? 0, gold: gives?.gold ?? 0,
    type: thing ? BAG_TABLE : pet ? PET_TABLE : NOTHING, id: thing?.id ?? (pet ? idOf(pet) : NOTHING), readDate: NOTHING,
  };
}
/** Why this parcel cannot go. */
export function parcelRefusal(parcel: Parcel, self: Self): string | undefined {
  const { gives, asks } = parcel;
  if (gives && (gives.money > numberOf(self, "money") || gives.gold > numberOf(self, "gold"))) return "Lỗi số vàng điền vào!";
  if (isSome(asks) && !holds(parcel)) return "Thư thu phí phải kèm vật phẩm, pet hoặc tiền.";
  return undefined;
}
export const isEmptyParcel = (parcel: Parcel): boolean => !holds(parcel);

export const isPaid = ({ feeSilver, feeGold }: Mail): boolean => feeSilver > 0 || feeGold > 0;
/** The question before a payment. What it costs is red. */
export function payQuestion({ feeSilver, feeGold, from }: Mail): string {
  const red = (words: string | number): string => `{#FF0000|${words}}`;
  const sums = [...(feeGold > 0 ? [`[${red(feeGold)}] vàng`] : []), ...(feeSilver > 0 ? [`[${red(feeSilver)}] bạc`] : [])].join(" và ");
  return `Đây là thư ${red("Thu phí")}, vui lòng đọc kỹ để tránh bị lừa. \nXác nhận trả ${sums} cho [${from}]?`;
}
/** Why what lies in the mail cannot be taken now. */
export function takeRefusal({ feeSilver, feeGold, gift, pet }: Mail, { self, things, pets }: Pick<Session, "self" | "things" | "pets">): string | undefined {
  if (feeSilver > numberOf(self, "money") || feeGold > numberOf(self, "gold")) return "Bạn không có đủ tiền để trả thư này!";
  const places = pagesOf(self).slice(0, BAG_PAGES).reduce((all, page) => all + (page.open ? page.places.length : 0), 0);
  if (gift && lying(things, Places.bag).size >= places) return "Bạn không có đủ chỗ trống trong túi đồ!";
  if (pet && pets.size >= numberOf(self, "petMaxNum")) return "Bạn không có đủ chỗ trống trong túi pet!";
  return undefined;
}
