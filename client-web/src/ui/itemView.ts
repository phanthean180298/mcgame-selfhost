/** How an owned item looks: its picture for an item place, and the words that explain it. */
import type { Bonus, Owned } from "../game/items.ts";
import { PREFIXES } from "../game/quality.ts";
import { itemRow, number, type ItemRow } from "./data.ts";
import { make } from "./dom.ts";
import type { Item, Quality } from "./frame.ts";
import { thingBox, thingTip } from "./tips.ts";

export const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange", "red"];
/** Names of the numbers equipment adds. The two in percent have their own numbers. */
const BONUSES: Readonly<Record<number, string>> = {
  1: "Giới hạn HP", 2: "Giới hạn MP", 3: "Năng lượng", 4: "Công vật lý", 5: "Công ma pháp", 6: "Phòng vật lý", 7: "Phòng ma pháp", 8: "Chính xác", 9: "Né tránh", 10: "Phản kích",
  11: "Tốc độ", 12: "Liên kích", 13: "Bạo kích", 14: "Xuyên phòng ngự", 20: "Lực", 21: "Nhẫn", 22: "Trí", 23: "Thần", 24: "Giới hạn HP", 25: "Giới hạn MP", 27: "Kháng bạo kích", 28: "Kháng debuff", 29: "Kháng xuyên",
};
const PERCENT = new Set([24, 25]);
const MAIN_ARTIFACT = 800;
/** Diamonds and materials: one name for every level, and the colour tells which. */
const LEVELLED = new Set([600, 601, 602, 603, 604, 605]);

/** Things whose place wears their colour, as in Slot.as: equipment, materials, runes, feathers and a few named ones. A thing that is only shown, as in a shop, never does. */
const RIMMED_TYPES = new Set([503, 600, 601, 602, 603, 604, 605, 610, 611, 612, 1401, 1402, 1403, 1404]);
const [FIRST_NAMED, LAST_NAMED] = [3849, 3859];
export const hasRim = ({ id, equipment, template }: Pick<Owned, "id" | "equipment" | "template">, type: number): boolean =>
  id > 0 && (equipment || RIMMED_TYPES.has(type) || (type === 550 && template >= FIRST_NAMED && template <= LAST_NAMED));

/** The texts of the game carry line breaks for narrow boxes. Only those after a sentence are kept. */
export const flowing = (words: string): string => words.replace(/([.!?:;]?)\s*(?:\\n|\n)\s*/g, (_, end: string) => (end ? `${end}\n` : " ")).trim();

/** Equipment whose template names a colour keeps it and has no prefix. Main artifacts have none either. */
export const prefixOf = (thing: Owned, row: ItemRow): string => (thing.equipment && row[4] < 0 && row[7] !== MAIN_ARTIFACT ? PREFIXES[thing.prefix] ?? "" : "");
/** The number after a name is the level of its sublimation, as in TipEquip.as. Stars are only shown as pictures. */
const sublimedWords = (thing: Owned, row: ItemRow): string => {
  const level = thing.equipment && row[4] < 0 ? thing.extras?.sublime?.level ?? 0 : 0;
  return level > 0 ? `+${level}` : "";
};
/** Sublimed equipment turns red, the gear of pets does not. */
const SUBLIMED = 5;
const isSublimed = (thing: Owned, [, , , , , , , , only]: ItemRow): boolean => thing.equipment && !only && (thing.extras?.sublime?.level ?? 0) > 0;
export interface Seen { readonly thing: Owned; readonly row: ItemRow; readonly item: Item }
export async function see(thing: Owned): Promise<Seen> {
  const row = (await itemRow(thing.equipment, thing.template)) ?? [`Vật phẩm ${thing.template}`, "", "", 0, 0, [], 0, 0] as const;
  const color = isSublimed(thing, row) ? SUBLIMED : row[4] < 0 ? thing.color : row[4];
  const level = !thing.equipment && LEVELLED.has(row[7]) && thing.color >= 0 ? ` cấp ${thing.color + 1}` : "";
  const name = `${prefixOf(thing, row)}${row[0]}${level}${sublimedWords(thing, row)}`;
  const quality = QUALITIES[color] ?? "common";
  const rim = hasRim(thing, row[7]) ? quality : "common";
  const picture = row[1] && `/art/icons/${row[1]}`;
  return { thing, row, item: { name, picture, quality, rim, count: thing.count, link: thing.id > 0 ? { thing: thing.id, equipment: thing.equipment, rank: Math.max(0, color), name: `${prefixOf(thing, row)}${row[0]}` } : { equipment: thing.equipment, template: thing.template, name: row[0] }, tip: () => thingTip(thing, row, { name, picture, quality }) } };
}
export const bonusWords = ([prop, amount]: Bonus): string => `${BONUSES[prop] ?? `Thuộc tính ${prop}`} +${number.format(amount)}${PERCENT.has(prop) ? "%" : ""}`;
/** The box of the original, with buttons for what can be done in this window. */
export function explain({ thing, row, item }: Seen, ...buttons: readonly HTMLElement[]): HTMLElement {
  const { view, ready } = thingBox(thing, row, item);
  ready.catch((error: unknown) => console.warn("The facts of an item could not be read.", error));
  if (buttons.length > 0) view.append(make("div", "row", ...buttons));
  return view;
}
