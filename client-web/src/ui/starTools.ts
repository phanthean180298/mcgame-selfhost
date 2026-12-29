/** The three windows of the star palace in the places of the original: "Tăng tư chất" (StarAdditionPanel), "Tăng tốc hấp thu" (StarSpeedUpPanel) and "Hiệu ứng quan sát" (StarEffectPanel). */
import type { Session } from "../game/session.ts";
import * as stars from "../game/stars.ts";
import type { StarData } from "../game/stars.ts";
import { bagOf } from "../game/workshop.ts";
import { askBox, attempt, showBox } from "./ask.ts";
import { make } from "./dom.ts";
import { box, fill, line, press, stepper, told } from "./exact.ts";
import { sampleOf } from "./exchangePanel.ts";
import { needSlot } from "./featherPage.ts";
import { see } from "./itemView.ts";
import { askNumber } from "./numberBox.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

/** Where the big shop sells the flower. */
const FLOWER_GOOD = 4165;
const CYAN = "#1deefb";
type Tool = "quality" | "speed" | "effects";
const SIZES: Readonly<Record<Tool, readonly [title: string, width: number, height: number]>> = {
  quality: ["Tăng tư chất", 340, 410], speed: ["Tăng tốc hấp thu", 220, 260], effects: ["Hiệu ứng quan sát", 288, 350],
};

