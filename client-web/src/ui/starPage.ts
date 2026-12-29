/** "Tinh Cung": the page of the character window with the twelve stars. The windows that belong to it are in starTools.ts. */
import "./starPage.css";
import type { Session } from "../game/session.ts";
import * as stars from "../game/stars.ts";
import type { StarData, Stars, StarStep } from "../game/stars.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { AwakenPanel } from "./awakenPanel.ts";
import { starData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at } from "./original.ts";
import { art } from "./starParts.ts";
import { StarTools } from "./starTools.ts";

/** Where every star stands, counted from the middle and from the top. */
const SPOTS = [[72, 205], [26, 232], [-25, 232], [-69, 208], [-98, 160], [-100, 109], [-73, 61], [-25, 36], [27, 36], [73, 62], [98, 109], [98, 161]] as const;
const [WIDTH, HEIGHT, MIDDLE] = [285, 385, 142.5];
const [SECOND, ASK_AGAIN] = [1000, 5000];
const GREEN = "#00ff00";
const NAME = "Tinh Cung";

export class StarPage {
  readonly view = make("div", "star-page");
  private data: StarData | undefined;
  private chosen = 1;
  private isBusy = false;
  /** When a finished step was last reported. The clock of the server may be a little behind. */
  private asked = 0;
  private clock: ReturnType<typeof setInterval> | undefined;
  private readonly left = line("", [83, 265, 125, 20], { color: GREEN });
  private seen = "";
  private readonly drawAll = (): void => this.redraw();
  /** Life and mana change all the time, so only what stands here counts. */
  private readonly drawSelf = (): void => {
    const { level, money, moneyBind, starsData } = this.session.self;
    const now = JSON.stringify([level, money, moneyBind, starsData]);
    if (now === this.seen) return;
    this.seen = now;
    this.redraw();
  };

