/** "Chiến Hồn Bạo Nộ" in the places of the original (WarSpritePanel): the first page raises the spirits, the second one their emblems. */
import "./spiritPanel.css";
import * as game from "../game/warSpirits.ts";
import type { Kind, Spirit, SpiritData, Spirits } from "../game/warSpirits.ts";
import type { Bonus } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { number, spiritData } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press, rule, tabsAt, turner, type Spot } from "./exact.ts";
import { ground } from "./ground.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const SIZE = { width: 650, height: 525 };
const NAME = "Chiến Hồn Bạo Nộ";
const [YELLOW, CYAN, GREEN] = ["#ffff00", "#00ffff", "#00ff00"];
const FULL = "Đã Max Cấp";
const SHOWN = 6;
/** Several steps at once ask for the sums only once. */
const SOON = 300;
/** From one emblem of the list to the next. */
const ROW = 73;
/** The places of the sums under the picture. */
const SUMS: readonly (readonly [prop: number, name: string, left: number, top: number])[] = [
  [1, "HP", 25, 397], [4, "Công", 135, 397], [6, "Phòng", 268, 397], [11, "Tốc", 25, 421], [13, "Bạo", 135, 421], [31, "Kháng Bạo", 268, 421], [14, "XPN", 25, 445], [61, "K.Xuyên", 25, 469],
  [62, "Tăng STVL Cuối", 135, 445], [63, "Tăng STMP Cuối", 135, 469], [59, "Giảm STVL Cuối", 268, 445], [60, "Giảm STMP Cuối", 268, 469],
];
const picture = (path: string, name: string): HTMLImageElement => Object.assign(make("img"), { src: `/art/icons/${path}`, alt: name });

