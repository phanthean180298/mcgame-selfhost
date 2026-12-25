/** "Mật Bảo": the book of secret treasures, making them, breaking them up, and the pieces of runes. */
import { dict } from "../game/battle.ts";
import { amountWords, materialsFor, SKILL_POINTS, tryPrice, type Pile, type Recipe } from "../game/deco.ts";
import { numberOf } from "../game/hero.ts";
import type { Value } from "../net/channel.ts";
import { askBox } from "./ask.ts";
import { chipItem, choices, GAIN, GOLDEN, KINDS, Places, treasureItem, type Host, type Page, well } from "./decoParts.ts";
import { make } from "./dom.ts";
import { box, line, lines, press, tabsAt } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { see, type Seen } from "./itemView.ts";
import { at, pager } from "./original.ts";

const Part = { collect: 0, make: 1, breakUp: 2, exchange: 3 } as const;
const PARTS = ["Thu Thập", "Chế Tạo", "Phân Giải", "H.Đổi P.Văn"] as const;
const FULL_NAMES = ["Thái Cổ Thần Binh", "Thái Cổ Chiến Trang", "Thái Cổ Phụ Kiện", "Cổ Tịch Vô Ưu", "Di Vật Thần Điện", "Mật Bảo Hang Động", "Mật Bảo Đại Mạc", "Mật Bảo Tiên Cảnh", "Mật Bảo Liệt Diễm", "Mật Bảo Lang Huyệt", "Mật Bảo Lâu Đài"] as const;
const WORDS = ["Binh khí sử dụng trong truyền thuyết", "Giáp sử dụng trong truyền thuyết", "Trang sức sử dụng trong truyền thuyết", "Tịch thư thần bí cổ đại lưu truyền", "Các di tích Thánh Điện sót lại", "Bảo vật thần bí trong Mê Huyễn Động", "Bảo vật thần bí trong Đại Mạc", "Bảo vật thần bí trong Lục Tiên Cảnh", "Bảo vật thần bí trong Liệt Diễm Thâm Uyên", "Bảo vật thần bí trong Lang Huyệt", "Bảo vật thần bí trong Quỷ Hút Máu"] as const;
const LEVELS = [1, 2, 3, 4, 5, 6] as const;
const [ON_A_PAGE, TREASURE_STEP, NEEDS] = [6, 49, 6];
const QUALITY_NAMES = ["Phù văn trắng", "Phù văn lục", "Phù văn lam", "Phù văn tím", "Phù văn cam"] as const;
const TOTALS = [["hp", "HP"], ["attack", "Công VL"], ["mAttack", "Công MP"], ["speed", "Tốc độ"]] as const;
const TITLE = "Hồn Khí Vương Tộc";

export class TreasurePage implements Page {
  part: number = Part.collect;
  /** 0 shows how far all kinds are. */
  private kind = 0;
  private page = 0;
  private level = 1;
  private recipe = 0;
  private onlyLearned = false;
  private isFilled = true;
  private made: number | undefined;
  private chosen: ReadonlySet<number> = new Set();
  private given = new Map<number, ReadonlyMap<number, number>>();
  private totals: Value = null;
  private readonly unfolded = new Map<string, boolean>();
  private readonly seen = new Map<string, Promise<Seen>>();
  private readonly bag = new Places(6, 5, 40, 38);
  private readonly chips = new Places(5, 5, 40, 38);

  /** What was collected may have changed: it is asked for again. */
  forget(): void { [this.given, this.totals] = [new Map(), null]; }
  draw(host: Host): readonly HTMLElement[] {
    const parts = choices("Mật Bảo", PARTS, this.part, (index) => { [this.part, this.chosen, this.made] = [index, new Set(), undefined]; host.redraw(); });
    const inside = this.part === Part.collect ? this.collecting(host) : this.part === Part.make ? this.making(host) : this.part === Part.breakUp ? this.breaking(host) : this.exchanging(host);
    return [tabsAt(parts, 24, 65, [60, 60, 60, 66]), ...inside];
  }

