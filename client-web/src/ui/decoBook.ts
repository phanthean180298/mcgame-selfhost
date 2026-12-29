/** "Thu Thập": the book of the secret treasures, with how far every kind is and what the collected ones give (MysTreShow, MysTreDisplay). */
import { dict } from "../game/battle.ts";
import { amountWords } from "../game/deco.ts";
import type { Value } from "../net/channel.ts";
import { chapterRows } from "./chapters.ts";
import { DULL, GAIN, heading, mixed, YELLOW, type Host, type Page, well } from "./decoParts.ts";
import { KINDS, stars, treasureItem } from "./decoThings.ts";
import { deedBar } from "./deedCard.ts";
import { make } from "./dom.ts";
import { line, rule, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { at, pager } from "./original.ts";

const WORDS = ["Binh khí sử dụng trong truyền thuyết", "Giáp sử dụng trong truyền thuyết", "Trang sức sử dụng trong truyền thuyết", "Tịch thư thần bí cổ đại lưu truyền", "Các di tích Thánh Điện sót lại", "Bảo vật thần bí trong Mê Huyễn Động", "Bảo vật thần bí trong Đại Mạc", "Bảo vật thần bí trong Lục Tiên Cảnh", "Bảo vật thần bí trong Liệt Diễm Thâm Uyên", "Bảo vật thần bí trong Lang Huyệt", "Bảo vật thần bí trong Quỷ Hút Máu"] as const;
/** The place of the page inside of the well, and the tops of the bars of the eleven kinds in its two columns. */
const [LEFT, TOP] = [168, 4];
const BAR_TOPS = [59, 77, 98, 120, 139, 159, 59, 79, 98, 120, 139] as const;
const SECOND_COLUMN = 6;
const TOTALS = [
  ["hp", "HP"], ["attack", "Công vật lý"], ["mAttack", "Công ma pháp"], ["speed", "Tốc độ"], ["hit", "Chính xác"], ["dodge", "Né tránh"], ["resiDizzy2", "Kháng debuff"], ["debuffSuccRate", "Debuff chính xác"], ["critical", "Bạo kích"], ["resiCritical", "Kháng bạo"],
  ["enhPhyHurtPer", "Tăng sát thương vl"], ["enhMagicHurtPer", "Tăng sát thương mp"], ["praDef", "Miễn giảm sát thương vl"], ["praMagDef", "Miễn giảm sát thương mp"],
] as const;
const TOTAL_LEFT = [30, 132, 235] as const;
const TOTAL_ROWS = 5;
const [CARDS, CARD_ROWS, CARD_LEFT] = [6, 3, [10, 195]] as const;
const GREEN = "#00ff00";

const here = (left: number, top: number, width: number, height: number): Spot => [LEFT + left, TOP + top, width, height];

export class BookPage implements Page {
  /** 0 shows how far all kinds are. */
  private kind = 0;
  private page = 0;
  private given = new Map<number, ReadonlyMap<number, number>>();
  private totals: Value = null;

  forget(): void { [this.given, this.totals] = [new Map(), null]; }
  draw(host: Host): readonly HTMLElement[] {
    const rows = chapterRows(145, ["Tiến độ", ...KINDS].map((name, index) => ({ name, isOn: index === this.kind, press: () => { [this.kind, this.page] = [index, 0]; host.redraw(); } })), 14);
    return [well([3, 3, 160, 315]), ...heading("Điều mục", [3, 11, 160], { edge: 7 }), at(make("div", "chapters scroll", ...rows), 6, 40, 154, 270), well(here(0, 0, 380, 315)), ...(this.kind === 0 ? this.progress(host) : this.collected(host, this.kind))];
  }
  private bar({ data, calls }: Host, kind: number, spot: Spot): HTMLElement {
    const all = Object.values(data.treasures).filter((row) => kind === 0 || row[1] === kind).length;
    const have = kind === 0 ? [...calls.book.values()].reduce((sum, ids) => sum + ids.size, 0) : calls.book.get(kind)?.size ?? 0;
    return deedBar(have, all, spot);
  }
  private progress(host: Host): readonly HTMLElement[] {
    if (this.totals === null) {
      this.totals = {};
      host.calls.totals().then((value) => { this.totals = value; host.redraw(); }).catch((error: unknown) => console.warn("The sums of the treasures could not be read.", error));
    }
    const sums = dict(this.totals);
    return [
      line("Tiến độ", here(9, 7, 120, 20), { color: YELLOW, size: 14 }), rule(LEFT + 10, TOP + 33, 350), line("Tiến độ", here(9, 37, 55, 18), { color: YELLOW }), this.bar(host, 0, here(63, 40, 305, 13)),
      ...KINDS.flatMap((name, index) => {
        const left = index < SECOND_COLUMN ? 10 : 194;
        return [line(name, here(left, BAR_TOPS[index]!, 84, 18), { color: YELLOW }), this.bar(host, index + 1, here(left + 85, BAR_TOPS[index]! + 2, 90, 13))];
      }),
      well(here(11, 186, 360, 120)), line("Thuộc tính sau thu thập", here(18, 190, 200, 18), { color: YELLOW }),
      ...TOTALS.filter(([key]) => Number(sums[key] ?? 0) !== 0).map(([key, name], index) => mixed(`${name}{${GAIN}|+${Number(sums[key])}}`, here(11 + TOTAL_LEFT[Math.floor(index / TOTAL_ROWS)]!, 211 + (index % TOTAL_ROWS) * 18, 110, 18))),
    ];
  }
  private collected(host: Host, kind: number): readonly HTMLElement[] {
    const { data, calls } = host;
    const all = Object.entries(data.treasures).filter(([, row]) => row[1] === kind).map(([id]) => Number(id));
    const has = calls.book.get(kind) ?? new Set<number>();
    const pages = Math.max(1, Math.ceil(all.length / CARDS));
    const turner = pager((by) => { this.page = Math.min(pages - 1, Math.max(0, this.page + by)); host.redraw(); });
    turner.show(this.page, pages);
    if (!this.given.has(kind)) {
      this.given = new Map([...this.given, [kind, new Map<number, number>()]]);
      calls.given(kind).then((sums) => { this.given = new Map([...this.given, [kind, sums]]); host.redraw(); }).catch((error: unknown) => console.warn("The numbers of a kind could not be read.", error));
    }
    const sums = [...this.given.get(kind)!].map(([prop, amount]) => { const [name, number] = amountWords(prop, amount).split("+"); return `${name}{${GAIN}|+${number}}`; });
    return [
      line(KINDS[kind - 1]!, here(9, 7, 104, 20), { color: YELLOW, size: 14 }), line(WORDS[kind - 1]!, here(116, 9, 250, 18)), rule(LEFT + 10, TOP + 33, 350), line("Tiến độ", here(9, 37, 55, 18), { color: YELLOW }), this.bar(host, kind, here(63, 40, 305, 13)),
      line("Thuộc tính kích hoạt", here(10, 64, 200, 18), { color: YELLOW }), sums.length === 0 ? line("Chưa kích hoạt thuộc tính", here(10, 84, 200, 18), { color: GAIN }) : mixed(sums.join("   "), here(10, 84, 360, 18)),
      ...heading("Danh Sách", [LEFT + 6, TOP + 104, 365], { size: 12, wide: 160 }).slice(0, 2), ...all.slice(this.page * CARDS, (this.page + 1) * CARDS).map((id, index) => this.card(host, id, has.has(id), index)), at(turner.view, LEFT + 114, TOP + 285, 149, 20),
    ];
  }
  /** The cards fill the left column first. */
  private card({ data }: Host, id: number, isThere: boolean, index: number): HTMLElement {
    const [name, , , starred] = data.treasures[id]!;
    const card = make("div", isThere ? "field deco-card still" : "field deco-card still gray", at(slot(treasureItem(data, id), () => undefined), 5, 7, 34, 34), line(name, [46, 4, 110, 18], { color: YELLOW }), at(stars(starred), 41, 27, 54, 16), line(isThere ? "Đã K.Hoạt" : "Chưa K.Hoạt", [94, 26, 63, 18], { align: "right", color: isThere ? GREEN : DULL }));
    return at(card, LEFT + 6 + CARD_LEFT[Math.floor(index / CARD_ROWS)]!, TOP + 129 + (index % CARD_ROWS) * 52, 172, 48);
  }
}
