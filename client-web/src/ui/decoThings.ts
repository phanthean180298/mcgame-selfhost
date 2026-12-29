/** The things of "Hồn Khí Vương Tộc" as they lie in places, with the tips of the original (TipDecoShow, TipDecoRune, TipRuneChip, TipMysTreasure). */
import { amountWords, type DecoData, type Shape } from "../game/deco.ts";
import { make } from "./dom.ts";
import type { Item, Quality } from "./frame.ts";
import { QUALITIES } from "./itemView.ts";
import star from "./original/gearstar.webp";

export const POSITIONS = ["Hoàng Quan", "Thánh Quang", "Ấn Tích", "Pháp Trận"] as const;
export const KINDS = ["Th.Cổ Th.Binh", "Th.Cổ Ch.Trang", "Th.Cổ Ph.Sức", "C.Tịch V.Ưu", "D.Vật Th.Điện", "M.Bảo H.Động", "M.Bảo Đ.Mạc", "M.Bảo D.Cảnh", "M.Bảo L.Diễm", "M.Bảo L.Huyệt", "M.Bảo L.Viên"] as const;
const DAY = 24 * 60;
const BOTH = 2;
const [GREEN, CYAN, YELLOW] = ["#00ff00", "#00ffff", "#ffff00"];

export const pictureOf = (path: string): string => `/art/icons/${path}`;
const qualityOf = (level: number): Quality => QUALITIES[level - 1] ?? "common";
const words = (text: string, color = ""): HTMLElement => { const element = make("p", "", text); element.style.color = color; return element; };
const twoColours = (text: string, value: string): HTMLElement => { const element = words(text); element.append(Object.assign(make("span", "", value), { style: `color: ${CYAN}` })); return element; };
const nameOf = (name: string, quality: Quality): HTMLElement => { const element = make("b", "", name); element.dataset.quality = quality; return element; };
/** The picture with the name beside it, and the lines below. */
const headed = (picture: string, name: HTMLElement, ...rest: readonly HTMLElement[]): HTMLElement => make("div", "deco-tip", make("header", "", Object.assign(make("img"), { src: pictureOf(picture), alt: "" }), name), ...rest);
export const stars = (count: number): HTMLElement => make("span", "deco-stars", ...Array.from({ length: count }, () => Object.assign(make("img"), { src: star, alt: "" })));

export function shapeItem({ name, words: about, picture, gives, position, minutes }: Shape): Item {
  const lasts = minutes > 1 ? `${Math.round(minutes / DAY)}Ngày` : "Vĩnh viễn";
  const tip = (): HTMLElement => {
    const title = make("b", "", name);
    title.style.color = GREEN;
    return headed(picture, title, words(about), words(`Vị trí trang bị：Hồn Khí·${POSITIONS[position - 1]}`), words("Thuộc tính ngoài："), ...gives.map(([kind, amount]) => { const [before, after] = amountWords(kind, amount).split("+", BOTH); return twoColours(`${before}+`, after!); }), words(`Hiệu lực đến：${lasts}`, GREEN));
  };
  return { name, picture: pictureOf(picture), quality: "common", count: 1, tip };
}
export function runeItem(data: DecoData, id: number, count = 1): Item | undefined {
  const row = data.runes[id];
  if (!row) return undefined;
  const [name, kind, quality, level, prop, amount, worth, cost, next, picture] = row;
  const after = data.runes[next];
  const tip = (): HTMLElement => make("div", "deco-tip", nameOf(name, qualityOf(quality)), words(`Lv ${level}`, YELLOW), words(`Exp thăng cấp： ${cost}`), words(`Exp phân giải： ${worth}`), twoColours("Loại Phù Văn： ", kind === 1 ? "Nhân vật" : "Pet"),
    words("Hiệu quả trước："), words(amountWords(prop, amount), CYAN), ...(after ? [words("Hiệu quả sau："), words(amountWords(after[4], after[5]), CYAN)] : []));
  return { name, picture: pictureOf(picture), quality: qualityOf(quality), count, tip };
}
export function chipItem(data: DecoData, id: number, count: number): Item | undefined {
  const chip = data.chips[id];
  const rune = chip && data.runes[chip.rune];
  if (!rune) return undefined;
  const [name, quality] = [`Mảnh Vỡ ${rune[0]}`, qualityOf(rune[2])];
  return { name, picture: pictureOf(chip.picture), quality, count, tip: () => headed(chip.picture, make("div", "", nameOf(name, quality), words(`Thu thập ${chip.count} sẽ đổi được ${rune[0]}`))) };
}
export function treasureItem(data: DecoData, id: number, count = 1): Item | undefined {
  const row = data.treasures[id];
  if (!row) return undefined;
  const [name, kind, level, starred, , prop, amount, picture] = row;
  const quality = qualityOf(level);
  const inStars = (): HTMLElement => { const line = words("Cấp sao Mật Bảo ", YELLOW); line.append(stars(starred)); return line; };
  return { name, picture: pictureOf(picture), quality, count, tip: () => headed(picture, nameOf(name, quality), words(`Loại Mật Bảo:   ${KINDS[kind - 1]}`, YELLOW), words(`Cấp Mật Bảo:   Cấp ${level}`, YELLOW), inStars(), words(`Thuộc tính Mật Bảo:   ${amountWords(prop, amount)}`, YELLOW)) };
}