  private collecting(host: Host): readonly HTMLElement[] {
    const entries = ["Tiến độ", ...KINDS].map((name, index) => {
      const leaf = Object.assign(make("button", "leaf", name), { type: "button" });
      if (index === this.kind) leaf.ariaCurrent = "true";
      leaf.addEventListener("click", () => { [this.kind, this.page] = [index, 0]; host.redraw(); });
      return leaf;
    });
    return [well([28, 91, 160, 315]), line("Điều mục", [28, 98, 160, 20], { align: "center", color: GOLDEN }), at(make("div", "scroll deco-list", ...entries), 31, 124, 153, 276), well([193, 91, 380, 315]), ...(this.kind === 0 ? this.progress(host) : this.collected(host, this.kind))];
  }
  private counts({ data, calls }: Host, kind: number): readonly [have: number, all: number] { return [calls.book.get(kind)?.size ?? 0, Object.values(data.treasures).filter((row) => row[1] === kind).length]; }
  private bar(have: number, all: number, left: number, top: number, width: number): HTMLElement {
    const bar = at(make("div", "deco-bar", make("i"), line(`${have}/${all}`, [0, -3, width, 18], { align: "center", size: 11 })), left, top, width, 13);
    bar.style.setProperty("--share", `${all > 0 ? (100 * have) / all : 0}%`);
    return bar;
  }
  private progress(host: Host): readonly HTMLElement[] {
    if (this.totals === null) {
      this.totals = {};
      host.calls.totals().then((value) => { this.totals = value; host.redraw(); }).catch((error: unknown) => console.warn("The sums of the treasures could not be read.", error));
    }
    const sums = dict(this.totals);
    return [
      line("Tiến độ", [193, 95, 380, 18], { align: "center", color: GOLDEN }), ...KINDS.flatMap((name, index) => [line(name, [203, 114 + index * 19, 100, 18]), this.bar(...this.counts(host, index + 1), 306, 117 + index * 19, 255)]),
      line("Thuộc tính sau thu thập", [193, 330, 380, 18], { align: "center", color: GOLDEN }), ...TOTALS.map(([key, name], index) => line(`${name}+${Number(sums[key] ?? 0)}`, [213 + (index % 2) * 180, 352 + Math.floor(index / 2) * 20, 170, 18], { color: GAIN })),
    ];
  }
  private collected(host: Host, kind: number): readonly HTMLElement[] {
    const { data, calls } = host;
    const all = Object.entries(data.treasures).filter(([, row]) => row[1] === kind);
    const has = calls.book.get(kind) ?? new Set<number>();
    const pages = Math.ceil(all.length / ON_A_PAGE);
    const turner = pager((by) => { this.page = Math.min(pages - 1, Math.max(0, this.page + by)); host.redraw(); });
    turner.show(this.page, pages);
    if (!this.given.has(kind)) {
      this.given.set(kind, new Map());
      calls.given(kind).then((sums) => { this.given.set(kind, sums); host.redraw(); }).catch((error: unknown) => console.warn("The numbers of a kind could not be read.", error));
    }
    const sums = [...this.given.get(kind)!].map(([prop, amount]) => amountWords(prop, amount));
    const cards = all.slice(this.page * ON_A_PAGE, (this.page + 1) * ON_A_PAGE).map(([id, row], index) => at(make("div", has.has(Number(id)) ? "deco-card" : "deco-card gray", at(slot(treasureItem(data, Number(id))), 5, 7, 34, 34), line(row[0], [43, 2, 134, 17]),
      line("★".repeat(row[3]), [43, 16, 134, 16], { color: "#ffd76a", size: 11 }), line(has.has(Number(id)) ? "Đã K.Hoạt" : "Chưa K.Hoạt", [43, 30, 134, 17], { size: 11 })), 201 + (index % 2) * 185, 218 + Math.floor(index / 2) * TREASURE_STEP, 180, 47));
    return [
      line(FULL_NAMES[kind - 1]!, [202, 95, 180, 18], { color: GOLDEN }), line(WORDS[kind - 1]!, [202, 113, 360, 18], { size: 11 }), line("Tiến độ", [203, 132, 55, 18]), this.bar(...this.counts(host, kind), 258, 135, 305),
      line("Thuộc tính kích hoạt", [203, 153, 200, 18], { color: GOLDEN }), at(make("div", "scroll", lines(sums.join("   ") || "Chưa kích hoạt thuộc tính", [0, 0, 355, 16 * Math.max(2, Math.ceil(sums.length / 2))], GAIN)), 203, 171, 362, 42), ...cards, at(turner.view, 307, 371, 149, 20),
    ];
  }

