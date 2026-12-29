/** "Khế Ước", the third page of evolution in the places of the original (PetEvolutionPanel): four vessels that fill up, and what the chosen one gives. */
import { numberOf } from "../game/hero.ts";
import * as game from "../game/petFeather.ts";
import type { Contract, FeatherData } from "../game/petFeather.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { carried } from "./featherPage.ts";
import { at } from "./original.ts";

const SPOTS: Readonly<Record<string, readonly [left: number, top: number]>> = { hp: [110, 95], speed: [110, 235], physics: [40, 165], magic: [180, 165] };
/** Column and row of a contract in the summary. */
const SUMS: Readonly<Record<string, readonly [left: number, top: number]>> = { hp: [60, 360], physics: [60, 377], speed: [148, 360], magic: [148, 377] };
const [YELLOW, CYAN]: readonly [string, string] = ["#ffff00", "#00ffff"] as const;
const [LARGE, SMALL, FULL] = [140, 70, 100] as const;
/** Where the liquid begins and the wave floats when a vessel is so many percent full, as the film of the original moves them. */
const liquidTop = (percent: number): number => 146 - 1.394 * Math.max(1, percent);
const waveTop = (percent: number): number => 100.5 - 1.404 * Math.max(1, percent);
/** Where the right half begins, and how wide it is. */
export const CONTRACT_RIGHT = [275, 245] as const;

function vessel(percent: number, words: string, size: number): HTMLElement {
  const part = (name: string): HTMLImageElement => Object.assign(make("img", name), { src: `/art/contract/${name}.svg`, alt: "" });
  const [liquid, wave] = [part("liquid"), part("wave")];
  liquid.style.clipPath = `inset(${liquidTop(percent)}px 0 0)`;
  wave.style.transform = `translateY(${waveTop(percent)}px)`;
  const inside = make("span", "vessel", liquid, make("span", "waves", wave), part("glass"));
  inside.style.transform = `scale(${size / LARGE})`;
  return make("span", "vessel-place", inside, make("b", size === LARGE ? "large" : "", words));
}

export class ContractPage {
  readonly left = make("div");
  readonly right = make("div");
  private chosen: Contract = game.CONTRACTS[0]!;
  private buys = false;
  private isBusy = false;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly data: FeatherData, isShown: () => boolean) {
    session.listen("onEnsureBuyContract", (gold) => { if (isShown()) this.askGold(Number(gold) || 0); });
  }

  draw(): void {
    this.left.replaceChildren(...this.vessels());
    this.right.replaceChildren(...this.about());
  }
  private words(one: Contract, level: number): string {
    return `${one.gives}+${game.percentOf(one, level, numberOf(this.session.self, "classId"), this.data).toFixed(2)}%`;
  }
  private vessels(): readonly HTMLElement[] {
    const { self } = this.session;
    const all = game.CONTRACTS.map((one) => {
      const level = game.levelOf(self, one);
      const [left, top] = SPOTS[one.key]!;
      const place = at(make("button", "contract-kind", vessel(Math.floor((FULL * level) / game.TOP_CONTRACT), `${one.name}\nlv ${level}`, SMALL)), left, top, SMALL, SMALL);
      Object.assign(place, { type: "button", ariaPressed: String(one === this.chosen) });
      place.addEventListener("click", () => { this.chosen = one; this.draw(); });
      return place;
    });
    const seal = at(Object.assign(make("img"), { src: `/art/${this.data.seal}`, alt: "" }), 27, 82, 235, 235);
    return [at(make("div", "well"), 20, 70, 250, 345), seal, ...all, at(make("div", "well"), 30, 330, 230, 75), line("Tổng quan thuộc tính", [30, 340, 230, 18], { align: "center", color: YELLOW }),
      ...game.CONTRACTS.map((one) => line(this.words(one, game.levelOf(self, one)), [...SUMS[one.key]!, 88, 18]))];
  }
  private about(): readonly HTMLElement[] {
    const { chosen, data: { contract }, session: { self } } = this;
    const level = game.levelOf(self, chosen);
    const next = contract[level];
    const need = (next ?? contract.at(-1))?.exp ?? 0;
    const exp = next ? game.expOf(self, chosen) : need;
    const buttons = [press("Tăng", [330, 378, 50, 23], "plain", () => this.raise(false)), press("Thăng 10 lần", [390, 378, 80, 23], "plain", () => this.raise(true)),
      autoPress([473, 378, 44, 23], !next, () => ({ session: this.session, tell: this.tell, over: this.right, name: `Khế Ước ${chosen.name}`, rise: { kind: "contract", target: chosen.type }, changed: (news) => { game.learnContract(this.session, chosen, news); this.draw(); } }))];
    for (const one of buttons) one.disabled ||= this.isBusy;
    return [at(make("div", "well"), 275, 70, 245, 345), line(`Đá Khế Ước có：${carried(this.session, game.CONTRACT_STONE)}`, [285, 80, 225, 18], { color: YELLOW }),
      line(`${chosen.name} Cấp độ Khế ước ${level}`, [275, 105, 245, 18], { align: "center", color: YELLOW }),
      at(vessel(need > 0 ? Math.min(FULL, Math.floor((FULL * exp) / need)) : 0, `${exp}/${need}`, LARGE), 328, 130, LARGE, LARGE),
      line("Thuộc tính hiện tại", [275, 285, 125, 18], { align: "center", color: YELLOW }), line(level > 0 ? this.words(chosen, level) : "Không", [275, 302, 125, 18], { align: "center" }),
      at(make("i", "contract-arrow"), 390, 295, 15, 15),
      line("Thuộc tính cấp kế", [395, 285, 126, 18], { align: "center", color: YELLOW }), line(next ? this.words(chosen, level + 1) : "Đã MAX", [395, 302, 126, 18], { align: "center" }),
      ...(next ? [line(`Đá Khế Ước cần ${next.stones}`, [275, 330, 245, 18], { align: "center", color: CYAN })] : []),
      box("Không đủ Đá Khế Ước tự động mua", [288, 355, 225, 18], this.buys, () => { this.buys = !this.buys; this.draw(); }), ...buttons];
  }

  private raise(isTen: boolean): void {
    const { chosen, session, buys } = this;
    if (game.levelOf(session.self, chosen) >= game.TOP_CONTRACT) return this.tell("Đã đạt cấp cao nhất, không thể tăng tiếp");
    if (!isTen) return this.act(() => game.strengthen(session, chosen, buys));
    const go = (): void => this.act(() => game.strengthenTen(session, chosen, buys));
    if (!buys) return go();
    askBox(this.ui, "Khế Ước", "Trong quá trình thăng cấp nếu không đủ vật phẩm thì sẽ tự động trừ vàng, xác nhận tiếp tục?", go);
  }
  private askGold(gold: number): void {
    const { chosen } = this;
    askBox(this.ui, "Khế Ước", `Để tăng cần ${number.format(gold)} vàng, xác nhận tiếp tục?`, () => this.act(() => game.strengthenBought(this.session, chosen)));
  }
  private act(ask: () => Promise<void>): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.draw();
    void attempt(this.session, this.tell, ask(), "Chưa tăng được Khế Ước.").finally(() => { this.isBusy = false; this.draw(); });
  }
}
