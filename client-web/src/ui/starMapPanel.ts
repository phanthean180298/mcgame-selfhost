/** The star map with its twelve palaces on twelve levels, and the report after a fight there. The keeper of the palaces opens it. The places are those of the original (StarInstanceMap, StarBattleReport). */
import "./starMapPanel.css";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import * as sky from "../game/starMap.ts";
import type { Report, StarMap } from "../game/starMap.ts";
import { LEAST_LEVEL, STARS, starsNow } from "../game/stars.ts";
import { askBox, attempt, choiceInput } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { starData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { line, press, type Look } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { art } from "./starParts.ts";
import { StarRunPanel } from "./starRunPanel.ts";

/** The map of the original has no frame. On an upright phone it stands in one, with two palaces in a row. */
const [WIDE, TALL] = [{ width: 900, height: 570 }, { width: 412, height: 780 }];
const REPORT = { width: 274, height: 330 };
const TITLE = { width: 352, height: 138 };
const LIGHTS = 5;
const [LEMON, AQUA, ORANGE, AMBER, YELLOW, LIME, GREEN] = ["#f6ff0d", "#00ffff", "#fbad3e", "#ff9e2c", "#fedd00", "#72ff00", "#00ff00"] as const;
const WRITING = 25;
const lights = (mark: number, rest: string): HTMLElement => {
  const row = make("div", "star-lights", ...Array.from({ length: LIGHTS }, (_, index) => art(index < sky.lightsOf(mark) ? "light" : rest)));
  row.role = "img";
  row.ariaLabel = `${sky.lightsOf(mark)} trên ${LIGHTS} sao`;
  return row;
};
const small = (words: string, name: string, done: () => void): HTMLButtonElement => {
  const one = Object.assign(make("button", "star-deed", words), { type: "button", ariaLabel: name } as const);
  one.addEventListener("click", (event) => { event.stopPropagation(); done(); });
  return one;
};

export class StarMapPanel {
  private box: HTMLElement | undefined;
  private report: HTMLElement | undefined;
  private title: HTMLElement | undefined;
  private map: StarMap | undefined;
  private names: readonly string[] = [];
  private level = 1;
  private isBusy = false;
  private seen = "";
  private readonly run: StarRunPanel;
  private readonly drawSelf = (): void => {
    const { starPnt, starsData } = this.session.self;
    const now = JSON.stringify([starPnt, starsData]);
    if (now !== this.seen) { this.seen = now; this.draw(); }
  };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.run = new StarRunPanel(session, ui, tell);
    session.listen("openStarInsMap", () => this.open());
    session.listen("updateWarMapStatus", (news) => { if (this.map) { this.map = sky.withStatus(this.map, news); this.draw(); } });
    session.onPalaceFight = (report) => this.tellReport(report);
  }

  open(): void {
    if (this.box) return;
    if (numberOf(this.session.self, "level") < LEAST_LEVEL) return this.tell(`Cấp ${LEAST_LEVEL} trở lên mới vào được Tinh Cung.`);
    void this.show().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async show(): Promise<void> {
    const [map, { signs }] = await Promise.all([sky.readMap(this.session), starData()]);
    if (this.box) return;
    this.map = map;
    this.names = signs.map(({ name }) => name);
    const isTall = innerWidth < innerHeight && innerWidth < WIDE.width;
    this.box = originalWindow("Thập Nhị Tinh Cung", isTall ? TALL : WIDE, () => this.close(), make("div", isTall ? "star-map tall" : "star-map"));
    this.box.classList.toggle("star-sky", !isTall);
    this.session.selfChanged.add(this.drawSelf);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    this.closeTitle();
    dropWindow(this.box);
    this.box = undefined;
  }
  private act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.draw(); });
  }

  private draw(): void {
    const { box, map } = this;
    if (!box || !map) return;
    const page = box.querySelector<HTMLElement>(".star-map")!;
    const from = page.querySelector(".star-palaces")?.scrollTop ?? 0;
    page.replaceChildren(make("div", "star-palaces scroll", ...Array.from({ length: STARS }, (_, index) => this.palace(index + 1, map))), this.levels(map), this.foot(map));
    page.querySelector(".star-palaces")!.scrollTop = from;
  }
  private levels(map: StarMap): HTMLElement {
    const list = make("div", "star-levels", ...Array.from({ length: sky.LEVELS }, (_, index) => {
      const level = index + 1;
      const won = sky.wonOn(map, level);
      const whole = art("level");
      whole.style.clipPath = `inset(0 0 ${(1 - sky.shareOf(won)) * 100}% 0)`;
      const one = make("button", "", art("level"), whole);
      Object.assign(one, { type: "button", title: `Cấp ${level}: đã qua ${won}/${STARS} cung`, ariaLabel: `Cấp ${level}, đã qua ${won} trên ${STARS} cung`, ariaPressed: String(level === this.level) });
      one.addEventListener("click", () => { this.level = level; this.draw(); });
      return one;
    }));
    list.role = "group";
    list.ariaLabel = "Cấp Tinh Cung";
    return list;
  }
  private palace(type: number, map: StarMap): HTMLElement {
    const { level } = this;
    const name = this.names[type - 1]!;
    const [mark, isOpen] = [sky.markOf(map, level, type), sky.isOpen(starsNow(this.session), type, level)];
    const fight = (): void => askBox(this.ui, name, `Xác nhận khiêu chiến ${name}？`, () => this.fight(type, level, map));
    const run = (): void => this.act(async () => { await this.run.open(type, level); this.close(); }, "Chưa mở được phần tự động.");
    const one = make("section", isOpen ? "star-palace" : "star-palace shut", art(`palace${type}`), make("h3", "", `${name} LV${level}`),
      ...(mark > 0 ? [lights(mark, "dark")] : []), ...(isOpen ? [at(small("Fight", `Khiêu chiến ${name}`, fight), 41, 82), at(small("Auto", `Tự động hoàn thành ${name}`, run), 85, 82)] : []));
    if (isOpen) one.addEventListener("click", fight);
    else one.title = `Bạn chưa tu luyện ${name} cấp ${level}, không thể khiêu chiến`;
    return one;
  }
  private fight(type: number, level: number, map: StarMap): void {
    const enter = async (): Promise<void> => { await sky.fightIn(this.session, type, level); this.close(); };
    const failed = "Chưa vào trận được.";
    if (map.used < map.most) return this.act(enter, failed);
    const price = sky.priceOfMore(map.most);
    if (!price) return this.tell("Số lần khiêu chiến đã hết");
    askBox(this.ui, "", `Số lần khiêu chiến miễn phí đã hết, cần ${price} vàng để tăng 1 lần khiêu chiến?`, () => this.act(async () => { await sky.buyFight(this.session, map.most); await enter(); }, "Tăng thất bại"));
  }
  private foot(map: StarMap): HTMLElement {
    const points = numberOf(this.session.self, "starPnt");
    const more = (): void => {
      const price = sky.priceOfMore(map.most);
      if (!price) return this.tell("Số lần tăng khiêu chiến đã hết");
      askBox(this.ui, "", `Xác nhận tốn ${price} vàng tăng 1 lần khiêu chiến？`, () => this.act(async () => { await sky.buyFight(this.session, map.most); this.tell("Tăng thành công"); }, "Tăng thất bại"));
    };
    return make("div", "star-foot", line("Điểm hiện tại/Điểm cần", [16, 531, 150, 20], { color: LEMON }), line(`${points}/${sky.TITLE_COST}`, [169, 532, 36, 20], { color: AQUA }),
      press("Đổi Danh Hiệu", [204, 528, 103, 26], "main", () => (points < sky.TITLE_COST ? this.tell("Điểm thưởng Tinh Cung không đủ") : this.askTitle()), 14),
      line("Mỗi ngày miễn phí 5 lần,tối đa 10 lần 1 ngày", [323, 532, 265, 20], { color: LEMON }), line(`${map.used}/${map.most}`, [588, 533, 60, 20], { color: AQUA }), press("Tăng thêm", [673, 527, 80, 26], "main", more, 14));
  }
  private closeTitle(): void { dropWindow(this.title); this.title = undefined; }
  /** "Tên Tinh Cung" (TitleCustomPanel): the title is put together from a palace, a word for how much, and a manner. */
  private askTitle(): void {
    if (!this.box || this.title) return;
    const numbered = (words: readonly string[]): readonly (readonly [string, string])[] => words.map((one, index) => [String(index + 1), one]);
    const [palace, middle, first] = [choiceInput("Cung", numbered(this.names)), choiceInput("Mức độ", numbered(sky.TITLE_MIDDLE)), choiceInput("Tính cách", numbered(sky.TITLE_FIRST))];
    const wanted = (): string => [palace, middle, first].map((one) => one.selectedOptions[0]?.text ?? "").join(" ");
    const set = (): void => {
      const hasOne = [...this.session.auras.values()].some(({ state }) => state === sky.TITLE_STATE);
      askBox(this.ui, "", hasOne ? "Xác nhận kéo dài thời hạn Danh hiệu Tinh Cung？" : coloured(`Xác nhận thiết lập Danh hiệu Tinh Cung thành {#FF0033|${wanted()}}?`), () => {
        this.closeTitle();
        this.act(() => sky.setStarTitle(this.session, Number(first.value), Number(middle.value), Number(palace.value)), "Chưa đổi được danh hiệu.");
      });
    };
    this.title = originalWindow("Tên Tinh Cung", TITLE, () => this.closeTitle(), line("Chọn Danh hiệu Tinh Cung(thời hạn là 1 tháng).", [19, 45, 325, 18]),
      at(palace, 5.5, 71, 139), at(middle, 150.5, 71, 65), at(first, 221.5, 71, 123.5), press("OK", [142, 107, 67, 22], "plain", set));
    showWindow(this.ui, this.title);
  }

  private tellReport(report: Report): void {
    dropWindow(this.report);
    const away = (): void => { dropWindow(this.report); this.report = undefined; this.open(); };
    const two = (value: number): string => String(value).padStart(2, "0");
    const time = [Math.floor(report.seconds / 3600), Math.floor((report.seconds % 3600) / 60), report.seconds % 60].map(two).join(":");
    const large = (words: string, left: number, top: number, width: number, look: Look): HTMLElement => line(words, [left, top, width, 36], { size: WRITING, bold: true, ...look });
    this.report = originalWindow("Đánh giá", REPORT, away,
      large("Thời gian:", 24, 52, 130, { color: ORANGE }), large(time, 145, 51, 125, { color: LIME }), large("Tử vong:", 24, 95, 120, { color: ORANGE }), large(String(report.deaths), 145, 95, 120, { color: LIME }),
      large("Điểm:", 24, 150, 90, { color: AMBER }), large(String(report.mark), 98, 148, 55, { color: YELLOW, bold: false }), large("/", 156, 150, 20, { color: YELLOW }), large("100", 179, 148, 60, { color: YELLOW, bold: false }),
      at(lights(report.mark, "light"), 47, 205, 180, 20), large(sky.praiseOf(report.mark), 0, 240, REPORT.width, { color: GREEN, align: "center" }), press("Xác nhận", [108, 285, 58, 21], "plain", away));
    this.report.classList.add("star-report");
    [...this.report.querySelectorAll(".star-lights img")].slice(sky.lightsOf(report.mark)).forEach((one) => one.classList.add("off"));
    showWindow(this.ui, this.report);
  }
}