export class StarTools {
  private readonly boxes = new Map<Tool, HTMLElement>();
  /** The star whose quality is raised. It is chosen here, not on the page. */
  private type = 0;
  private flowers = 0;
  private shards = 0;
  private useAll = false;
  private isBusy = false;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly data: () => StarData | undefined) {}

  toggle(tool: Tool): void {
    if (this.boxes.has(tool)) return this.shut(tool);
    const [title, width, height] = SIZES[tool];
    const panel = originalWindow(title, { width, height }, () => this.shut(tool), make("div", "star-tool"));
    this.boxes.set(tool, panel);
    this.redraw();
    showWindow(this.ui, panel);
  }
  close(): void { for (const tool of [...this.boxes.keys()]) this.shut(tool); }
  private shut(tool: Tool): void { dropWindow(this.boxes.get(tool)); this.boxes.delete(tool); }

  redraw(): void {
    const data = this.data();
    if (!data) return;
    const all = stars.starsNow(this.session);
    if (stars.raisingOf(all) === 0) this.shut("speed");
    const inside: Readonly<Record<Tool, () => readonly HTMLElement[]>> = { quality: () => this.quality(all, data), speed: () => this.speed(all), effects: () => this.effects(all, data) };
    for (const [tool, panel] of this.boxes) panel.querySelector(".star-tool")!.replaceChildren(...inside[tool]());
  }
  private act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.redraw();
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.redraw(); });
  }

  private quality(all: stars.Stars, data: StarData): readonly HTMLElement[] {
    const { type } = this;
    const star = all[type - 1];
    const quality = star?.quality ?? 1;
    const flower = bagOf(this.session.things, ({ template }) => data.flowers.includes(template))[0];
    const most = Math.min(flower?.count ?? 0, stars.flowersFor(quality));
    this.flowers = Math.min(this.flowers, most);
    const [rate, price] = [line("", [123, 179, 197, 20], { align: "center" }), line("", [123, 205, 197, 20])];
    const tellPrice = (): void => {
      const { chance, money } = stars.qualityOdds(type, quality, this.flowers);
      const isKnown = type > 0 && this.flowers > 0;
      fill(rate, flower ? `Tỷ Lệ Thành Công:${isKnown ? `${Math.round(chance * 10_000) / 100}%` : ""}` : "", 197);
      price.textContent = isKnown ? `Bạc tiêu phí：${money}` : "";
    };
    tellPrice();
    const count = stepper([185, 229, 76, 22], "Số lượng Hoa Tinh Tú", this.flowers, most, (value) => { this.flowers = value; tellPrice(); });
    const go = press("Tăng", [192, 267, 60, 23], "plain", () => flower && this.raise(flower.id, star?.level ?? 0));
    count.classList.toggle("off", !flower);
    go.disabled = !flower || this.isBusy || quality >= stars.MOST_QUALITY;
    const now = line(star ? `Tư Chất Cung：${quality.toFixed(2)}` : "Tư Chất Cung", [123, 75, 200, 20]);
    now.classList.add("star-quality");
    now.dataset.growth = String(stars.qualityColour(quality));
    const adds = (data.steps[type - 1]?.[(star?.level ?? 0) - 1]?.[1] ?? 0) * quality;
    return [at(make("div", "well"), 10, 39, 95, 260), at(make("div", "well"), 113, 39, 217, 261),
      ...stars.SHORT.map((name, index) => box(name, [24, 49 + 20 * index, 76, 20], index + 1 === type, () => { this.type = index + 1; this.redraw(); }, undefined, CYAN)),
      line(star ? `Cấp Độ Cung：${star.level}` : "Cấp Độ Cung", [123, 49, 200, 20]), now, line(star ? `Kết quả cuối：${stars.gainWords(type, adds)}` : "Kết quả cuối", [123, 101, 204, 20]),
      press("Mua", [270, 149, 50, 23], "plain", () => this.buyFlower(data.flowers[0]!)), needSlot(this.session, data.flowers[0]!, 205, 137), rate, price, count, go, told(` ${data.guides[0]!}`, [10, 307, 320, 83])];
  }
  private raise(flower: number, level: number): void {
    const { type, flowers } = this;
    if (type === 0) return showBox(this.ui, "Tăng tư chất", "Chọn 1 Tinh Cung");
    if (flowers === 0) return showBox(this.ui, "Tăng tư chất", "Chọn lượng Hoa Tinh Tú muốn dùng");
    const go = (): void => this.act(async () => this.tell((await stars.raiseQuality(this.session, type, flowers, flower)) ? "Tăng tư chất thành công" : "Tăng tư chất thất bại"), "Chưa tăng được tư chất. Hãy xem lại số bạc và Hoa Tinh Tú.");
    if (level > 0) return go();
    askBox(this.ui, "Tăng tư chất", "Cấp độ Tinh Cung đang là 0，khi tăng tư chất sẽ không lập tức gia tăng thuộc tính，xác nhận tăng tư chất? \nChú ý：Tinh Cung cấp 0 trở lên sẽ bắt đầu tăng thuộc tính", go);
  }
  /** The number window of the shop, over this window. */
  private buyFlower(template: number): void {
    void see(sampleOf({ equipment: false, template, count: 1, bound: false })).then(({ item }) => {
      const over = this.boxes.get("quality");
      if (over) askNumber(over, item, { buy: (count) => this.act(() => this.session.unlock().then(() => this.session.buy(FLOWER_GOOD, count, true)), "Chưa mua được.") });
    });
  }

  private speed(all: stars.Stars): readonly HTMLElement[] {
    const type = stars.raisingOf(all);
    const shard = bagOf(this.session.things, ({ template }) => template === stars.shardOf(type))[0];
    const most = Math.min(shard?.count ?? 0, stars.shardsFor(all[type - 1]!.ends, Date.now()));
    this.shards = Math.min(this.shards, most);
    const saved = line("", [12, 123, 196, 20], { align: "center" });
    const tellSaved = (): void => { fill(saved, `Thời gian giảm：${stars.daysOf((this.useAll ? shard?.count ?? 0 : this.shards) * stars.SHARD_MINUTES)}`, 196); };
    tellSaved();
    const count = stepper([102, 179, 76, 22], "Lượng dùng", this.shards, most, (value) => { this.shards = value; tellSaved(); });
    count.classList.toggle("off", !shard || this.useAll);
    const whole = box("Sử dụng tất cả", [102, 149, 104, 22], this.useAll, () => { this.useAll = !this.useAll; this.redraw(); }, undefined, CYAN);
    const go = press("Sử dụng", [80, 206, 60, 23], "plain", () => shard && this.hurry(type, shard.id));
    whole.disabled = !shard;
    go.disabled = !shard || this.isBusy;
    return [at(make("div", "well"), 10, 39, 200, 200), line(stars.SHORT[type - 1]!, [10, 49, 200, 20], { align: "center" }), needSlot(this.session, stars.shardOf(type), 93, 75), saved, whole,
      line("Lượng dùng：", [22, 181, 80, 20]), count, go];
  }
  private hurry(type: number, shard: number): void {
    if (!this.useAll && this.shards === 0) return this.tell("Chọn lượng Tinh Toái cần dùng");
    this.act(() => stars.speedStar(this.session, type, this.useAll, this.shards, shard), "Chưa tăng tốc được.");
  }

  private effects(all: stars.Stars, data: StarData): readonly HTMLElement[] {
    return stars.gainsOf(all, data).flatMap(([name, amount], index) => {
      const top = 39 + 25 * index;
      return [line(`${stars.SHORT[index]}：`, [20, top, 78, 20]), line(name, [100, top, 128, 20], { color: "#00ff00" }), line(amount.replace("+", "+ "), [230, top, 52, 20])];
    });
  }
}