  private material(template: number, color: number, count: number): HTMLElement {
    const key = `${template}-${color}-${count}`;
    if (!this.seen.has(key)) this.seen.set(key, see({ ...sampleOf({ equipment: false, template, count, bound: false }), color }));
    const place = make("span", "", slot(undefined));
    this.seen.get(key)!.then(({ item }) => place.replaceChildren(slot(item))).catch((error: unknown) => { this.seen.delete(key); console.warn("A material could not be shown.", error); });
    return place;
  }
  private making(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const { making } = calls;
    const recipes = data.recipes.filter(({ id, level }) => level === this.level && (!this.onlyLearned || making.learned.has(id)));
    const recipe = recipes.find(({ id }) => id === this.recipe) ?? recipes[0];
    const has = recipe ? materialsFor(recipe, host.session.things) : [];
    const needed = SKILL_POINTS[making.level - 1];
    const leaf = (words: string, isCurrent: boolean, press: () => void): HTMLElement => {
      const element = Object.assign(make("button", "leaf", words), { type: "button" });
      if (isCurrent) element.ariaCurrent = "true";
      element.addEventListener("click", press);
      return element;
    };
    const levels = LEVELS.map((level) => leaf(`Chế Tạo Mật Bảo Cấp ${level}`, level === this.level, () => { [this.level, this.recipe, this.made] = [level, 0, undefined]; host.redraw(); }));
    const names = recipes.map(({ id, kind, level }) => leaf(`${making.learned.has(id) ? "" : "(chưa học) "}${FULL_NAMES[kind - 1]} Cấp ${level}`, id === recipe?.id, () => { [this.recipe, this.made, this.isFilled] = [id, undefined, true]; host.redraw(); }));
    const across = (index: number): number => 329 + index * 38;
    return [
      well([25, 91, 132, 315]), line("Kỹ năng chế tạo", [25, 98, 132, 20], { align: "center", color: GOLDEN }), at(make("div", "deco-list tight", ...levels), 29, 124, 124, 160),
      line(needed === undefined ? "Độ thuần thục: MAX" : `Độ thuần thục: ${making.points}/${needed}`, [27, 380, 128, 18], { align: "center", size: 11 }),
      well([162, 91, 150, 315]), line("Danh sách chế tạo", [162, 98, 150, 20], { align: "center", color: GOLDEN }), at(make("div", "scroll deco-list", ...names), 166, 124, 142, 250), box("Chỉ hiển thị đã học", [170, 379, 138, 20], this.onlyLearned, () => { this.onlyLearned = !this.onlyLearned; host.redraw(); }, 11),
      well([317, 91, 258, 315]), line("Nguyên liệu cần", [317, 110, 258, 18], { align: "center", color: GOLDEN }), ...Array.from({ length: NEEDS }, (_, index) => { const need = recipe?.needs[index]; return at(need ? this.material(need[0], need[2], need[1]) : slot(undefined), across(index), 135, 34, 34); }),
      line("Đặt nguyên liệu", [317, 185, 258, 18], { align: "center", color: GOLDEN }), ...Array.from({ length: NEEDS }, (_, index) => {
        const need = recipe?.needs[index];
        const isThere = need !== undefined && has[index] !== undefined && this.isFilled;
        return at(isThere ? this.material(need[0], need[2], need[1]) : need ? hint(slot(undefined), "Nguyên liệu không đủ") : slot(undefined), across(index), 210, 34, 34);
      }),
      Object.assign(press("Tự động đặt nguyên liệu", [403, 252, 143, 23], "main", () => { this.isFilled = true; if (has.includes(undefined)) host.tell("Nguyên liệu không đủ"); host.redraw(); }), { disabled: host.isBusy }),
      line(recipe ? `${FULL_NAMES[recipe.kind - 1]} Cấp ${recipe.level}` : "Chọn Mật Bảo cần chế tạo", [365, 296, 205, 18], { color: "#00ff00" }), line("(Cấp sao ngẫu nhiên)", [365, 312, 205, 18], { size: 11 }), at(slot(this.made === undefined ? undefined : treasureItem(data, this.made)), 326, 297, 34, 34),
      line(`Số lần chế tạo còn: ${calls.tries}`, [326, 344, 158, 18]), Object.assign(press("+", [488, 343, 20, 20], "plain", () => this.buyTry(host)), { ariaLabel: "Mua thêm lần chế tạo", disabled: host.isBusy }),
      Object.assign(press("Chế tạo", [357, 374, 102, 23], "main", () => this.make(host, recipe)), { disabled: host.isBusy }), press("Phân giải", [470, 374, 76, 23], "main", () => { this.part = Part.breakUp; host.redraw(); }),
    ];
  }
  private make(host: Host, recipe: Recipe | undefined): void {
    if (!recipe) return host.tell("Chọn Mật Bảo cần chế tạo");
    if (!host.calls.making.learned.has(recipe.id)) return host.tell("Bạn chưa học công thức này.");
    const things = materialsFor(recipe, host.session.things).filter((one) => one !== undefined);
    if (things.length < recipe.needs.length) return host.tell("Không đủ nguyên liệu");
    host.act(async () => { this.made = await host.calls.make(recipe, things); this.forget(); });
  }
  private buyTry(host: Host): void {
    const cost = tryPrice(host.calls.bought);
    if (cost === undefined) return host.tell("Đã hết số lần mua");
    askBox(host.ui, TITLE, `Xác nhận mất ${cost} vàng để mua 1 lần chế tạo`, "Đồng ý", () => host.act(() => host.calls.buyTry()));
  }

