/** "Xủ quẻ" in the places of the original (PetSoulProductPanel): five balls at the bottom, and a tray of fourteen places for what they give. */
import "./petSoulPanel.css";
import { numberOf } from "../game/hero.ts";
import * as oracle from "../game/soulOracle.ts";
import { COLOURS_TO_ASK, DISSOLVES, type SoulData } from "../game/petSoul.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number, soulData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { film, gemTip, namesOf } from "./gemView.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow, tipOf } from "./original.ts";
import { COLOUR_WORDS, dissolveChoice, mayDissolve } from "./petSoulPanel.ts";

const CREAM = "#fffafa";
const SIZE = { width: 900, height: 570 } as const;
const BALLS = [["green", 60], ["blue", 198], ["purple", 335], ["orange", 471], ["red", 605]] as const;
const [IN_ROW, CARD_WIDE, CARD_TALL] = [7, 85, 100];
const NO_CRYSTALS = "Không đủ Pha Lê, tại【Thẻ Bài Pha Lê】sẽ nhận được lượng lớn Pha Lê";
const ONLY_VIP = "Chỉ có VIP mới được sử dụng chức năng【Nhanh】";
const RULES = `1. Người chơi cấp 80 sẽ được Xủ Quẻ;
2. Nhấp vào quả cầu thủy tinh để Xủ Quẻ, nhận Mệnh Hồn, đồng thời còn có cơ hội Quả Cầu Pha Lê Cao Cấp Cấp 1;
3. Mệnh Hồn có 5 loại phẩm chất Trắng, Lục, Lam, Tím, Cam. Phẩm chất càng cao thì sức mạnh càng lớn.
4. Phẩm chất Quả Cầu Pha Lê càng cao thì tỉ lệ nhận Mệnh Hồn Cao Cấp càng cao;
5. Nhấp chọn【Nhận】để bỏ Mệnh Hồn vào túi;
6. Nhấp chọn【Phân giải】để phân giải Mệnh hồn nhận kinh nghiệm, nếu phân giải Mệnh Hồn Tím và Cam còn nhận được Mảnh Vỡ Mệnh Hồn;
7. Nhấp chọn【Mảnh Vỡ Mệnh Hồn】để đổi Mệnh Hồn.`;

