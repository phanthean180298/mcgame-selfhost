/** "Tinh Cung": the page of the character window with the twelve stars, and the windows for quality, speed and effects that belong to it. */
import "./starPage.css";
import { numberOf } from "../game/hero.ts";
import { bagOf } from "../game/workshop.ts";
import type { Session } from "../game/session.ts";
import * as stars from "../game/stars.ts";
import type { StarData, Stars, StarStep } from "../game/stars.ts";
import { askBox, attempt } from "./ask.ts";
import { number, starData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { countBox, art, thingSlot } from "./starParts.ts";

/** Where every star stands, counted from the middle and from the top. */
const SPOTS = [[72, 205], [26, 232], [-25, 232], [-69, 208], [-98, 160], [-100, 109], [-73, 61], [-25, 36], [27, 36], [73, 62], [98, 109], [98, 161]] as const;
const [WIDTH, MIDDLE] = [285, 142.5];
const [SECOND, ASK_AGAIN] = [1000, 5000];
type Tool = "quality" | "speed" | "effects";
const SIZES: Readonly<Record<Tool, readonly [title: string, width: number, height: number]>> = {
  quality: ["Tăng tư chất", 340, 410], speed: ["Tăng tốc hấp thu", 220, 260], effects: ["Hiệu ứng quan sát", 240, 300],
};

export class StarPage {
  readonly view = make("div", "star-page");
  private readonly boxes = new Map<Tool, HTMLElement>();
  private data: StarData | undefined;
  private chosen = 1;
  private isBusy = false;
  private useAll = false;
  /** When a finished step was last reported. The clock of the server may be a little behind. */
  private asked = 0;
  private readonly counts = { quality: countBox(1), speed: countBox(1) };
  private clock: ReturnType<typeof setInterval> | undefined;
  private readonly left = at(make("output", "star-left"), 88, 272, 130);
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

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  open(): void {
    this.session.selfChanged.add(this.drawSelf);
    this.session.thingsChanged.add(this.drawAll);
    this.clock ??= setInterval(() => this.passTime(), SECOND);
    if (this.data) return this.redraw();
    this.view.replaceChildren(make("p", "missing soft", "Đang tải Tinh Cung…"));
    starData().then((data) => { this.data = data; this.chosen = stars.raisingOf(this.now) || 1; this.redraw(); }).catch((error: unknown) => this.view.replaceChildren(make("p", "missing soft", wordsOf(error))));
  }
  close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    this.session.thingsChanged.delete(this.drawAll);
    clearInterval(this.clock);
    this.clock = undefined;
    for (const tool of [...this.boxes.keys()]) this.shut(tool);
  }
  private get now(): Stars { return stars.starsNow(this.session); }
  private get isOldEnough(): boolean { return numberOf(this.session.self, "level") >= stars.LEAST_LEVEL; }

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
    const ends = all[type - 1]?.ends ?? 0;
    this.left.textContent = type ? stars.clock((ends - Date.now()) / SECOND) : "";
    const time = this.boxes.get("speed")?.querySelector(".star-time");
    if (time) time.textContent = this.left.textContent;
    if (type && ends <= Date.now() && !this.isBusy && Date.now() - this.asked > ASK_AGAIN) { this.asked = Date.now(); this.act(async () => { await stars.finishStar(this.session, type); this.tell("Hoàn thành hấp thu Lực Tinh Tú."); }, "Tinh Cung chưa tu luyện xong."); }
  }
  private redraw(): void {
    const { data } = this;
    if (!data) return;
    const all = this.now;
    this.view.replaceChildren(...this.page(all, data));
    this.passTimeText(all);
    const inside: Readonly<Record<Tool, () => readonly HTMLElement[]>> = { quality: () => this.quality(all, data), speed: () => this.speed(all, data), effects: () => this.effects(all, data) };
    for (const [tool, box] of this.boxes) box.querySelector(".star-tool")!.replaceChildren(...inside[tool]());
  }
  private passTimeText(all: Stars): void {
    const ends = all[stars.raisingOf(all) - 1]?.ends;
    this.left.textContent = ends ? stars.clock((ends - Date.now()) / SECOND) : "";
  }

  private page(all: Stars, data: StarData): readonly HTMLElement[] {
    const raising = stars.raisingOf(all);
    const { chosen } = this;
    const star = all[chosen - 1]!;
    const sign = data.signs[chosen - 1]!;
    const shown = data.signs[(raising || chosen) - 1]!;
    const next = stars.nextOf(chosen, all, data);
    const picture = at(Object.assign(make("img"), { src: `/art/icons/${shown.picture}`, alt: raising ? `Đang tu luyện: ${shown.name}` : shown.name, title: raising ? `Đang tu luyện: ${shown.name}` : shown.name }), MIDDLE - 40, 100, 80, 80);
    const buttons = [
      this.press("Tăng tốc hấp thu", 262, () => (raising ? this.show("speed") : this.tell("Không có Cung đang thăng cấp."))),
      raising ? this.press("Hủy tu luyện", 296, () => this.cancel(raising, data)) : this.press("Bắt đầu tu luyện", 296, () => next && this.begin(next, all), !next),
      this.press("Tăng tư chất", 324, () => this.show("quality")), this.press("Hiệu ứng quan sát", 352, () => this.show("effects")),
    ];
    const needs = next ? make("ul", "star-needs", ...stars.needsOf(next, all, this.session.self).map(({ words, met }) => make("li", met ? "met" : "", words))) : make("p", "star-needs", "Cung này đã đạt cấp cao nhất.");
    const quality = at(make("b", "star-quality", star.quality.toFixed(2)), 212, 246);
    quality.dataset.growth = String(stars.qualityColour(star.quality));
    return [at(art("back"), 0, 0, WIDTH, 385), ...SPOTS.map((_, index) => this.star(index + 1, all, data)), picture,
      at(make("p", "star-total", "Cấp độ Tinh Cung: ", make("b", "", String(stars.totalOf(all)))), 150, 8, 126),
      at(make("strong", "star-name", `${sign.name} Lv.${star.level}`), 10, 246, 130), at(make("span", "", "Tư chất Cung:"), 132, 246), quality,
      ...(raising ? [at(make("span", "", "Còn lại:"), 10, 272), this.left] : []), at(needs, 10, 292, 172), at(make("p", "star-words", sign.words), 10, 346, 172), ...buttons];
  }
  private star(type: number, all: Stars, data: StarData): HTMLElement {
    const [x, y] = SPOTS[type - 1]!;
    const { level, ends } = all[type - 1]!;
    const next = stars.nextOf(type, all, data);
    const one = make("button", "star-dot", art(type === this.chosen ? "chosen" : "star"));
    const name = `${data.signs[type - 1]!.name}, cấp ${level}${ends > 0 ? ", đang tu luyện" : ""}`;
    Object.assign(one, { type: "button", title: name, ariaLabel: name, ariaPressed: String(type === this.chosen) });
    one.classList.toggle("ready", this.isOldEnough && !stars.raisingOf(all) && next !== undefined && stars.needsOf(next, all, this.session.self).every(({ met }) => met));
    one.classList.toggle("raising", ends > 0);
    one.addEventListener("click", () => { this.chosen = type; this.redraw(); });
    return at(one, MIDDLE + x - 9, y);
  }
  private press(words: string, y: number, act: () => void, isOff = false): HTMLElement {
    const one = button(words, "pay", () => (this.isOldEnough ? act() : this.tell(`Cấp ${stars.LEAST_LEVEL} trở lên mới kích hoạt được hệ thống Tinh Cung.`)));
    one.disabled = isOff || this.isBusy;
    return at(one, 187, y, 92, 22);
  }
  private begin(next: StarStep, all: Stars): void {
    const lack = stars.needsOf(next, all, this.session.self).find(({ met }) => !met);
    if (lack) return this.tell(`Chưa đủ điều kiện. ${lack.words}.`);
    this.act(() => stars.beginStar(this.session, next[0]), "Chưa tu luyện được. Hãy xem lại điều kiện.");
  }
  private cancel(type: number, data: StarData): void {
    askBox(this.ui, "Hủy tu luyện", `Xác nhận hủy bỏ tu luyện của ${data.signs[type - 1]!.name}?`, "Hủy tu luyện", () => this.act(() => stars.cancelStar(this.session, type), "Chưa hủy được."));
  }

  show(tool: Tool): void {
    if (this.boxes.has(tool)) return this.shut(tool);
    const [title, width, height] = SIZES[tool];
    const box = originalWindow(title, { width, height }, () => this.shut(tool), make("div", "star-tool"));
    box.classList.add("star-box");
    this.boxes.set(tool, box);
    this.redraw();
    showWindow(this.ui, box);
  }
  private shut(tool: Tool): void { dropWindow(this.boxes.get(tool)); this.boxes.delete(tool); }

  private quality(all: Stars, data: StarData): readonly HTMLElement[] {
    const { chosen, session, counts: { quality: count } } = this;
    const star = all[chosen - 1]!;
    const flowers = bagOf(session.things, ({ template }) => data.flowers.includes(template))[0];
    const isMost = star.quality >= stars.MOST_QUALITY;
    count.limit(Math.min(flowers?.count ?? 1, stars.flowersFor(star.quality)));
    const price = at(make("p", "star-lines"), 125, 190, 190);
    const price_ = (): void => { const { chance, money } = stars.qualityOdds(chosen, star.quality, count.value()); price.textContent = isMost ? "Tư chất đã đạt mức cao nhất." : `Tỷ lệ thành công: ${Math.round(chance * 10_000) / 100}%\nSố bạc cần: ${number.format(money)}`; };
    count.changed = price_;
    price_();
    const list = at(make("div", "well star-list", ...data.signs.map((_, index) => {
      const one = tick(stars.SHORT[index]!, index + 1 === chosen, () => { this.chosen = index + 1; this.redraw(); });
      one.ariaCurrent = String(index + 1 === chosen);
      return one;
    })), 10, 39, 98, 262);
    const go = button("Tăng tư chất", "main", () => {
      if (!flowers) return this.tell("Trong túi chưa có Hoa Tinh Tú.");
      const used = count.value();
      this.act(async () => this.tell((await stars.raiseQuality(session, chosen, used, flowers.id)) ? "Tăng tư chất thành công." : "Tăng tư chất thất bại. Tư chất giữ nguyên."), "Chưa tăng được tư chất. Hãy xem lại số bạc và Hoa Tinh Tú.");
    });
    go.disabled = isMost || this.isBusy;
    return [list, at(make("div", "well"), 113, 39, 216, 262), at(make("p", "star-lines", `Cấp độ: ${star.level}\nTư chất: ${star.quality.toFixed(2)}\n${data.signs[chosen - 1]!.words}`), 125, 50, 192),
      thingSlot("Hoa Tinh Tú", flowers, 125, 145), at(make("span", "", "Số lượng"), 170, 153), at(count.view, 226, 149), price, at(go, 168, 262, 106), at(make("p", "star-guide", data.guides[0]!), 14, 306, 312)];
  }
  private speed(all: Stars, data: StarData): readonly HTMLElement[] {
    const type = stars.raisingOf(all);
    if (!type) return [at(make("p", "star-lines", "Không có Cung đang tu luyện."), 20, 60, 180)];
    const { session, counts: { speed: count } } = this;
    const shards = bagOf(session.things, ({ template }) => template === stars.shardOf(type))[0];
    const needed = stars.shardsFor(all[type - 1]!.ends, Date.now());
    count.limit(Math.min(shards?.count ?? 1, needed));
    const go = button("Tăng tốc", "main", () => {
      if (!shards) return this.tell(`Trong túi chưa có Tinh Toái của ${data.signs[type - 1]!.name}.`);
      this.act(async () => this.tell(`Đã dùng ${await stars.speedStar(session, type, this.useAll, this.useAll ? shards.count : count.value(), shards.id)} Tinh Toái.`), "Chưa tăng tốc được.");
    });
    go.disabled = this.isBusy;
    return [at(make("strong", "star-name", data.signs[type - 1]!.name), 20, 42, 180), at(make("p", "star-time", stars.clock((all[type - 1]!.ends - Date.now()) / SECOND)), 20, 62, 180), thingSlot("Tinh Toái", shards, 24, 94), at(make("span", "", "Số lượng"), 66, 102), at(count.view, 118, 98),
      at(tick("Sử dụng tất cả", this.useAll, () => { this.useAll = !this.useAll; this.redraw(); }), 24, 142), at(make("p", "soft star-lines", `Mỗi Tinh Toái bớt ${stars.SHARD_MINUTES} phút.\nCần ${number.format(needed)} viên là xong.`), 24, 166, 176), at(go, 62, 214, 96)];
  }
  private effects(all: Stars, data: StarData): readonly HTMLElement[] {
    return [at(make("dl", "star-gains", ...stars.gainsOf(all, data).flatMap(([name, amount]) => [make("dt", "", name), make("dd", "", amount)])), 18, 42, 204)];
  }
}
