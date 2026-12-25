/** The window of the natural energy in the places of the original: the formulas of today at the left, twelve elements on a night sky at the right. */
import "./energyPanel.css";
import * as energy from "../game/energy.ts";
import type { Energy } from "../game/energy.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button, panel } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { art } from "./starParts.ts";

/** Where each element stands on the sky, 1 to 12. */
const SPOTS = [[129, 24], [235, 56], [58, 89], [290, 134], [132, 144], [4, 185], [207, 199], [341, 226], [75, 241], [174, 285], [276, 285], [28, 319]] as const;
const [WIDE, TALL] = [{ width: 756, height: 515 }, { width: 436, height: 950 }];
/** The chest and the button of each formula stand behind its words. */
const CHESTS = [125, 125, 163, 163, 205, 205] as const;
const ROW = 22;
const RULES = [
  "1、Người chơi cấp 70 có thể mở bảng Năng Lượng Tự Nhiên.",
  "2、Khi các nguyên tố sáng lên, người chơi có thể chọn lấy 1 nguyên tố để thu thập sao cho phải đúng với công thức tổ hợp nguyên tố hiển thị ở khung bên phải (Mỗi lần thu thập cố định nhận được 1 lượng Năng Lượng Tự Nhiên). Khi nguyên tố thu thập được khớp với công thức tổ hợp nguyên tố thì nguyên tố thu thập được sẽ tự biến mất, đồng thời người chơi sẽ nhận được phần thưởng tương ứng. Lần đầu hoàn thành sẽ nhận được x10 phần thưởng, sau đó công thức nguyên tố tiếp theo cũng sẽ được mở. Những công thức tổ hợp nguyên tố nào đã công khai, chỉ cần thu thập nguyên tố trùng khớp với công thức này, người chơi sẽ nhận được phần thưởng tương ứng. Số lần tham gia mỗi ngày không giới hạn.",
  "3、Mỗi lần thu thập xong, 3 nguyên tố khác sẽ tự sáng đèn ngẫu nhiên. Nếu trong số đó không có nguyên tố muốn chọn, người chơi có thể nhấn chọn Làm Mới để xuất hiện 3 nguyên tố ngẫu nhiên khác.",
  "4、12h trưa mỗi ngày sẽ làm mới công thức nguyên tố. Công thức sau khi được làm mới sẽ không hiển thị (có thể dùng Vàng để Nhìn Trộm), đồng thời số nguyên tố thu thập được cũng mất, số lần làm mới và thu thập được hồi phục. Tuy nhiên 3 Nguyên Tố sáng đèn không được làm mới.",
  "5、Cứ mỗi chu kỳ (tính từ 12h trưa hôm nay đến 12h trưa ngày mai) sẽ có 10 lượt làm mới và 12 lượt thu thập miễn phí. Muốn có thêm lượt phải sử dụng vàng để mua. Số lần mua không giới hạn.",
];