  private readonly awaken: AwakenPanel;
  private readonly tools: StarTools;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.awaken = new AwakenPanel(session, ui, tell);
    this.tools = new StarTools(session, ui, tell, () => this.data);
  }

  open(): void {
    this.session.selfChanged.add(this.drawSelf);
    this.session.thingsChanged.add(this.drawAll);
    this.clock ??= setInterval(() => this.passTime(), SECOND);
    if (this.data) return this.redraw();
    this.view.replaceChildren(make("p", "missing soft", "Đang tải Tinh Cung…"));
    starData().then((data) => { this.data = data; this.redraw(); }).catch((error: unknown) => this.view.replaceChildren(make("p", "missing soft", wordsOf(error))));
  }
  close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    this.session.thingsChanged.delete(this.drawAll);
    clearInterval(this.clock);
    this.clock = undefined;
    this.tools.close();
  }
  private get now(): Stars { return stars.starsNow(this.session); }

  private act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.redraw();
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.redraw(); });
  }
  /** Counts down, and finishes a step when its time is over. */
  private passTime(): void {
    const all = this.now;
    const type = stars.raisingOf(all);
    const ends = this.tellTime(all);
    if (!type || ends > Date.now() || this.isBusy || Date.now() - this.asked <= ASK_AGAIN) return;
    this.asked = Date.now();
    this.act(async () => { await stars.finishStar(this.session, type); this.tell("Hoàn thành hấp thu Lực Tinh Tú"); }, "Tinh Cung chưa tu luyện xong.");
  }
  private tellTime(all: Stars): number {
    const ends = all[stars.raisingOf(all) - 1]?.ends ?? 0;
    fill(this.left, ends ? stars.clock((ends - Date.now()) / SECOND) : "", 125);
    return ends;
  }
  private redraw(): void {
    const { data } = this;
    if (!data) return;
    const all = this.now;
    this.view.replaceChildren(...this.page(all, data));
    this.tellTime(all);
    this.tools.redraw();
  }

  private page(all: Stars, data: StarData): readonly HTMLElement[] {
    const raising = stars.raisingOf(all);
    const { chosen } = this;
    const star = all[chosen - 1]!;
    const sign = data.signs[chosen - 1]!;
    const next = stars.nextOf(chosen, all, data);
    const quality = line(star.quality.toFixed(2), [165, 304, 44, 18]);
    quality.classList.add("star-quality");
    quality.dataset.growth = String(stars.qualityColour(star.quality));
    const middle = [press("Giác ngộ", [MIDDLE - 28.5, 132, 57, 23], "plain", () => this.awaken.toggle())];
    const buttons = [
      ...(raising ? [this.deed("Tăng tốc hấp thu", 265, () => this.tools.toggle("speed"))] : []),
      star.ends > 0 ? this.deed("Hủy tu luyện", 299, () => this.cancel(chosen, sign.name)) : this.deed("Bắt đầu tu luyện", 299, () => next && this.begin(next, all), !next),
      this.deed("Tăng tư chất", 327, () => this.tools.toggle("quality")), this.deed("Hiệu ứng quan sát", 355, () => this.tools.toggle("effects")),
    ];
    return [at(art("back"), 0, 0, WIDTH, HEIGHT), ...(raising ? [this.picture(raising, data)] : []), ...SPOTS.map((_, index) => this.star(index + 1, all, data)),
      hint(line("Cấp độ Tinh Cung：", [130, 10, 124, 20], { align: "right" }), "Cấp độ Tinh Cung là tổng cấp độ các Cung"), line(String(stars.totalOf(all)), [256, 10, 28, 20], { color: GREEN }),
      ...middle, line(`${sign.name} Lv.${star.level}`, [10, 290, 195, 20]), line("Tư chất Cung：", [80, 304, 85, 18]), quality,
      ...(raising ? [line("Th.gian còn lại:", [10, 265, 73, 20]), this.left] : []), at(make("p", "star-words", sign.words), 12, 322, 191), ...buttons];
  }
  /** The star that is being raised, in the middle of the sky. A press chooses it. */
  private picture(raising: number, data: StarData): HTMLElement {
    const { name, picture } = data.signs[raising - 1]!;
    const one = at(make("button", "star-picture", Object.assign(make("img"), { src: `/art/icons/${picture}`, alt: name })), MIDDLE - 40, 102.5, 80, 80);
    one.type = "button";
    one.addEventListener("click", () => this.choose(raising));
    return hint(one, `Đang tu luyện：${name}`);
  }
  /** What the original says beside a star: what it adds, and what its next level adds and needs. */
  private starTip(type: number): HTMLElement {
    const { data } = this;
    if (!data) return make("div");
    const all = this.now;
    const next = stars.nextOf(type, all, data);
    const { level } = all[type - 1]!;
    const gain = (step: StarStep | undefined): string => stars.gainWords(type, step?.[1] ?? 0);
    return make("div", "star-tip", make("h4", "", `${data.signs[type - 1]!.name} Lv.${level}`), make("p", "adds", `Hiệu quả tăng cấp Tinh Cung：${gain(data.steps[type - 1]?.[level - 1])}`),
      ...(next ? [make("p", "", "Cấp kế tiếp"), make("p", "", `Hiệu quả tăng cấp Tinh Cung：${gain(next)}`), ...stars.needsOf(next, all, this.session.self).map(({ words, met }) => make("p", met ? "" : "unmet", words))] : []));
  }
  private star(type: number, all: Stars, data: StarData): HTMLElement {
    const [x, y] = SPOTS[type - 1]!;
    const { level, ends } = all[type - 1]!;
    const next = stars.nextOf(type, all, data);
    const one = make("button", "star-dot", art(type === this.chosen ? "chosen" : "star"));
    hint(one, () => this.starTip(type));
    Object.assign(one, { type: "button", ariaLabel: `${data.signs[type - 1]!.name}, cấp ${level}${ends > 0 ? ", đang tu luyện" : ""}`, ariaPressed: String(type === this.chosen) });
    one.classList.toggle("ready", next !== undefined && stars.needsOf(next, all, this.session.self).every(({ met }) => met));
    one.addEventListener("click", () => this.choose(type));
    return at(one, MIDDLE + x - 9, y);
  }
  private choose(type: number): void { this.chosen = type; this.redraw(); }
  private deed(words: string, top: number, act: () => void, isOff = false): HTMLElement {
    const one = press(words, [210, top, 65, 20], "main", act);
    one.disabled = isOff || this.isBusy;
    return one;
  }
  private begin(next: StarStep, all: Stars): void {
    if (stars.raisingOf(all)) return showBox(this.ui, NAME, "Đã có Cung đang thăng cấp");
    const lack = stars.needsOf(next, all, this.session.self).find(({ met }) => !met);
    if (lack) return this.tell(`Chưa đủ điều kiện. ${lack.words}.`);
    this.act(() => stars.beginStar(this.session, next[0]), "Chưa tu luyện được. Hãy xem lại điều kiện.");
  }
  private cancel(type: number, name: string): void {
    askBox(this.ui, NAME, `Xác nhận hủy bỏ tu luyện của '${name}'？`, () => this.act(() => stars.cancelStar(this.session, type), "Chưa hủy được."));
  }
}
