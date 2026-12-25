/** How an owned item looks: its picture for an item place, and the words that explain it. */
import type { Bonus, Owned } from "../game/items.ts";
import { PREFIXES } from "../game/quality.ts";
import { itemRow, number, type ItemRow } from "./data.ts";
import { make } from "./dom.ts";
import type { Item, Quality } from "./frame.ts";
import { thingLines, thingTip } from "./tips.ts";

export const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange", "orange"];
/** Names of the numbers equipment adds. The two in percent have their own numbers. */
const BONUSES: Readonly<Record<number, string>> = {
  1: "Giới hạn HP", 2: "Giới hạn MP", 3: "Năng lượng", 4: "Công vật lý", 5: "Công ma pháp", 6: "Phòng vật lý", 7: "Phòng ma pháp", 8: "Chính xác", 9: "Né tránh", 10: "Phản kích",
  11: "Tốc độ", 12: "Liên kích", 13: "Bạo kích", 14: "Xuyên phòng ngự", 20: "Lực", 21: "Nhẫn", 22: "Trí", 23: "Thần", 24: "Giới hạn HP", 25: "Giới hạn MP", 27: "Kháng bạo kích", 28: "Kháng debuff", 29: "Kháng xuyên",
};
const PERCENT = new Set([24, 25]);
const MAIN_ARTIFACT = 800;
/** Diamonds and materials: one name for every level, and the colour tells which. */
const LEVELLED = new Set([600, 601, 602, 603, 604, 605]);

/** The texts of the game carry line breaks for narrow boxes. Only those after a sentence are kept. */
export const flowing = (words: string): string => words.replace(/([.!?:;]?)\s*(?:\\n|\n)\s*/g, (_, end: string) => (end ? `${end}\n` : " ")).trim();

/** Equipment whose template names a colour keeps it and has no prefix. Main artifacts have none either. */
export const prefixOf = (thing: Owned, row: ItemRow): string => (thing.equipment && row[4] < 0 && row[7] !== MAIN_ARTIFACT ? PREFIXES[thing.prefix] ?? "" : "");
export interface Seen { readonly thing: Owned; readonly row: ItemRow; readonly item: Item }
export async function see(thing: Owned): Promise<Seen> {
  const row = (await itemRow(thing.equipment, thing.template)) ?? [`Vật phẩm ${thing.template}`, "", "", 0, 0, [], 0, 0] as const;
  const color = row[4] < 0 ? thing.color : row[4];
  const level = !thing.equipment && LEVELLED.has(row[7]) && thing.color >= 0 ? ` cấp ${thing.color + 1}` : "";
  const name = `${prefixOf(thing, row)}${row[0]}${level}${thing.stars > 0 ? ` +${thing.stars}` : ""}`;
  const quality = QUALITIES[color] ?? "common";
  return { thing, row, item: { name, picture: row[1] && `/art/icons/${row[1]}`, quality, count: thing.count, tip: () => thingTip(thing, row, name, quality) } };
}
export const bonusWords = ([prop, amount]: Bonus): string => `${BONUSES[prop] ?? `Thuộc tính ${prop}`} +${number.format(amount)}${PERCENT.has(prop) ? "%" : ""}`;
/** The explanation, with buttons for what can be done with the item. It says the same as the tip under the mouse; the short form stands until that is read. */
export function explain({ thing, row, item }: Seen, ...buttons: readonly HTMLElement[]): HTMLElement {
  const name = make("h3", "", item.name);
  name.dataset.quality = item.quality;
  const facts = make("div", "facts", ...thing.bonuses.map((one) => make("p", "", bonusWords(one))), ...(row[2] ? [make("p", "soft", flowing(row[2]))] : []));
  thingLines(thing, row).then((lines) => { if (lines.length > 0) facts.replaceChildren(...lines); }).catch((error: unknown) => console.warn("The facts of an item could not be read.", error));
  return make("section", "well about-item", name, facts, ...(buttons.length > 0 ? [make("div", "row", ...buttons)] : []));
}
