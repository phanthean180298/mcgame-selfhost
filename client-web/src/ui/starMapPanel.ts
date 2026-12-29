/** The star map with its twelve palaces on twelve levels, and the report after a fight there. The keeper of the palaces opens it. */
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
import { line, press } from "./exact.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { art } from "./starParts.ts";
import { StarRunPanel } from "./starRunPanel.ts";

/** The original map, 900 to 570, has no frame of its own. */
const [WIDE, TALL] = [{ width: 912, height: 612 }, { width: 412, height: 780 }];
const REPORT = { width: 274, height: 330 };
const TITLE = { width: 352, height: 138 };
const LIGHTS = 5;
const lights = (mark: number): HTMLElement => {
  const row = make("div", "star-lights", ...Array.from({ length: LIGHTS }, (_, index) => art(index < sky.lightsOf(mark) ? "light" : "dark")));
  row.role = "img";
  row.ariaLabel = `${sky.lightsOf(mark)} trên ${LIGHTS} sao`;
  return row;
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
    session.onPalaceFight = (report, won) => this.tellReport(report, won);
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
    page.replaceChildren(this.levels(map), make("div", "star-palaces scroll", ...Array.from({ length: STARS }, (_, index) => this.palace(index + 1, map))), this.foot(map));
    page.querySelector(".star-palaces")!.scrollTop = from;
  }
  private levels(map: StarMap): HTMLElement {
    const list = make("div", "star-levels", ...Array.from({ length: sky.LEVELS }, (_, index) => {
      const level = index + 1;
      const won = sky.wonOn(map, level);
      const one = make("button", won === STARS ? "whole" : "", String(level));
      Object.assign(one, { type: "button", title: `Cấp ${level}: đã qua ${won}/${STARS} cung`, ariaLabel: `Cấp ${level}, đã qua ${won} trên ${STARS} cung`, ariaPressed: String(level === this.level) });
      one.style.setProperty("--won", String(won / STARS));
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
    const fight = button("Chiến đấu", "plain", () => askBox(this.ui, name, `Xác nhận khiêu chiến ${name}？`, () => this.act(() => this.enter(type, level, map), "Chưa vào trận được.")));
    const run = button("Tự động", "plain", () => this.act(() => this.run.open(type, level), "Chưa mở được phần tự động."));
    fight.disabled = !isOpen;
    run.disabled = !isOpen || mark === 0;
    run.title = mark === 0 ? "Cần thắng cung này một lần trước" : "Tự động hoàn thành";
    const one = make("section", isOpen ? "star-palace" : "star-palace shut", art(`palace${type}`), make("h3", "", `${name} LV${level}`), lights(mark), make("div", "star-deeds", fight, run));
    one.title = isOpen ? `${name}: ${mark > 0 ? `${mark} điểm` : "chưa qua"}` : `Tu luyện ${name} đến cấp ${level} để mở`;
    return one;
  }
  private async enter(type: number, level: number, map: StarMap): Promise<void> {
    if (map.used >= map.most) throw new Error("Số lần khiêu chiến đã hết.");
    await sky.fightIn(this.session, type, level);
    this.close();
  }
  private foot(map: StarMap): HTMLElement {
    const points = numberOf(this.session.self, "starPnt");
    const title = button("Đổi Danh Hiệu", "main", () => (points < sky.TITLE_COST ? this.tell("Điểm thưởng Tinh Cung không đủ") : this.askTitle()));
    const price = sky.priceOfMore(map.most);
    const more = button("Tăng thêm", "main", () => {
      if (price) askBox(this.ui, "Tăng số lần khiêu chiến", `Xác nhận tốn ${price} vàng tăng 1 lần khiêu chiến？`, () => this.act(() => sky.buyFight(this.session, map.most), "Tăng thất bại."));
    });
    more.disabled = !price;
    return make("div", "star-foot", make("p", "", "Điểm hiện tại/Điểm cần"), make("b", "", `${points}/${sky.TITLE_COST}`), title, make("p", "", "Mỗi ngày miễn phí 5 lần,tối đa 10 lần 1 ngày"), make("b", "", `${map.used}/${map.most}`), more);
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

  private tellReport(report: Report, won: boolean): void {
    dropWindow(this.report);
    const away = (): void => { dropWindow(this.report); this.report = undefined; this.open(); };
    const two = (value: number): string => String(value).padStart(2, "0");
    const time = [Math.floor(report.seconds / 3600), Math.floor((report.seconds % 3600) / 60), report.seconds % 60].map(two).join(":");
    const row = lights(report.mark);
    this.report = originalWindow("Đánh giá", REPORT, away, make("div", won ? "star-report" : "star-report lost",
      at(make("span", "", "Thời gian:"), 24, 53), at(make("b", "", time), 145, 52), at(make("span", "", "Tử vong:"), 24, 96), at(make("b", "", String(report.deaths)), 145, 96),
      at(make("span", "mark", "Điểm:"), 24, 151), at(make("em", "", String(report.mark)), 98, 149), at(make("em", "", "/"), 158, 149), at(make("em", "", "100"), 179, 149),
      at(row, 47, 205, 180, 20), at(make("p", "star-praise", sky.praiseOf(report.mark)), 0, 240, REPORT.width), at(button("Xác nhận", "pay", away), 107, 285, 61, 23)));
    showWindow(this.ui, this.report);
  }
}