export class EnergyPanel {
  private box: HTMLElement | undefined;
  private all: Energy | undefined;
  private chosen = 0;
  private isBusy = false;
  private records: readonly string[] = [];
  private fresh = false;
  private readonly body = make("div", "energy-box");
  private points = -1;
  private readonly drawSelf = (): void => { if (numberOf(this.session.self, "npPnt") !== this.points) this.draw(); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly book: () => void) {
    session.listen("onGetAstrologicData", (data) => { this.learn(energy.energyOf(data)); this.show(); });
    session.listen("onAstrologicStarsRefresh", (left, lit) => { if (this.all) { this.chosen = 0; this.learn(energy.withLit(this.all, left, lit)); } });
    session.listen("onPickStar", (news) => this.picked(news));
  }
  toggle(): void {
    if (this.box) return this.close();
    if (numberOf(this.session.self, "level") < energy.LEAST_LEVEL) return this.tell(`Cấp ${energy.LEAST_LEVEL} trở lên mới mở được Năng Lượng Tự Nhiên.`);
    void attempt(this.session, this.tell, energy.askEnergy(this.session), "Chưa mở được Năng Lượng Tự Nhiên.");
  }
  private show(): void {
    if (this.box) return;
    const isTall = innerWidth < innerHeight && innerWidth < WIDE.width;
    this.body.classList.toggle("tall", isTall);
    this.box = originalWindow("Năng Lượng Tự Nhiên", isTall ? TALL : WIDE, () => this.close(), this.body);
    this.session.selfChanged.add(this.drawSelf);
    this.draw();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.session.selfChanged.delete(this.drawSelf);
    dropWindow(this.box);
    this.box = undefined;
    this.chosen = 0;
  }
  private learn(next: Energy): void { this.all = next; this.draw(); }
  private picked(news: Parameters<typeof energy.afterPick>[1]): void {
    if (!this.all) return;
    const { energy: next, won } = energy.afterPick(this.all, news);
    this.chosen = 0;
    this.fresh = next.gathered.length > 0;
    if (won) {
      const words = `${String(this.session.self.name ?? "")} đã hoàn thành Công Thức Nguyên Tố hàng ${won.formula + 1}, thật là may mắn!`;
      this.records = [words, ...this.records];
      this.tell(`Nhận: ${number.format(won.points)} Năng Lượng Tự Nhiên`);
    } else this.tell(`Nhận: ${energy.PICK_POINTS} Năng Lượng Tự Nhiên`);
    this.learn(next);
    this.fresh = false;
  }
  private act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, asked(), failed).finally(() => { this.isBusy = false; this.draw(); });
  }
  /** Asks first when it costs gold. */
  private pay(gold: number, title: string, words: string, asked: () => Promise<unknown>, failed: string): void {
    if (gold === 0) return this.act(asked, failed);
    if (numberOf(this.session.self, "gold") < gold) return this.tell("Không đủ vàng!");
    askBox(this.ui, title, words, title, () => this.act(asked, failed));
  }

  private draw(): void {
    const { all } = this;
    if (!this.box || !all) return;
    this.points = numberOf(this.session.self, "npPnt");
    this.body.replaceChildren(this.side(all), this.sky(all));
  }
  private side(all: Energy): HTMLElement {
    const rows = energy.LENGTHS.flatMap((length, index) => {
      const formula = all.formulas[index]!;
      const isShown = formula.length > 0;
      const done = energy.reached(formula, all.gathered);
      const words = Array.from({ length }, (_, place) => make("span", isShown && place < done ? "done" : "", isShown ? energy.ELEMENTS[formula[place]!]! : "？")).flatMap((one, place) => (place > 0 ? [" + ", one] : [one]));
      const [x, y] = [CHESTS[index]!, 35 + ROW * index];
      const chest = art("energyChest", "png");
      chest.className = isShown ? "" : "dim";
      const row = [at(make("p", "energy-formula", `${index + 1}、`, ...words, " ="), 12, y + 6), at(hint(make("span", "", chest), `Thưởng ${all.awards[index] ?? 0} điểm Năng Lượng Tự Nhiên`), x, y, 30, 30)];
      if (isShown) return row;
      const cost = energy.lookCost(index);
      const see = button("Xem", "pay", () => this.pay(cost, "Xem", `Nhìn Trộm công thức sẽ tiêu phí ${cost} vàng, Xác nhận?`, async () => {
        const found = await energy.look(this.session, index);
        if (found.length > 0 && this.all) this.learn({ ...this.all, formulas: this.all.formulas.map((one, place) => (place === index ? found : one)) });
      }, "Chưa xem được công thức."));
      see.disabled = this.isBusy;
      return [...row, at(see, x + 33, y + 3, 35, 23)];
    });
    const kept = all.gathered.slice(0, energy.KEPT).map((element, place) => {
      const cell = make("div", "", art(`element${element}`, "png"));
      cell.title = energy.ELEMENTS[element]!;
      if (this.fresh && place === all.gathered.length - 1) cell.classList.add("fresh");
      return at(cell, [16, 81, 146, 211][place]!, 194, 60, 60);
    });
    return make("section", "energy-side", at(make("h3", "", "Công Thức Nguyên Tố hôm nay"), 16, 15), ...rows, at(make("p", "energy-hint", "Hoàn thành c.thức bất kỳ đầu tiên sẽ x10 ph.thưởng!"), 6, 173), ...kept,
      at(make("p", "energy-hint", "Thu thập Ng.Tố 5 thì Ng.Tố 1 sẽ tự mất"), 21, 256), at(make("h3", "", "Kỷ Lục"), 87, 288), at(make("p", "scroll energy-notes", this.records.join("\n")), 16, 317, 245, 128));
  }
  private sky(all: Energy): HTMLElement {
    const { chosen, isBusy } = this;
    const stars = all.lit.map((element) => {
      const [x, y] = SPOTS[element - 1] ?? [0, 0];
      const isChosen = element === chosen;
      const name = energy.ELEMENTS[element]!;
      const star = make("button", "energy-star", art(isChosen ? `chosen${element}` : `element${element}`, "png"));
      Object.assign(star, { type: "button", ariaLabel: `Nguyên tố ${name}`, ariaPressed: String(isChosen) });
      star.addEventListener("click", () => { this.chosen = element; this.draw(); });
      return at(star, x, y, 60, 60);
    });
    const [again, take] = [energy.refreshCost(all), energy.pickCost(all)];
    const refresh = button("Làm Mới", "pay", () => this.pay(again, "Làm Mới", `Làm Mới sẽ tiêu phí ${again} vàng, Xác nhận?`, () => energy.refresh(this.session), "Chưa làm mới được."));
    const gather = button("Thu thập", "plain", () => {
      if (!chosen) return this.tell("Chọn Nguyên Tố cần thu thập");
      this.pay(take, "Thu thập", `Thu thập sẽ tiêu phí ${take} vàng, Xác nhận?`, () => energy.pick(this.session, chosen), "Chưa thu thập được.");
    });
    refresh.disabled = gather.disabled = isBusy;
    const link = (words: string, press: () => void): HTMLButtonElement => { const one = Object.assign(make("button", "energy-link", words), { type: "button" } as const); one.addEventListener("click", press); return one; };
    const about = "Năng Lượng Tự Nhiên dùng để kích hoạt tiến hóa Pet và tiến hóa pet, mở bảng 【Sách Tiến Hóa】để thao tác.";
    return make("section", "energy-sky", ...stars, at(hint(make("p", "energy-total", "Năng Lượng Tự Nhiên:"), about), -24, 19), at(hint(make("b", "energy-points", number.format(this.points)), about), 111, 19), at(link("Dùng", this.book), -24, 37, 78, 22),
      at(link("Cách Chơi", () => this.explain()), 327, 14, 77, 17), at(make("p", "energy-hint", "Thu thập nguyên tố theo công thức thứ tự sẽ nhận thưởng, cứ 12h trưa mỗi ngày sẽ làm mới công thức"), 15, 373, 390), at(refresh, 57, 395, 84, 26), at(gather, 225, 395, 84, 26),
      at(make("p", "energy-left", again ? `Làm Mới mất: ${again} vàng` : `Miễn phí Làm Mới: ${all.refreshes}/${energy.FREE_REFRESHES}`), 39, 427), at(make("p", "energy-left", take ? `Thu thập sẽ Tiêu hao:${take} vàng` : `Miễn phí Thu thập: ${all.picks}/${energy.FREE_PICKS}`), 206, 427));
  }
  private explain(): void {
    this.ui.querySelector(":scope > .question")?.remove();
    const away = (): void => { box.remove(); };
    const box = panel("Cách Chơi", away, make("div", "scroll energy-rules", ...RULES.map((rule) => make("p", "", rule))), make("div", "row", button("Đồng ý", "main", away)));
    box.classList.add("question");
    this.ui.append(box);
    box.querySelector<HTMLButtonElement>(".btn")?.focus();
  }
}
