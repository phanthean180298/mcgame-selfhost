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
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { AwakenPanel } from "./awakenPanel.ts";
import { countBox, art, thingSlot } from "./starParts.ts";

/** Where every star stands, counted from the middle and from the top. */
const SPOTS = [[72, 205], [26, 232], [-25, 232], [-69, 208], [-98, 160], [-100, 109], [-73, 61], [-25, 36], [27, 36], [73, 62], [98, 109], [98, 161]] as const;
const [WIDTH, MIDDLE] = [285, 142.5];
const [SECOND, ASK_AGAIN] = [1000, 5000];
/** Where the big shop sells the flower, and for how much. */
const [FLOWER_GOOD, FLOWER_GOLD] = [4165, 11];
type Tool = "quality" | "speed" | "effects";
const SIZES: Readonly<Record<Tool, readonly [title: string, width: number, height: number]>> = {
  quality: ["Tăng tư chất", 340, 410], speed: ["Tăng tốc hấp thu", 220, 260], effects: ["Hiệu ứng quan sát", 288, 350],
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
  private readonly left = at(make("output", "star-left"), 106, 265, 100);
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
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.awaken = new AwakenPanel(session, ui, tell); }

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
      ...(raising ? [this.press("Tăng tốc hấp thu", 265, () => this.show("speed"))] : []),
      raising ? this.press("Hủy tu luyện", 299, () => this.cancel(raising, data)) : this.press("Bắt đầu tu luyện", 299, () => next && this.begin(next, all), !next),
      this.press("Tăng tư chất", 327, () => this.show("quality")), this.press("Hiệu ứng quan sát", 355, () => this.show("effects")),
    ];
    const quality = at(make("b", "star-quality", star.quality.toFixed(2)), 165, 303);
    quality.dataset.growth = String(stars.qualityColour(star.quality));
    return [at(art("back"), 0, 0, WIDTH, 385), ...SPOTS.map((_, index) => this.star(index + 1, all, data)), ...(raising ? [picture] : []),
      at(make("span", "star-total", "Cấp độ Tinh Cung："), 144, 10, 112), at(make("b", "star-sum", String(stars.totalOf(all))), 256, 10),
      at(make("span", "star-name", `${sign.name} Lv.${star.level}`), 10, 288), at(make("span", "", "Tư chất Cung："), 80, 303), quality,
      ...(raising ? [at(make("span", "", "Th.gian còn lại:"), 10, 265), this.left] : []), at(make("p", "star-words", sign.words), 12, 319, 190), ...buttons, at(button("Giác ngộ", "pay", () => this.awaken.toggle()), MIDDLE - 29, 132, 58, 23)];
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
    const name = `${data.signs[type - 1]!.name}, cấp ${level}${ends > 0 ? ", đang tu luyện" : ""}`;
    hint(one, () => this.starTip(type));
    Object.assign(one, { type: "button", ariaLabel: name, ariaPressed: String(type === this.chosen) });
    one.classList.toggle("ready", this.isOldEnough && !stars.raisingOf(all) && next !== undefined && stars.needsOf(next, all, this.session.self).every(({ met }) => met));
    one.classList.toggle("raising", ends > 0);
    one.addEventListener("click", () => { this.chosen = type; this.redraw(); });
    return at(one, MIDDLE + x - 9, y);
  }
  private press(words: string, y: number, act: () => void, isOff = false): HTMLElement {
    const one = button(words, "pay", () => (this.isOldEnough ? act() : this.tell(`Cấp ${stars.LEAST_LEVEL} trở lên mới kích hoạt được hệ thống Tinh Cung.`)));
    one.disabled = isOff || this.isBusy;
    return at(one, 210, y, 65, 20);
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
    const [rate, price] = [at(make("p", "star-middle"), 123, 180, 197), at(make("p"), 123, 206, 197)];
    const tellPrice = (): void => { const { chance, money } = stars.qualityOdds(chosen, star.quality, count.value()); rate.textContent = `Tỷ Lệ Thành Công:${isMost ? "" : `${Math.round(chance * 10_000) / 100}%`}`; price.textContent = isMost ? "" : `Bạc tiêu phí：${number.format(money)}`; };
    count.changed = tellPrice;
    tellPrice();
    const list = data.signs.map((_, index) => {
      const one = tick(stars.SHORT[index]!, index + 1 === chosen, () => { this.chosen = index + 1; this.redraw(); });
      one.classList.add("round");
      return at(one, 24, 49 + 20 * index, 74, 20);
    });
    const raise = (used: number, id: number): void => this.act(async () => this.tell((await stars.raiseQuality(session, chosen, used, id)) ? "Tăng tư chất thành công" : "Tăng tư chất thất bại"), "Chưa tăng được tư chất. Hãy xem lại số bạc và Hoa Tinh Tú.");
    const go = button("Tăng", "pay", () => {
      if (!flowers) return this.tell("Bạn chưa có Hoa Tinh Tú，hãy tìm Hoa Tinh Tú đặt vào");
      const used = count.value();
      if (star.level > 0) return raise(used, flowers.id);
      askBox(this.ui, "Tăng tư chất", "Cấp độ Tinh Cung đang là 0，khi tăng tư chất sẽ không lập tức gia tăng thuộc tính，xác nhận tăng tư chất?", "Xác nhận", () => raise(used, flowers.id));
    });
    go.disabled = isMost || this.isBusy;
    const quality = at(make("p", "star-quality", `Tư Chất Cung：${star.quality.toFixed(2)}`), 125, 77, 200);
    quality.dataset.growth = String(stars.qualityColour(star.quality));
    return [at(make("div", "well"), 10, 39, 95, 260), at(make("div", "well"), 113, 39, 217, 261), ...list, at(make("p", "", `Cấp Độ Cung：${star.level}`), 125, 51, 200), quality,
      at(make("p", "", `Kết quả cuối：${stars.gainWords(chosen, (data.steps[chosen - 1]?.[star.level - 1]?.[1] ?? 0) * star.quality)}`), 125, 103, 202), at(button("Mua", "pay", () => this.buyFlower()), 270, 149, 50, 23),
      thingSlot("Hoa Tinh Tú", flowers, 205, 137), rate, price, at(count.view, 185, 229), at(go, 192, 267, 60, 23), at(make("div", "well"), 10, 307, 320, 83), at(make("p", "star-guide scroll", data.guides[0]!), 20, 315, 300, 67)];
  }
  private buyFlower(): void {
    askBox(this.ui, "Mua Hoa Tinh Tú", `Xác nhận mua 1 Hoa Tinh Tú với ${FLOWER_GOLD} vàng?`, "Mua", () => this.act(() => this.session.buy(FLOWER_GOOD, 1, true), "Chưa mua được."));
  }
  private speed(all: Stars, data: StarData): readonly HTMLElement[] {
    const type = stars.raisingOf(all);
    if (!type) return [at(make("p", "star-lines", "Không có Cung đang tu luyện."), 20, 60, 180)];
    const { session, counts: { speed: count } } = this;
    const shards = bagOf(session.things, ({ template }) => template === stars.shardOf(type))[0];
    const needed = stars.shardsFor(all[type - 1]!.ends, Date.now());
    count.limit(Math.min(shards?.count ?? 1, needed));
    const go = button("Sử dụng", "pay", () => {
      if (!shards) return this.tell(`Đặt'${data.signs[type - 1]!.name}'Tinh Toái`);
      this.act(async () => this.tell(`Đã dùng ${await stars.speedStar(session, type, this.useAll, this.useAll ? shards.count : count.value(), shards.id)} Tinh Toái.`), "Chưa tăng tốc được.");
    });
    go.disabled = this.isBusy;
    const saved = at(make("p", "star-middle"), 10, 124, 200);
    const tellSaved = (): void => { saved.textContent = `Thời gian giảm：${stars.daysOf((shards ? (this.useAll ? shards.count : count.value()) : 0) * stars.SHARD_MINUTES)}`; };
    count.changed = tellSaved;
    tellSaved();
    return [at(make("div", "well"), 10, 39, 200, 200), at(make("p", "star-middle", stars.SHORT[type - 1]!), 10, 50, 200), thingSlot("Tinh Toái", shards, 93, 75), saved,
      at(tick("Sử dụng tất cả", this.useAll, () => { this.useAll = !this.useAll; this.redraw(); }), 102, 149, 105, 22), at(make("span", "", "Lượng dùng："), 26, 182), at(count.view, 102, 179), at(go, 80, 206, 60, 23)];
  }
  private effects(all: Stars, data: StarData): readonly HTMLElement[] {
    return stars.gainsOf(all, data).flatMap(([name, amount], index) => [at(make("span", "", `${stars.SHORT[index]}：`), 20, 40 + 25 * index), at(make("span", "star-gain", name), 90, 40 + 25 * index), at(make("span", "", ` ${amount.replace("+", "+ ")}`), 236, 40 + 25 * index)]);
  }
}
