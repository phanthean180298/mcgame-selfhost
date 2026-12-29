/** "Thẻ bài pha lê" in the places of the original (CardGamePanel): the kinds of hands at the left, five cards on the stage. */
import "./cardPanel.css";
import * as game from "../game/cards.ts";
import type { CardData, Cards } from "../game/cards.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, showRules } from "./ask.ts";
import { cardData, number } from "./data.ts";
import { make } from "./dom.ts";
import { line, link, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const NAME = "Thẻ bài pha lê";
const [CYAN, YELLOW] = ["#00ffff", "#f6ff0d"];
const CRYSTALS = "Bạn có thể dùng Pha Lê để Xủ Quẻ tăng sức mạnh cho pet ở bảng【Xủ Quẻ】bằng cách nhấp chọn icon sự kiện ở phía trên màn hình.";
const KIND_TOPS = [76, 113, 150, 187, 224, 263, 298, 337, 372] as const;
const NONE: game.Marks = Array.from({ length: game.HAND }, () => false);

export class CardPanel {
  private box: HTMLElement | undefined;
  private data: CardData | undefined;
  private now: Cards | undefined;
  private marks = NONE;
  /** Cards that were just turned. */
  private fresh = NONE;
  private isBusy = false;
  private readonly body = make("div");

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly openOracle: () => void) {
    session.selfChanged.add(() => { if (this.box) this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    [this.data, this.now] = await Promise.all([cardData(), game.readCards(this.session)]);
    if (this.box) return;
    [this.marks, this.fresh] = [NONE, NONE];
    this.box = originalWindow(NAME, { width: 628, height: 429 }, () => this.toggle(), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private draw(): void {
    const [data, now, level] = [this.data!, this.now!, numberOf(this.session.self, "level")];
    const isDealt = now.hand.length > 0;
    const kind = isDealt ? game.kindOf(now.hand) : -1;
    const start = press("Bắt đầu phát bài", [317, 341, 101, 32], "plain", () => this.run(game.deal(this.session), () => NONE.map(() => true)));
    start.disabled = this.isBusy || now.used >= now.most;
    const [change, take] = [press("Đổi thẻ bài", [241, 341, 108, 32], "plain", () => this.swap()), press("Nhận thưởng", [386, 341, 101, 32], "plain", () => this.take())];
    change.disabled = take.disabled = this.isBusy;
    this.body.replaceChildren(at(make("div", "area"), 10, 39, 99, 367), line("Loại bài", [19, 47, 80, 24], { size: 15, color: "#ffdf71", align: "center", bold: true, spaced: true }),
      ...game.KINDS.map(([name], index) => at(make("div", index === kind ? "cards-kind on" : "cards-kind", `${name}\nPha lê:${game.valueOf(index, level)}`), 13, KIND_TOPS[index]!, 93, 35)),
      at(Object.assign(make("img", "cards-ground"), { src: `/art/icons/${data.ground}`, alt: "" }), 117, 39, 501, 372),
      line(isDealt ? game.KINDS[kind]![0] : "Không", [337, 72, 179, 34], { size: 24, color: YELLOW }), line(isDealt ? String(game.valueOf(kind, level)) : "Không", [337, 108, 179, 34], { size: 24, color: CYAN }),
      link("Quy tắc", [544, 47, 78, 22], () => showRules(this.ui, data.rules), { color: "#f2101b" }),
      ...NONE.map((_, index) => this.card(data, now, index)),
      line(isDealt ? "Vui lòng chọn thẻ bài cần đổi" : "Nhấp chọn Phát bài để bắt đầu", [294, 310, 193, 24], { color: CYAN }), ...(isDealt ? [change, take] : [start]),
      this.cost(now.swapPrice),
      hint(line("Pha lê:", [122, 379, 44, 20], { color: YELLOW }), CRYSTALS), line(String(numberOf(this.session.self, "soulPnt")), [160, 379, 70, 20], { color: CYAN }), link("Xủ quẻ", [217, 377, 78, 22], () => this.openOracle()),
      line("Số lần phát bài:", [442, 379, 88, 20], { color: YELLOW }), line(`${now.used}/${now.most}`, [525, 379, 40, 20], { color: CYAN }), press("Tăng", [563, 377, 46, 26], "main", () => this.more(), 14));
  }
  private cost(gold: number): HTMLElement {
    const words = line("", [316, 379, 126, 20], { color: CYAN });
    words.append("Đổi thẻ bài cần ", make("b", "cards-cost", String(gold)), " vàng");
    return words;
  }
  private card(data: CardData, { hand }: Cards, index: number): HTMLElement {
    const face = hand[index];
    const button = Object.assign(make("button", this.fresh[index] ? "card fresh" : "card", Object.assign(make("img"), { src: `/art/icons/${face ? data.faces[face - 1]! : data.back}`, alt: "" })),
      { type: "button", ariaLabel: face ? `Lá ${index + 1}: hình ${face}` : `Lá ${index + 1}`, ariaPressed: String(this.marks[index]), disabled: !face || this.isBusy });
    button.addEventListener("click", () => {
      [this.marks, this.fresh] = [this.marks.map((mark, place) => (place === index ? !mark : mark)), NONE];
      this.draw();
    });
    return at(button, 125 + index * 97, 162, 96, 140);
  }
  private run(asked: Promise<Cards>, turned: () => game.Marks): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, asked.then((now) => { [this.fresh, this.marks, this.now] = [turned(), NONE, now]; }), "Chưa làm được.").finally(() => { this.isBusy = false; if (this.box) this.draw(); });
  }
  private swap(): void {
    const { marks } = this;
    const now = this.now!;
    if (!marks.includes(true)) return this.tell("Nhấp chọn thẻ bài cần đổi");
    const go = (): void => this.run(game.swap(this.session, now, marks), () => marks);
    if (now.swapPrice > 0) askBox(this.ui, NAME, `Xác nhận tốn ${now.swapPrice} vàng đổi thẻ bài?`, go); else go();
  }
  private take(): void {
    askBox(this.ui, NAME, "Xác nhận nhận phần thưởng tương ứng của thẻ bài này?", () => this.run(game.take(this.session).then((crystals) => {
      this.tell(`Nhận ${number.format(crystals)} Pha Lê.`);
      return game.readCards(this.session);
    }), () => NONE));
  }
  private more(): void {
    askBox(this.ui, NAME, `Xác nhận tốn ${game.playPrice(this.now!)} vàng tăng 1 lần?`, () => this.run(game.addPlay(this.session).then(() => game.readCards(this.session)), () => NONE));
  }
}