export class SpiritPanel {
  private box: HTMLElement | undefined;
  private data: SpiritData | undefined;
  private now: Spirits | undefined;
  private gains: Readonly<Record<string, number>> = {};
  private kind: Kind = 0;
  private readonly at: [number, number] = [0, 0];
  private isBusy = false;
  private waiting: ReturnType<typeof setTimeout> | undefined;
  private readonly body = make("div");
  private readonly list = make("div", "spirit-list scroll");
  private readonly draw = (): void => { if (this.box && this.data && this.now) this.drawAll(this.data, this.now); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("updateWSPPanel", (answer) => { this.now = game.spiritsOf(answer); if (this.box) { this.draw(); clearTimeout(this.waiting); this.waiting = setTimeout(() => this.readGains(), SOON); } });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.now, this.gains] = await Promise.all([spiritData(), game.readSpirits(this.session), game.readGains(this.session)]);
    if (this.box) return;
    this.kind = 0;
    const tabs = tabsAt(tabRow("Chiến Hồn", [{ name: "Thăng Cấp" }, { name: "Tiến Hóa" }], (index) => { this.kind = index as Kind; this.draw(); }), 19, 36, [149, 149]);
    this.box = originalWindow(NAME, SIZE, () => this.close(), tabs, this.body);
    this.session.selfChanged.add(this.draw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    this.session.selfChanged.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private readGains(): void {
    void attempt(this.session, this.tell, game.readGains(this.session).then((gains) => { this.gains = gains; this.draw(); }), "Chưa đọc được tổng thuộc tính.");
  }
  private drawAll(data: SpiritData, now: Spirits): void {
    const index = this.at[this.kind];
    const spirit = data.spirits[index]!;
    const level = now.levels[this.kind]![index]!;
    this.body.replaceChildren(ground("spirit", [11, 60, 630, 440]), ...(this.kind === 0 ? this.first(data, spirit, level) : this.second(data, spirit, level, now)));
  }
  private first(data: SpiritData, spirit: Spirit, level: number): readonly HTMLElement[] {
    const [here, next] = [spirit.steps[0]![level]!, spirit.steps[0]![level + 1]];
    const after = next && game.shownOf(next.gives);
    const turn = (step: number): void => { this.at[0] = (this.at[0] + step + game.SPIRITS) % game.SPIRITS; this.draw(); };
    return [at(make("div", "spirit-show", picture(spirit.picture, spirit.name)), 20, 70, 398, 300), at(picture(spirit.title, ""), 30, 80), turner("left", "Chiến hồn trước", [24, 187, 49, 74], () => turn(-1)), turner("right", "Chiến hồn sau", [365, 187, 49, 74], () => turn(1)),
      this.levelAt(level), at(make("div", "well"), 423, 68, 210, 425), line("Thuộc tính Chiến hồn", [433, 73, 190, 20], { color: YELLOW, align: "center", tag: "h3" }),
      ...game.shownOf(here.gives).flatMap(([prop, one], row) => {
        const top = 116 + row * 55;
        const following = after?.find(([other]) => other === prop);
        const icon = hint(picture(data.icons[prop]!, data.names[prop]!), data.names[prop]!);
        return [at(icon, 433, top - 16, 44, 44), line(`+${game.amountOf(prop, one)}`, [482, top, 54, 20]), line(following ? `(Cấp sau: +${game.amountOf(prop, following[1])})` : FULL, [534, top, 96, 20], { color: following ? CYAN : YELLOW }), rule(441, top + 28, 175)];
      }),
      ...this.costs(here, next !== undefined, [435, 425, 186, 20], [435, 444, 134, 20], [566, 444, 64, 22], "Nguồn gốc", 467, 537, [427, 466, 39, 23], [YELLOW, YELLOW]),
      at(make("div", "well"), 19, 373, 400, 120), line("Tổng Thuộc tính tăng:", [25, 377, 180, 20], { color: YELLOW }),
      ...SUMS.map(([prop, name, left, top]) => line(`${name}: +${game.amountOf(prop, this.gains[prop] ?? 0)}`, [left, top, left === 25 ? 110 : left === 135 ? 133 : 148, 20], { color: YELLOW }))];
  }
  private levelAt(level: number): HTMLElement {
    const [words, own] = [line("Cấp: ", [159, 353, 120, 20], { align: "center", color: YELLOW }), make("span", "", `Lv${level}`)];
    own.style.color = GREEN;
    words.append(own);
    return words;
  }
  private costs(step: Spirit["steps"][number][number], canRise: boolean, need: Spot, have: Spot, source: Spot, from: string, plain: number, gold: number, auto: Spot, [needed, owned]: readonly [string, string]): readonly HTMLElement[] {
    const { stock, stone, done } = game.KINDS[this.kind];
    const [kind, index, top] = [this.kind, this.at[this.kind], auto[1]];
    const buttons = [press("Tăng cấp", [plain, top, 64, 23], "plain", () => this.raise(false)), press("Dùng Vàng", [gold, top, 74, 23], "plain", () => this.raise(true)),
      autoPress(auto, false, () => ({ session: this.session, tell: this.tell, over: this.body, name: `${done} ${this.data!.spirits[index]!.name}`, rise: { kind: kind === 0 ? "spirit" : "soul", target: index + 1 } }))];
    for (const one of buttons) one.disabled = this.isBusy || !canRise;
    return [line(`${stone} cần: ${canRise ? number.format(step.stones) : "MAX"}`, need, { align: "center", color: needed }), line(`${stone} có: ${number.format(numberOf(this.session.self, stock))}`, have, { align: "center", color: owned }), link(from, source, () => this.showSource()), ...buttons];
  }
  private second(data: SpiritData, { steps }: Spirit, level: number, now: Spirits): readonly HTMLElement[] {
    const [here, next] = [steps[1]![level]!, steps[1]![level + 1]];
    this.list.replaceChildren(...data.spirits.map((one, index) => {
      const row = make("button", "spirit-row", picture(one.emblem, ""), make("b", "", one.name), make("span", "", `Lv${now.levels[1]![index]}`));
      row.style.top = `${index * ROW}px`;
      Object.assign(row, { type: "button", ariaPressed: String(index === this.at[1]) });
      row.addEventListener("click", () => { this.at[1] = index; this.draw(); });
      return [row, ...(index + 1 < data.spirits.length ? [rule(20, index * ROW + 68, 110)] : [])];
    }).flat());
    const stars = at(make("div", "spirit-stars", ...Array.from({ length: steps[1]!.length - 1 }, (_, index) => make("i", index < level ? "lit" : ""))), 216, 156, 387, 26);
    return [at(make("div", "well"), 20, 70, 165, 420), at(this.list, 20, 80, 165, 400), line("Cấp hiện tại", [349, 105, 120, 20], { color: YELLOW, align: "center", tag: "h3" }), line(`Lv${level}`, [369, 124, 80, 20], { align: "center", color: GREEN }), stars,
      ...this.gives("Thuộc tính", here.gives, data, 205), ground("spiritArrow", [363, 241, 92, 109]), ...this.gives("Thuộc tính sau", next?.gives, data, 457),
      ...this.costs(here, next !== undefined, [309, 398, 200, 20], [309, 421, 200, 20], [548, 421, 83, 22], "Cách nhận", 330, 427, [507, 449, 60, 23], ["#ffffff", CYAN])];
  }
  private gives(title: string, gives: readonly Bonus[] | undefined, { names }: SpiritData, left: number): readonly HTMLElement[] {
    const rows = gives ? game.shownOf(gives).map(([prop, one]) => `${names[prop]}: +${number.format(one / 100)}%`) : Array.from({ length: SHOWN }, () => FULL);
    return [at(make("div", "well"), left, 211, 155, 165), line(title, [left + 8, 214, 139, 20], { color: YELLOW, align: "center" }), rule(left + 23, 233, 110), ...rows.map((words, row) => line(words, [left + 8, 239 + row * 22, 143, 20], { color: YELLOW }))];
  }
  private raise(withGold: boolean): void {
    const { stock, stone, done } = game.KINDS[this.kind];
    const [kind, index] = [this.kind, this.at[this.kind]];
    const { stones, gold } = this.data!.spirits[index]!.steps[kind]![this.now!.levels[kind]![index]!]!;
    const { self } = this.session;
    const [need, has, name] = withGold ? [gold, numberOf(self, "gold"), "vàng"] : [stones, numberOf(self, stock), stone];
    if (has < need) return this.tell(`Không đủ ${name}, cần ${number.format(need)}.`);
    const go = (): void => {
      if (this.isBusy) return;
      this.isBusy = true;
      this.draw();
      void attempt(this.session, this.tell, game.raiseSpirit(this.session, kind, index, withGold), "Chưa nâng được Chiến Hồn này.").finally(() => { this.isBusy = false; this.draw(); });
    };
    if (withGold) askBox(this.ui, NAME, `Xác nhận dùng ${number.format(gold)} vàng để ${done} Chiến Hồn?`, go);
    else go();
  }
  private showSource(): void {
    showRules(this.ui, this.data!.sources[this.kind]!);
  }
}