  private breaking(host: Host): readonly HTMLElement[] {
    const { data, calls, session } = host;
    const piles = calls.treasures;
    const chosen = piles.filter(({ at: spot }) => this.chosen.has(spot));
    const silver = chosen.reduce((sum, { id, count }) => sum + (data.treasures[id]?.[4] ?? 0) * count, 0);
    const pick = ({ at: spot }: Pile): void => { this.chosen = new Set(this.chosen.has(spot) ? [...this.chosen].filter((one) => one !== spot) : [...this.chosen, spot]); host.redraw(); };
    const start = (): void => {
      if (chosen.length === 0) return host.tell("Hãy chọn Mật Bảo cần phân giải.");
      host.act(async () => { await calls.breakUp(chosen); this.chosen = new Set(); await calls.loadRunes(); });
    };
    return [
      well([28, 91, 285, 315]), line("Túi Mật Bảo", [28, 98, 285, 18], { align: "center", color: GOLDEN }), line("Chọn Mật Bảo phân giải (Được chọn nhiều)", [28, 122, 285, 18], { align: "center", size: 11 }),
      ...this.bag.draw(host, 57, 146, [96, 350, 149, 20], piles, ({ id, count }) => treasureItem(data, id, count), pick, this.chosen),
      press("Chọn tất cả", [135, 374, 76, 23], "main", () => { this.chosen = new Set(this.chosen.size === piles.length ? [] : piles.map(({ at: spot }) => spot)); host.redraw(); }),
      well([318, 91, 257, 315]), line("Phân giải Mật Bảo", [318, 98, 257, 18], { align: "center", color: GOLDEN }), line(chosen.length === 0 ? "Chọn Mật Bảo phân giải sẽ hiển thị" : "Sau phân giải nhận: ", [328, 150, 237, 18], { align: "center" }),
      ...(chosen.length === 0 ? [] : [line(`Bí ngân: ${silver}`, [328, 180, 237, 18], { align: "center", color: GAIN }), line("Có cơ hội nhận M.Vỡ Phù văn", [328, 202, 237, 18], { align: "center" }), line("Có cơ hội nhận Phù văn", [328, 222, 237, 18], { align: "center" })]),
      Object.assign(press("Phân giải", [408, 259, 76, 23], "main", start), { disabled: host.isBusy }), line(`Bí Ngân đang có: ${numberOf(session.self, "decoSilver")}`, [328, 300, 237, 18], { align: "center" }),
      press("C.Tạo M.Bảo", [326, 350, 76, 23], "main", () => { this.part = Part.make; host.redraw(); }), press("C.Hóa H.Khí", [408, 350, 76, 23], "main", () => host.go(1)), press("T.Cấp P.Văn", [490, 350, 76, 23], "main", () => host.go(2, 0)),
    ];
  }

  private exchanging(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    const have = new Map<number, number>();
    for (const { id, count } of calls.chips) have.set(id, (have.get(id) ?? 0) + count);
    const all = Object.entries(data.chips).flatMap(([id, chip]) => { const rune = data.runes[chip.rune]; return rune ? [{ id: Number(id), chip, rune }] : []; });
    const branch = (key: string, name: string, inside: readonly HTMLElement[]): HTMLElement => {
      const group = make("details", "", make("summary", "", name), ...inside);
      group.open = this.unfolded.get(key) ?? false;
      group.addEventListener("toggle", () => this.unfolded.set(key, group.open));
      return group;
    };
    const tree = ["Nhân vật", "Pet"].map((name, kind) => branch(`${kind}`, name, QUALITY_NAMES.flatMap((quality, index) => {
      const own = all.filter(({ rune }) => rune[1] === kind + 1 && rune[2] === index + 1);
      return own.length === 0 ? [] : [branch(`${kind}-${index}`, quality, own.map(({ id, chip, rune }) => make("p", (have.get(id) ?? 0) >= chip.count ? "ready" : "", `${rune[0]} (${have.get(id) ?? 0}/${chip.count})`)))];
    })));
    const start = (): void => {
      if (!all.some(({ id, chip }) => (have.get(id) ?? 0) >= chip.count)) return host.tell("Nguyên liệu không đủ");
      host.act(async () => { await calls.exchange(); await calls.loadRunes(); });
    };
    return [
      well([28, 91, 320, 315]), at(make("div", "scroll clothes-tree deco-tree", ...tree), 38, 100, 300, 298), well([353, 91, 222, 315]), line("Mảnh Vỡ Phù Văn", [353, 98, 222, 18], { align: "center", color: GOLDEN }),
      lines("Mảnh vỡ có thể đổi 1 Phù văn cấp 1 tương ứng", [363, 114, 202, 34]), ...this.chips.draw(host, 370, 150, [389, 380, 149, 20], calls.chips, ({ id, count }) => chipItem(data, id, count)), Object.assign(press("Đổi tất cả", [430, 354, 70, 23], "main", start), { disabled: host.isBusy }),
    ];
  }
}