export class SoulOraclePanel {
  private box: HTMLElement | undefined;
  private data: SoulData | undefined;
  private upTo = 1;
  private isBusy = false;
  private readonly body = make("div");
  private readonly redraw = (): void => this.draw();
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly doors: { readonly bag: () => void; readonly exchange: () => void }) {}

  open(): void {
    if (numberOf(this.session.self, "level") < oracle.LEAST_LEVEL) return this.tell("Người chơi cấp 80 trở lên mới được Xủ Quẻ");
    this.close();
    this.box = originalWindow("Xủ quẻ", SIZE, () => this.close(), this.body);
    this.box.classList.add("souls", "oracle");
    this.session.selfChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, soulData().then((data) => { this.data = data; this.draw(); }), "Chưa tải được Mệnh Hồn.");
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.session.selfChanged.delete(this.redraw);
  }
  /** One thing at a time, so that two presses cannot draw twice. */
  private run(work: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, work(), failed).finally(() => { this.isBusy = false; });
  }
  private draw(): void {
    const { box, data } = this;
    if (!box || !data) return;
    const { self } = this.session;
    const vip = numberOf(self, "pmLevel");
    const link = (words: string, spot: Spot, done: () => void, tip: string): HTMLElement => { const one = hint(press(words, spot, "stone", done), tip); one.classList.add("soul-link"); return one; };
    const fast = (words: string, left: number, done: () => void): HTMLElement => press(words, [left, 390, 86, 30], "pay", done);
    const balls = BALLS.flatMap(([name, left], index) => {
      const ball = at(make("button", `soul-ball ${name}`), left, 449, 90, 90);
      Object.assign(ball, { type: "button", disabled: !oracle.isLit(self, index + 1), ariaLabel: `Quả cầu ${index + 1}` });
      ball.addEventListener("click", () => this.prey(index + 1));
      return [ball, line(`Cần ${number.format(oracle.COSTS[index]!)} Pha Lê`, [left - 15, 540, 120, 16], { color: "#fff", align: "center" })];
    });
    this.body.replaceChildren(
      line(`Exp Mệnh Hồn: ${number.format(numberOf(self, "soulExp"))}`, [30, 12, 136, 18], { color: CREAM }),
      link(`Mảnh Vỡ Mệnh Hồn: ${number.format(numberOf(self, "soulChip"))}`, [170, 12, 170, 18], () => this.doors.exchange(), "Phân giải Mệnh Hồn Tím và Vàng sẽ nhận được Mảnh Vỡ Mệnh Hồn và kinh nghiệm Mệnh Hồn"),
      link("Quy tắc", [800, 12, 60, 18], () => { const words = make("p", "soul-rules", RULES); tipOf(box, words, undefined, () => tipOf(box, undefined)); }, "Quy tắc"),
      hint(line(`Pha lê: ${number.format(numberOf(self, "soulPnt"))}`, [30, 402, 170, 18], { color: CREAM }), "Sử dụng【Thẻ Bài Pha Lê】để nhận lượng lớn Pha Lê"),
      ...[...oracle.drawnOf(self)].map(([place, id], index) => this.card(place, id, index, data)),
      line("Phân giải nhanh", [636, 362, 100, 18], { color: CREAM, align: "right" }), line(DISSOLVES[this.upTo]![0], [740, 362, 34, 18], { color: COLOUR_WORDS[this.upTo]!, align: "center" }),
      at(dissolveChoice(this.upTo, vip, this.tell, () => box, (index) => { this.upTo = index; this.draw(); }), 776, 362, 16, 18), line("trở xuống", [797, 362, 73, 18], { color: CREAM }),
      fast("X.quẻ nhanh", 564, () => { if (vip > 0) this.prey(oracle.litOf(self), "fast"); else this.tell(ONLY_VIP); }),
      fast("Nhận nhanh", 674, () => { if (vip <= 0) return this.tell(ONLY_VIP); if (oracle.drawnOf(self).size) this.run(() => oracle.keepAll(this.session), "Chưa nhận được."); }),
      fast("Ph.giải nhanh", 784, () => { if (mayDissolve(this.upTo, vip, this.tell) && oracle.drawnOf(self).size) this.run(() => oracle.dissolveAllDrawn(this.session, DISSOLVES[this.upTo]![1]), "Chưa phân giải được."); }),
      ...balls,
      hint(press("Xủ quẻ cao cấp", [550, 424, 104, 24], "pay", () => this.preyHigh(vip)), `Cần ${oracle.HIGH_GOLD} vàng để Xủ Quẻ Cao Cấp, nhận được 1 Mệnh Hồn phẩm chất cao cấp (Chức năng dành cho VIP)`),
      this.back());
  }
  private back(): HTMLElement {
    const back = at(make("button", "soul-ball back"), 792, 462, 78, 78);
    Object.assign(back, { type: "button", ariaLabel: "Túi Mệnh Hồn" });
    back.addEventListener("click", () => { this.close(); this.doors.bag(); });
    return hint(back, "Túi Mệnh Hồn");
  }
  private card(place: number, id: number, index: number, data: SoulData): HTMLElement {
    const row = data.rows[id];
    const [left, top] = [70 + (index % IN_ROW) * 115, 55 + Math.floor(index / IN_ROW) * 110];
    if (!row) return at(make("div", "soul-card"), left, top, CARD_WIDE, CARD_TALL);
    const [name, level] = namesOf(row, CARD_WIDE);
    name!.style.top = "47px";
    level!.style.top = "60px";
    const picture = at(film(row), 10, 2);
    const link = (words: string, spot: Spot, done: () => void): HTMLElement => { const one = press(words, spot, "stone", done, 12); one.classList.add("soul-link"); return one; };
    const dissolve = (): void => this.run(() => oracle.dissolveDrawn(this.session, place), "Chưa phân giải được.");
    const card = at(make("div", "soul-card", picture, name!, level!,
      ...(row.colour < 0 ? [] : [link("Nhận", [4, 78, 38, 17], () => this.run(() => oracle.keep(this.session, place), "Chưa nhận được."))]),
      link("Giải", [44, 78, 36, 17], () => (row.colour >= COLOURS_TO_ASK ? askBox(this.ui, "Phân giải", `Xác nhận phân giải ${row.name}？`, "Phân giải", dissolve) : dissolve()))), left, top, CARD_WIDE, CARD_TALL);
    return hint(card, () => gemTip(row, id, data));
  }
  private prey(ball: number, mode: "once" | "fast" = "once"): void {
    const { self } = this.session;
    if (numberOf(self, "soulPnt") < oracle.COSTS[ball - 1]!) return this.tell(NO_CRYSTALS);
    if (oracle.drawnOf(self).size >= oracle.TRAY) return this.tell("Không thể xủ quẻ");
    this.run(() => oracle.draw(this.session, ball, mode), "Chưa xủ quẻ được.");
  }
  private preyHigh(vip: number): void {
    if (oracle.drawnOf(this.session.self).size >= oracle.TRAY) return this.tell("Không thể xủ quẻ");
    if (vip <= 0) return this.tell("Chỉ có VIP mới được【Xủ Quẻ Cao Cấp】");
    askBox(this.ui, "Xủ quẻ cao cấp", `Xác nhận tốn ${oracle.HIGH_GOLD} vàng Xủ quẻ cao cấp?`, "Xủ quẻ", () => this.run(() => oracle.draw(this.session, oracle.HIGH_DRAW, "high"), "Chưa xủ quẻ được."));
  }
}
