/** What every shop sells and for how much, and what a shop pays for a thing. The rules are those of the server: internal/application/shop. */
import { colorOf, prefixAt } from "../../src/game/quality.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Currency, Good, Price } from "../../src/game/shop.ts";
import { GOLD, POINT, SILVER } from "../../src/game/shop.ts";
import { ROOT, rowsOf, type Row } from "./names.ts";

const [EQUIPMENT, HIDDEN, VIP_SHOP] = ["19", "5", "99"];
/** Items taken out of the game: internal/domain/item/retired.go. */
const RETIRED = new Set([...readFileSync(join(ROOT, "internal/domain/item/retired.go"), "utf8").matchAll(/(\d+): true/g)].map(([, id]) => id!));
/** Tabs of the big shop in the order of the original, each with the shop it shows. */
const TABS = [["Pet", "67"], ["Quý", "65"], ["Ng.liệu", "66"], ["B.thạch", "36"], ["Sách", "35"], ["Skill", "81"], ["Điểm", "70"], ["Thời trang", "88"], ["Vật phẩm bay", "89"]] as const;
const MARKED = [["Hot", "1"], ["Sale", "2"], ["New", "4"]] as const;
const BONUSES = [["mainProp1", "mainPropNum1"], ["mainProp2", "mainPropNum2"], ["prop1", "propNum1"], ["prop2", "propNum2"]] as const;
/** Shops that a window opens by itself (openShopDirect), so no person names them: 98 takes the points of the pet arena, 136 those of the arena of ordinary pets, 137 sells hunting books and 138 food that raises stats, both for silver. */
const OF_WINDOWS = ["98", "136", "137", "138"];
const count = (value: string | undefined): number => Number(value) || 0;
type Templates = ReadonlyMap<string, Row>;

