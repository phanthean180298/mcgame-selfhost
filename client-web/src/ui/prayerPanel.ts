/** "Ma Pháp Bí Trận" in the places of the original (MagicArrayPanel): eight circles, the water in the star shows the way to the next level. */
import "./prayerPanel.css";
import { circleOf, ELEMENT_COST, FIRST_BETTER, GOLD_COST, TOP_LEVEL, type Circle, type PrayerData } from "../game/prayers.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { attempt, showRules } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { prayerData } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const NAME = "Ma Pháp Bí Trận";
const TABS = ["Thủy", "Hỏa", "Địa", "Phong", "Kim", "Mộc", "Quang", "Ám"];
const YELLOW = "#ffe600";
/** The water rises from 288 to 57.55 of the 385 units of the picture. */
const [LOW, HIGH, TALL] = [288.15, 57.55, 249];
const GAIN_TIME = 1400;

export class PrayerPanel {
  private box: HTMLElement | undefined;
  private data: PrayerData | undefined;
  private kind = 1;
  private readonly facts = make("div");
  private readonly water = make("i");
  private readonly star = at(make("div", "prayer-star", this.water), 43, 65, 500, 385);
  private readonly rings = at(make("div", "prayer-rings"), 43, 65, 500, 385);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("updatePraView", (news) => this.draw(news));
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), "Chưa mở được bí trận.");
  }
  private async open(): Promise<void> {
    this.data ??= await prayerData();
    if (this.box) return;
    this.box = originalWindow(NAME, { width: 587, height: 524 }, () => this.toggle(), at(make("div", "well"), 10, 65, 567, 449), this.star, this.rings,
      tabsAt(tabRow(NAME, TABS.map((name) => ({ name })), (index) => { void attempt(this.session, this.tell, this.load(index + 1), "Chưa xem được bí trận."); }), 15, 40, TABS.map(() => 60)), this.facts);
    showWindow(this.ui, this.box);
    await this.load(1);
  }
  private async load(kind: number): Promise<void> {
    this.kind = kind;
    for (const [part, element] of [["star", this.star], ["rings", this.rings], ["water", this.water]] as const) element.style.setProperty("--picture", `url("/art/prayers/${part}-${kind}.svg")`);
    this.facts.replaceChildren();
    this.water.style.transform = "translateY(100%)";
    this.draw(await this.session.ask("getMagicArrayData", kind));
  }
  private draw(news: Value): void {
    const circle = this.data && circleOf(news, this.data);
    if (!this.box || !circle || circle.kind !== this.kind) return;
    this.water.style.transform = `translateY(${((LOW - (LOW - HIGH) * circle.part - HIGH) / TALL) * 100}%)`;
    const isTop = circle.level === TOP_LEVEL;
    const [name, gives] = [this.data!.names[circle.kind - 1]!, this.data!.gives[circle.kind - 1]!];
    const [cost, own] = circle.kind >= FIRST_BETTER ? ["Ng.Tố Cao Năng tiêu:", "Ng.Tố Cao Năng:"] : ["Nguyên tố tiêu hao:", "Số nguyên tố:"];
    const [gold, stones] = [this.pay("Vàng", 177, true), this.pay("Nguyên tố", 317, false)];
    gold.disabled = stones.disabled = isTop;
    const title = line(`${name} cấp ${circle.level}`, [32, 75, 270, 25], { size: 16, color: YELLOW, tag: "h3", bold: true });
    if (isTop) title.append(make("span", "prayer-full", "(Đã đầy)"));
    const gain = this.pair("Hiệu quả:", `+${circle.now}%`, 32, 135, 250);
    if (circle.next !== undefined) gain.append(make("b", "prayer-name", "(Cấp sau +"), String(circle.next), make("b", "prayer-name", "%)"));
    this.facts.replaceChildren(title, line(gives, [32, 105, 250, 20]), gain, ...(circle.rank ? [this.pair("Quân hàm cần:", circle.rank, 32, 165, 250)] : []),
      ...(isTop ? [] : [this.pair("Kinh nghiệm thăng cấp:", `${circle.exp}/${circle.need}`, 372, 75, 200)]), link("Cách chơi", [425, 95, 78, 22], () => showRules(this.ui, this.data!.rules), { color: YELLOW, align: "center" }), gold, stones,
      autoPress([112, 414, 60, 20], isTop, () => ({ session: this.session, tell: this.tell, over: this.facts, name, rise: { kind: "prayer", target: circle.kind } })),
      this.pair("Vàng tiêu hao:", String(GOLD_COST), 177, 439, 135), this.pair("Số vàng:", String(circle.gold), 177, 464, 135), this.pair(cost, String(ELEMENT_COST), 317, 439, 200), this.pair(own, String(circle.elements), 317, 464, 200), ...this.gain(circle));
  }
  private pay(words: string, left: number, isGold: boolean): HTMLButtonElement {
    return press(words, [left, 414, 100, 20], isGold ? "pay" : "blue", () => this.session.sendOnly("addPracticeExp", this.kind, isGold));
  }
  private pair(name: string, value: string, left: number, top: number, width: number): HTMLElement {
    const row = line("", [left, top, width, 20]);
    row.append(make("b", "prayer-name", name), ` ${value}`);
    return row;
  }
  private gain({ gained, isLucky }: Circle): readonly HTMLElement[] {
    if (gained <= 0) return [];
    const words = line(`${isLucky ? "Bạo kích! " : ""}Điểm exp +${gained}`, [193, 250, 200, 30], { size: isLucky ? 20 : 16, color: isLucky ? "#ff9d3b" : YELLOW, align: "center" });
    words.classList.add("prayer-gain");
    setTimeout(() => words.remove(), GAIN_TIME);
    return [words];
  }
}
