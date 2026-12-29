/** What the pages of "Hồn Khí Vương Tộc" share: the window as they see it, and runes, pieces and treasures as things in places. */
import { amountWords, type DecoData, type Pile } from "../game/deco.ts";
import type { Decorating } from "../game/decoCalls.ts";
import type { Session } from "../game/session.ts";
import { make } from "./dom.ts";
import { press, type Spot } from "./exact.ts";
import { slot, type Item } from "./frame.ts";
import { QUALITIES } from "./itemView.ts";
import { at, pager } from "./original.ts";
import { tabRow } from "./tables.ts";

export const GOLDEN = "#ffdf71";
export const GAIN = "#00ffff";
export const DULL = "#999999";
export interface Host {
  readonly session: Session; readonly ui: HTMLElement; readonly calls: Decorating; readonly data: DecoData; readonly isBusy: boolean;
  tell(words: string): void;
  /** One thing at a time: every press waits for the answer of the one before. */
  act(done: () => Promise<unknown>): void;
  redraw(): void;
  /** Opens another page, and there one of its parts. */
  go(page: number, part?: number): void;
}
export interface Page { draw(host: Host): readonly HTMLElement[] }

export const pictureOf = (path: string): string => `/art/icons/${path}`;
export const drawn = (path: string, [left, top, width, height]: Spot): HTMLElement => at(Object.assign(make("img", "deco-art"), { src: pictureOf(path), alt: "" }), left, top, width, height);
export const well = ([left, top, width, height]: Spot): HTMLElement => at(make("div", "well"), left, top, width, height);
export const go = (host: Host, words: string, spot: Spot, done: () => Promise<unknown>): HTMLButtonElement => Object.assign(press(words, spot, "plain", () => host.act(done)), { disabled: host.isBusy });

const about = (name: string, ...words: readonly string[]): (() => HTMLElement) => () => make("div", "", make("b", "", name), ...words.map((one) => make("p", "", one)));
export const runeName = ({ runes }: DecoData, id: number): string => { const row = runes[id]; return row ? `${row[0]} Lv ${row[3]}` : ""; };
export function runeItem(data: DecoData, id: number, count = 1): Item | undefined {
  const row = data.runes[id];
  if (!row) return undefined;
  const [name, kind, quality, level, prop, amount, worth, cost, next, picture] = row;
  const after = data.runes[next];
  return {
    name, picture: pictureOf(picture), quality: QUALITIES[quality - 1] ?? "common", count,
    tip: about(`${name} Lv ${level}`, `Loại phù văn: ${kind === 1 ? "Nhân vật" : "Pet"}`, `Hiệu quả trước: ${amountWords(prop, amount)}`, ...(after ? [`Hiệu quả sau: ${amountWords(after[4], after[5])}`, `Exp thăng cấp: ${cost}`] : ["Đã MAX"]), `Exp phân giải: ${worth}`),
  };
}
export function chipItem(data: DecoData, id: number, count: number): Item | undefined {
  const chip = data.chips[id];
  const rune = chip && data.runes[chip.rune];
  return rune && { name: `Mảnh Vỡ ${rune[0]}`, picture: pictureOf(chip.picture), quality: QUALITIES[rune[2] - 1] ?? "common", count, tip: about(`Mảnh Vỡ ${rune[0]}`, `Thu thập ${chip.count} sẽ đổi được ${rune[0]}`) };
}
export function treasureItem(data: DecoData, id: number, count = 1): Item | undefined {
  const row = data.treasures[id];
  if (!row) return undefined;
  const [name, kind, level, star, silver, prop, amount, picture] = row;
  return { name, picture: pictureOf(picture), quality: QUALITIES[level - 1] ?? "common", count, tip: about(`${name} ${"★".repeat(star)}`, `Loại Mật Bảo: ${KINDS[kind - 1]}`, `Cấp Mật Bảo: Cấp ${level}`, `Thuộc tính Mật Bảo: ${amountWords(prop, amount)}`, `Phân giải nhận: ${silver} Bí ngân`) };
}
export const KINDS = ["Th.Cổ Th.Binh", "Th.Cổ Ch.Trang", "Th.Cổ Ph.Sức", "C.Tịch V.Ưu", "D.Vật Th.Điện", "M.Bảo H.Động", "M.Bảo Đ.Mạc", "M.Bảo D.Cảnh", "M.Bảo L.Diễm", "M.Bảo L.Huyệt", "M.Bảo L.Viên"] as const;

/** Tabs that keep their choice when the page is drawn again. */
export function choices(name: string, names: readonly string[], chosen: number, choose: (index: number) => void): HTMLElement {
  const row = tabRow(name, names.map((words) => ({ name: words })), choose);
  row.querySelectorAll("button").forEach((tab, index) => { tab.ariaSelected = String(index === chosen); });
  return row;
}
/** Places in rows with pages below. A pressed place answers with its pile. */
export class Places {
  private page = 0;
  constructor(private readonly columns: number, private readonly rows: number, private readonly step: number, private readonly across = step) {}
  draw(host: Host, left: number, top: number, turner: Spot, piles: readonly Pile[], itemOf: (pile: Pile) => Item | undefined, press?: (pile: Pile) => void, chosen: ReadonlySet<number> = new Set()): readonly HTMLElement[] {
    const size = this.columns * this.rows;
    const pages = Math.max(1, Math.ceil(piles.length / size));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    const turn = pager((by) => { this.page += by; host.redraw(); });
    turn.show(this.page, pages);
    return [...Array.from({ length: size }, (_, index) => {
      const pile = piles[this.page * size + index];
      const place = slot(pile && itemOf(pile), pile && press ? () => press(pile) : undefined);
      if (pile && press) place.ariaPressed = String(chosen.has(pile.at));
      return at(place, left + (index % this.columns) * this.across, top + Math.floor(index / this.columns) * this.step, 34, 34);
    }), at(turn.view, ...turner)];
  }
}