function pricesOf(slot: Row, item: Row | undefined): readonly Price[] {
  const special = ([["pType1", "pNum1"], ["pType2", "pNum2"]] as const).map(([kind, amount]) => [count(slot[kind]), count(slot[amount])] as const).filter(([kind]) => kind > 0);
  if (special.length > 0) return special.some(([, amount]) => amount > 0) ? special.filter(([, amount]) => amount > 0) : [];
  if (count(slot.point) > 0 && count(slot.gold) <= 0 && count(slot.money) <= 0) return [[POINT, count(slot.point)]];
  const own = count(slot.gold) > 0 || count(slot.money) > 0;
  const [gold, silver] = own ? [count(slot.gold), count(slot.money)] : [count(item?.gold), count(item?.price)];
  return gold > 0 ? [[GOLD, gold]] : silver > 0 ? [[SILVER, silver]] : [];
}
/** Undefined for what the server would never sell. */
function goodOf(slot: Row, items: Templates, equipment: Templates): Good | undefined {
  const isEquipment = slot.type === EQUIPMENT;
  const row = (isEquipment ? equipment : items).get(slot.itemId!);
  const prices = pricesOf(slot, isEquipment ? undefined : row);
  if (!row || prices.length === 0) return undefined;
  const bonuses = isEquipment ? BONUSES.map(([prop, amount]) => [count(row[prop]), count(row[amount])] as const).filter(([prop, amount]) => prop > 0 && amount > 0) : [];
  const quality = count(slot.quality);
  const good = [Number(slot.id), isEquipment ? 1 : 0, Number(slot.itemId), prices, slot.gt === "1" ? 1 : 0, Math.max(0, colorOf(quality), isEquipment ? count(row.color) : 0), bonuses] as const;
  return isEquipment && quality > 0 ? [...good, prefixAt(quality)] : good;
}
/** A quarter of the price, or 1 for what costs gold, and never more than the cheapest silver price of any shop. */
export function salesOf(templates: Templates, slots: readonly Row[], isEquipment: boolean): Readonly<Record<string, number>> {
  const cheapest = new Map<string, number>();
  for (const slot of slots) {
    if ((slot.type === EQUIPMENT) !== isEquipment) continue;
    const kind = count(slot.pType1);
    const price = kind > 0 ? (kind <= 2 ? count(slot.pNum1) : 0) : count(slot.gold) > 0 ? 0 : count(slot.money);
    if (price > 0) cheapest.set(slot.itemId!, Math.min(price, cheapest.get(slot.itemId!) ?? Infinity));
  }
  return Object.fromEntries([...templates.values()].filter(({ tradable }) => count(tradable) > 0)
    .map(({ id, price, gold }) => [id!, Math.min(count(gold) > 0 ? 1 : Math.trunc(Math.trunc(count(price)) / 4), cheapest.get(id!) ?? Infinity)] as const).filter(([, each]) => each > 0));
}
/** Names of the point currencies, as the server keeps them. It cannot take the ones without a name. */
function currenciesOf(): Readonly<Record<string, Currency>> {
  const code = (name: string): string => readFileSync(join(ROOT, "internal/domain/character", name), "utf8");
  const ids = new Map([...code("character.go").matchAll(/^\s*(Currency\w+)\s*=\s*(\d+)/gm)].map(([, name, id]) => [name!, Number(id)]));
  return Object.fromEntries([...code("currency_keys.go").matchAll(/^\s*(Currency\w+):\s*\{.*ClientKey: "([^"]+)", Label: "([^"]+)"/gm)].map(([, name, key, label]) => [ids.get(name!), [key!, label!]] as const).filter(([id]) => id !== undefined));
}

/** Everything the VIP shop picks its goods from. The server always takes free gold for them. */
export function vipGoods(): readonly Good[] {
  const byId = (table: string): Templates => new Map(rowsOf(table).map((row) => [row.id!, row]));
  const [items, equipment] = [byId("TBL_ITEM_TEMPLATE"), byId("TBL_EQUIPT_TEMPLATE")];
  return rowsOf("TBL_SHOP_SLOT").filter(({ sid, st, type, itemId }) => sid === VIP_SHOP && st !== HIDDEN && (type === EQUIPMENT || !RETIRED.has(itemId!)))
    .toSorted((one, two) => count(one.position) - count(two.position)).map((slot) => goodOf(slot, items, equipment)).filter((good) => good !== undefined);
}

export function packShops(save: (name: string, data: string) => void): void {
  const byId = (table: string): Templates => new Map(rowsOf(table).map((row) => [row.id!, row]));
  const [items, equipment] = [byId("TBL_ITEM_TEMPLATE"), byId("TBL_EQUIPT_TEMPLATE")];
  const currencies = currenciesOf();
  const slots = rowsOf("TBL_SHOP_SLOT").filter(({ type, itemId }) => type === EQUIPMENT || !RETIRED.has(itemId!)).toSorted((one, two) => count(one.position) - count(two.position));
  const goods = (fits: (slot: Row) => boolean): readonly Good[] => slots.filter((slot) => slot.sid !== VIP_SHOP && slot.st !== HIDDEN && fits(slot)).map((slot) => goodOf(slot, items, equipment)).filter((good) => good !== undefined && good[3].every(([kind]) => kind <= 0 || kind in currencies)) as readonly Good[];
  const people = Object.fromEntries([...new Set([...rowsOf("TBL_NPC").map(({ shopId }) => shopId!), ...OF_WINDOWS])].filter((id) => count(id) > 0).map((id) => [id, goods(({ sid }) => sid === id)]));
  /** Some of its goods share a place; the original shows those by number. */
  const places = new Map(slots.map(({ id, position }) => [Number(id), count(position)]));
  for (const id of OF_WINDOWS) people[id] = people[id]!.toSorted((one, two) => places.get(one[0])! - places.get(two[0])! || one[0] - two[0]);
  const system = new Set<string>(TABS.map(([, sid]) => sid));
  const big = [...MARKED.map(([name, mark]) => [name, goods(({ st, sid }) => st === mark && system.has(sid!))] as const), ...TABS.map(([name, shop]) => [name, goods(({ sid }) => sid === shop)] as const)];
  save("data/shops.json", JSON.stringify({ people, big, currencies }));
  save("data/sales.json", JSON.stringify({ i: salesOf(items, slots, false), e: salesOf(equipment, slots, true) }));
}
