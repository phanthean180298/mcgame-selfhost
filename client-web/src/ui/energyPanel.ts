/** The window of the natural energy in the places of the original: the formulas of today at the left, twelve elements on a night sky at the right. */
import "./energyPanel.css";
import * as energy from "../game/energy.ts";
import type { Energy } from "../game/energy.ts";
import { numberOf } from "../game/hero.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { button } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { art } from "./starParts.ts";

/** Where each element stands on the sky, 1 to 12. */
const SPOTS = [[129, 24], [235, 56], [58, 89], [290, 134], [132, 144], [4, 185], [207, 199], [341, 226], [75, 241], [174, 285], [276, 285], [28, 319]] as const;
const [WIDE, TALL] = [{ width: 756, height: 506 }, { width: 436, height: 790 }];
const RULES = [
  "Từ cấp 70, bấm một trong 3 nguyên tố đang sáng rồi bấm Thu thập. Mỗi lần nhận 12 điểm Năng Lượng Tự Nhiên.",
  "Thu thập đúng thứ tự của một công thức thì nhận thưởng của hàng đó. Công thức đầu tiên hoàn thành trong ngày được x10 phần thưởng.",
  "Công thức còn ẩn hiện dấu ？. Hoàn thành thì nó tự mở, hoặc bấm Xem để mở bằng vàng.",
  "Chỉ giữ 4 nguyên tố. Thu thập nguyên tố thứ 5 thì nguyên tố đầu tiên mất.",
  "Mỗi ngày có 10 lần làm mới và 12 lần thu thập miễn phí, sau đó dùng vàng. 12 giờ trưa công thức đổi mới và các lượt hồi lại.",
  "Năng Lượng Tự Nhiên dùng để kích hoạt và tiến hóa pet.",
];

export class EnergyPanel {
  private box: HTMLElement | undefined;
  private all: Energy | undefined;
  private chosen = 0;
  private isBusy = false;
  private showsRules = false;
  private records: readonly string[] = [];
  private fresh = false;
  private readonly body = make("div", "energy-box");
  private points = -1;
  private readonly drawSelf = (): void => { if (numberOf(this.session.self, "npPnt") !== this.points) this.draw(); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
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
      const words = `Hoàn thành công thức ${won.formula + 1}: +${number.format(won.points)} điểm${won.isFirst ? " (lần đầu x10)" : ""}`;
      this.records = [words, ...this.records];
      this.tell(`${words}!`);
    } else this.tell(`+${energy.PICK_POINTS} Năng Lượng Tự Nhiên`);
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
    const rows = energy.LENGTHS.map((length, index) => {
      const formula = all.formulas[index]!;
      const isShown = formula.length > 0;
      const done = energy.reached(formula, all.gathered);
      const words = Array.from({ length }, (_, place) => make("span", isShown && place < done ? "done" : "", isShown ? energy.ELEMENTS[formula[place]!]! : "?")).flatMap((one, place) => (place > 0 ? [" + ", one] : [one]));
      const chest = art("energyChest", "png");
      chest.className = isShown ? "" : "dim";
      const points = all.awards[index] ?? 0;
      const row = make("li", "", make("b", "", `${index + 1}.`), make("span", "energy-formula", ...words), hint(make("span", "energy-award", chest, String(points)), `Thưởng ${points} điểm Năng Lượng Tự Nhiên`));
      const cost = energy.lookCost(index);
      if (!isShown) {
        const see = button("Xem", "pay", () => this.pay(cost, "Xem công thức", `Nhìn trộm công thức ${index + 1} sẽ tiêu phí ${cost} vàng, xác nhận?`, async () => {
          const found = await energy.look(this.session, index);
          if (found.length > 0 && this.all) this.learn({ ...this.all, formulas: this.all.formulas.map((one, at) => (at === index ? found : one)) });
        }, "Chưa xem được công thức."));
        see.title = `${cost} vàng`;
        see.disabled = this.isBusy;
        row.append(see);
      }
      return row;
    });
    const kept = make("div", "energy-kept", ...Array.from({ length: energy.KEPT }, (_, place) => {
      const element = all.gathered[place];
      const cell = make("div", element ? "energy-cell" : "energy-cell empty", ...(element ? [art(`element${element}`, "png")] : []));
      cell.title = element ? energy.ELEMENTS[element]! : "Trống";
      if (this.fresh && place === all.gathered.length - 1) cell.classList.add("fresh");
      return cell;
    }));
    const notes = this.records.length > 0 ? this.records.join("\n") : "Hoàn thành công thức bất kỳ đầu tiên trong ngày sẽ x10 phần thưởng!";
    return make("section", "energy-side", make("h3", "", "Công Thức Nguyên Tố hôm nay"), make("ol", "", ...rows), kept, make("p", "energy-soft", "Thu thập nguyên tố thứ 5 thì nguyên tố đầu tiên tự mất"), make("h3", "energy-log", "Kỷ Lục"), make("p", "scroll energy-notes", notes));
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
    const refresh = button("Làm Mới", "main", () => this.pay(again, "Làm Mới", `Làm Mới sẽ tiêu phí ${again} vàng, xác nhận?`, () => energy.refresh(this.session), "Chưa làm mới được."));
    const gather = button("Thu thập", "main", () => {
      if (!chosen) return this.tell("Chọn Nguyên Tố cần thu thập");
      this.pay(take, "Thu thập", `Thu thập sẽ tiêu phí ${take} vàng, xác nhận?`, () => energy.pick(this.session, chosen), "Chưa thu thập được.");
    });
    refresh.disabled = gather.disabled = isBusy;
    const how = button("Cách Chơi", "plain", () => { this.showsRules = !this.showsRules; this.draw(); });
    const sky = make("section", "energy-sky", ...stars, at(hint(make("p", "energy-points", "Năng Lượng Tự Nhiên: ", make("b", "", number.format(this.points))), "Dùng để kích hoạt và tiến hóa pet."), 4, 10, 250), at(how, 322, 8, 82),
      at(refresh, 57, 396, 90), at(gather, 225, 396, 90), at(make("p", "energy-left", again ? `Làm Mới mất: ${again} vàng` : `Miễn phí Làm Mới: ${all.refreshes}/${energy.FREE_REFRESHES}`), 12, 426, 180), at(make("p", "energy-left", take ? `Thu thập tiêu hao: ${take} vàng` : `Miễn phí Thu thập: ${all.picks}/${energy.FREE_PICKS}`), 180, 426, 180));
    if (this.showsRules) sky.append(at(make("ol", "energy-rules well scroll", ...RULES.map((rule) => make("li", "", rule))), 10, 42, 390, 340));
    return sky;
  }
}
