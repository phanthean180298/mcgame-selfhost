/** "Ấn Chương" in the places of the original (tools/original/look.mjs MedalPanel): medals of the pet, medals of the character, breaking up and raising, with the bag beside all four. The original drags medals. Here a press does the same, and dragging works too. */
import "./medalPanel.css";
import { dict, type Dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import * as rules from "../game/medals.ts";
import type { MedalData, MedalRow, Medals } from "../game/medals.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { askBox, attempt, countInput } from "./ask.ts";
import { medalData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { button, panel, slot, type Item, type Quality } from "./frame.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const TABS = [["Tổ Hợp (Pet)", 90], ["Tổ Hợp (Người)", 90], ["Phân Giải", 90], ["Thăng cấp", 90]] as const;
const [PET_TAB, HERO_TAB, BREAK_TAB] = [0, 1, 2];
/** Where the five worn medals, their levels and the engraving stand. */
const PLACES = [[92.5, 84, 98.5, 138], [155, 160, 160, 213], [136, 239, 142, 293], [51, 239, 58, 293], [30, 160, 35, 213]] as const;
const NAMES = ["Cuồng Chiến Sĩ", "Thánh Kỵ Sĩ", "Ma Đạo Sĩ", "Đại Tế Tự", "Nhẫn Giả"];
const [ON_PAGE, COLUMNS] = [28, 4];
const [YELLOW, HEAD] = ["#fffa7a", "#e6a84d"];
const QUALITIES: readonly Quality[] = ["common", "green", "blue", "purple", "orange"];
const FAILED = "Chưa làm được. Hãy thử lại.";
const qualityOf = (row: MedalRow): Quality => QUALITIES[row[4]] ?? "common";

export class MedalPanel {
  private box: HTMLElement | undefined;
  private data: MedalData | undefined;
  private all: Medals = { exp: 0, places: new Map(), pet: 0, hero: 0 };
  private tab = PET_TAB;
  private page = 0;
  /** The place of the medal that lies in the work. */
  private chosen = 0;
  private isBusy = false;
  private readonly side = make("div", "medal-side");
  private readonly bag = make("div", "medal-bag");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    for (const call of ["onMoveMedal", "onUpMedal", "onBreakMedal"]) session.listen(call, (news) => {
      if (call !== "onMoveMedal") this.chosen = 0;
      this.learn(rules.withNews(this.all, dict(news)));
    });
    session.listen("updateMedalInBag", (news) => this.learn(rules.withWon(this.all, dict(news))));
    this.side.addEventListener("dragover", (event) => event.preventDefault());
    this.side.addEventListener("drop", (event) => { event.preventDefault(); const from = Number(event.dataTransfer?.getData("text/plain")); if (rules.isInBag(from)) this.use(from); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), "Chưa mở được bảng ấn chương.");
  }
  private async open(): Promise<void> {
    const [data, answer] = await Promise.all([medalData(), this.session.ask("getMedalInfo")]);
    if (this.box) return;
    [this.data, this.all, this.tab, this.page, this.chosen] = [data, rules.medalsOf(answer), PET_TAB, 0, 0];
    const tabs = tabRow("Ấn chương", TABS.map(([name]) => ({ name })), (index) => { this.tab = index; this.chosen = 0; this.draw(); });
    this.box = originalWindow("Ấn Chương", { width: 545, height: 405 }, () => this.close(), tabsAt(tabs, 10, 40, TABS.map(([, width]) => width)),
      at(make("div", "well"), 10, 60, 360, 330), this.side, at(make("div", "well"), 375, 60, 160, 330), at(this.bag, 380, 63), at(this.pages.view, 380, 336), press("Tự chỉnh", [423, 365, 70, 23], "main", () => this.arrange()));
    this.box.classList.add("medals");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private learn(all: Medals): void { this.all = all; this.draw(); }

  /** The news comes on its own. A refusal comes without an answer, and the server tells the reason itself. */
  private run(call: string, args: readonly Value[], done: (answer: Dict) => void = () => undefined): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.ask(call, ...args).then(done), FAILED).finally(() => { this.isBusy = false; });
  }
  private arrange(): void { this.run("arrangeMedalBag", [], (answer) => { this.chosen = 0; this.learn(rules.arranged(this.all, answer)); }); }
  private readonly rowAt = (place: number): MedalRow | undefined => this.data?.rows[this.all.places.get(place)?.kind ?? 0];
  /** What a press on a medal of the bag does depends on the open page. */
  private use(place: number): void {
    const row = this.rowAt(place);
    if (!row) return;
    if (this.tab >= BREAK_TAB) { this.chosen = place; return this.draw(); }
    const first = this.tab === HERO_TAB ? rules.HERO : rules.PET;
    if (row[5] <= first || row[5] > first + rules.WORN) return this.tell("Vị trí không đúng");
    if (numberOf(this.session.self, "level") < row[6]) return this.tell("Cấp độ không đủ");
    this.run("moveMedal", [place, row[5]]);
  }
  private takeOff(place: number, to = rules.freePlace(this.all)): void { if (to > 0) this.run("moveMedal", [place, to]); }
  private raise(): void {
    const next = rules.nextOf(this.data!, this.all.places.get(this.chosen)?.kind ?? 0);
    const row = this.rowAt(this.chosen);
    if (!row) return;
    if (!next) return this.tell("Đã đạt cấp cao nhất");
    if (next[6] > numberOf(this.session.self, "level")) return this.tell("Cấp độ nhân vật không đủ");
    if (row[8] > this.all.exp) return this.tell("Không đủ kinh nghiệm thăng cấp");
    this.run("upMedal", [this.chosen]);
  }
  private breakUp(count: number, way: 1 | 2): void {
    const [row, medal, place] = [this.rowAt(this.chosen), this.all.places.get(this.chosen), this.chosen];
    if (!row || !medal || count <= 0 || count > medal.count) return;
    if (row[4] >= rules.RARE) return this.tell("Ấn Chương quý hiếm, không thể phân giải!");
    const go = (): void => this.run("breakMedal", [place, count, way]);
    if (row[4] < rules.ASKS_FROM) return go();
    askBox(this.ui, row[0], "Xác nhận xóa Ấn Chương phẩm chất này?", "Phân giải", go);
  }

  private tip(row: MedalRow): HTMLElement {
    const data = this.data!;
    const [name, , level, words, , place, heroLevel, , price] = row;
    const hero = numberOf(this.session.self, "level");
    const fact = (text: string, tone = ""): HTMLElement => make("p", `fact ${tone}`.trim(), text);
    const next = Object.values(data.rows).find((one) => row[9] > 0 && one[9] === row[9] && one[2] === level + 1);
    const wornName = NAMES[(place % rules.PET) - 1];
    const joins = wornName ? rules.engravingsWith(data, row) : [];
    const head = make("h3", "", `${name} LV ${level}`);
    head.dataset.quality = qualityOf(row);
    return make("section", "about-item", head, ...words.split("\n").map((one) => fact(one, "soft")), ...(wornName ? [fact(`Vị trí trang bị: ${wornName}`)] : []),
      fact(`Đối tượng dùng: ${place < rules.HERO ? "Pet" : "Nhân vật"}`), fact(`Cấp độ cần: ${heroLevel}`, heroLevel > hero ? "bad" : ""), ...(next ? [fact(`Cấp độ cần thăng cấp: ${next[6]}`, next[6] > hero ? "bad" : "")] : []),
      fact("Thuộc tính", "head"), fact(rules.givenBy(row), "good"), ...(joins.length > 0 ? [fact("Có thể kích hoạt", "head"), ...joins.map((one) => fact(one))] : []),
      ...(level >= rules.MOST_LEVEL ? [fact("Đã là Ấn Chương cấp cao nhất!", "soft")] : next ? [fact(`Cần thăng cấp: ${number.format(price)}`, "soft"), fact("Thuộc tính sau:", "head"), fact(rules.givenBy(next), "good")] : []));
  }
  private medal(kind: number, count: number, done?: () => void): HTMLButtonElement {
    const row = this.data!.rows[kind];
    const item: Item | undefined = row && { name: row[0], picture: `/art/icons/${row[1]}`, quality: qualityOf(row), count, tip: () => this.tip(row) };
    return slot(item, done);
  }
  private draw(): void {
    if (!this.box || !this.data) return;
    if (!this.all.places.has(this.chosen)) this.chosen = 0;
    const last = Math.max(0, ...[...this.all.places.keys()].filter((place) => place <= rules.SHOWN));
    const pages = Math.max(1, Math.ceil(last / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.pages.show(this.page, pages);
    this.bag.replaceChildren(...Array.from({ length: ON_PAGE }, (_, index) => {
      const place = this.page * ON_PAGE + index + 1;
      const medal = this.all.places.get(place);
      const element = this.medal(medal?.kind ?? 0, medal?.count ?? 0, medal && (() => this.use(place)));
      this.carry(element, medal ? place : 0);
      if (place === this.chosen) element.classList.add("unwanted");
      element.addEventListener("dragover", (event) => event.preventDefault());
      element.addEventListener("drop", (event) => { event.preventDefault(); const from = Number(event.dataTransfer?.getData("text/plain")); if (from > rules.PET) this.takeOff(from, medal ? undefined : place); });
      return at(element, (index % COLUMNS) * 37, Math.floor(index / COLUMNS) * 38);
    }));
    this.side.replaceChildren(...(this.tab < BREAK_TAB ? this.worn() : this.work()));
  }
  /** A shut button takes no drops in some browsers, so an empty place is only quiet. */
  private carry(element: HTMLButtonElement, place: number): void {
    element.draggable = place > 0;
    if (place === 0) { element.disabled = false; element.tabIndex = -1; }
    element.addEventListener("dragstart", (event) => event.dataTransfer?.setData("text/plain", String(place)));
  }
  private worn(): readonly HTMLElement[] {
    const isHero = this.tab === HERO_TAB;
    const [first, engraved] = isHero ? [rules.HERO, this.all.hero] : [rules.PET, this.all.pet];
    const { guides, rows } = this.data!;
    const ring = at(Object.assign(make("img"), { src: `/art/power/medal-ring${engraved ? "-lit" : ""}.png`, alt: "" }), 40, 103, 160, 160);
    const places = PLACES.flatMap(([x, y, levelX, levelY], index) => {
      const place = first + index + 1;
      const [medal, row] = [this.all.places.get(place), this.rowAt(place)];
      const element = at(this.medal(medal?.kind ?? 0, 1, medal && (() => this.takeOff(place))), x, y, 50, 50);
      this.carry(element, medal ? place : 0);
      return row ? [element, line(`LV ${row[2]}`, [levelX, levelY, 40, 20], { align: "center" })] : [element, line(NAMES[index]!, [x, y + 15, 50, 20], { size: 10, align: "center" })];
    });
    const given = PLACES.flatMap((_, index) => { const row = this.rowAt(first + index + 1); return row ? [rules.givenBy(row)] : []; });
    const woken = rows[engraved];
    return [at(make("div", "well"), 20, 63, 195, 320), at(make("div", "well"), 217, 63, 143, 320), ring, ...places, at(this.medal(engraved, 1), 100.5, isHero ? 166 : 167),
      ...(woken ? [line(`LV ${woken[2]}`, [97.5, 213, 40, 20], { align: "center" }), line("Thuộc tính Khắc Ấn", [223, 263, 131, 20], { color: HEAD, align: "center" }), line(rules.givenBy(woken), [232, 291, 124, 20])] : []),
      line("Kích hoạt Dòng Khắc Ấn", [30, 321, 175, 20], { align: "center" }), line(woken?.[0] ?? "", [30, 342, 175, 20], { color: YELLOW, align: "center" }),
      line("Thuộc tính cơ bản", [229, 89, 119, 20], { color: HEAD, align: "center" }), ...given.map((words, index) => line(words, [232, 113 + index * 28, 124, 20])),
      press("Cách chơi", [219, 353, 65, 23], "main", () => this.words("Cách chơi", guides.play)), press("Khắc Ấn", [293, 353, 65, 23], "main", () => this.words("Khắc Ấn", isHero ? guides.hero : guides.pet))];
  }
  private work(): readonly HTMLElement[] {
    const isBreaking = this.tab === BREAK_TAB;
    const { guides } = this.data!;
    const [row, medal] = [this.rowAt(this.chosen), this.all.places.get(this.chosen)];
    const words = at(make("div", "well medal-words scroll", ...(isBreaking ? guides.breakUp : guides.raise).split("\n").map((one) => make("p", "", one))), 15, 63, 348, 105);
    const center = at(this.medal(medal?.kind ?? 0, medal?.count ?? 0, medal && (() => { this.chosen = 0; this.draw(); })), 165, 206, 50, 50);
    const facts = [words, center, line(row ? `LV ${row[2]}` : "", [170, 260, 40, 20], { align: "center" }), line(isBreaking ? "Nhận exp" : "Cần thăng cấp", [107, 282, 84, 20]), line("Exp hiện tại", [107, 308, 84, 20]), line(number.format(this.all.exp), [190, 308, 84, 20])];
    if (isBreaking) {
      const input = countInput(1, medal?.count ?? 1);
      return [...facts, line("Ấn Chương Phân Giải", [130, 176, 122, 22], { align: "center" }), line(row ? number.format(row[7]) : "", [190, 282, 84, 20]), at(input, 124, 360, 72, 22),
        press("Giải", [163, 334, 50, 23], "main", () => this.breakUp(1, 1)), press("Ph.Giải Nhiều", [203, 360, 84, 23], "main", () => this.breakUp(Math.floor(Number(input.value)), 2))];
    }
    const next = medal && rules.nextOf(this.data!, medal.kind);
    return [...facts, line("Ấn Chương thăng cấp", [127, 176, 124, 22], { align: "center" }), line(row && row[8] > 0 ? number.format(row[8]) : "", [190, 282, 84, 20]), line("Thuộc tính", [16, 176, 110, 22], { align: "center" }), line("Thuộc tính sau", [252, 176, 110, 22], { align: "center" }),
      line(row ? rules.givenBy(row) : "", [16, 206, 146, 22], { align: "center" }), line(next ? rules.givenBy(next) : row ? "Đã đạt cấp cao nhất" : "", [218, 206, 148, 22], { align: "center" }), press("Thăng", [163, 335, 50, 23], "main", () => this.raise())];
  }
  private words(title: string, all: string): void {
    this.ui.querySelector(":scope > .question")?.remove();
    const away = (): void => box.remove();
    const box = panel(title, away, make("div", "medal-guide scroll", ...all.split("\n").map((one) => make("p", "", one))), make("div", "row", button("Đóng", "main", away)));
    box.classList.add("question");
    this.ui.append(box);
  }
}
