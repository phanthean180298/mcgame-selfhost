/** "Đặc quyền VIP" in the places of the original (PmPanel): the cards, how far the level is, and what this level gives. Its help (PmInfoPanel) is a window of its own. */
import "./vipPanel.css";
import type { Session } from "../game/session.ts";
import { askWords, CARDS, LEVELS, readVip, RightKind, rightsAt, shareOf, STEPS, takenOf, usedNow, vipOf, whyNotBuy, wordsAt, type Right, type Vip, type VipData } from "../game/vip.ts";
import { portraitOf } from "../world/look.ts";
import { askBox, attempt } from "./ask.ts";
import { number, vipData } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { table, tabRow } from "./tables.ts";

const [BAR_LEFT, BAR_WIDTH] = [94, 372];
const SIGNS = [["rich", "T.Sản", "K.Phiếu"], ["care", "T.Thuật", "Tăng tốc"], ["power", "S.Mạnh", "Th.Tính"]] as const;
const picture = (name: string, look = ""): HTMLImageElement => Object.assign(make("img", look), { src: `/art/vip/${name}.svg`, alt: "" });

export class VipPanel {
  private box: HTMLElement | undefined;
  private guide: HTMLElement | undefined;
  private vip: Vip = vipOf({});
  private data: VipData = { rights: [], rules: "" };
  /** Whose rights are listed while no card runs. */
  private shown = 1;
  private readonly body = make("div");
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly portrait: string, private readonly opens: Readonly<Record<number, () => void>>, private readonly tell: (words: string) => void) {
    session.listen("onBuyPm", (value) => { this.vip = vipOf(value, this.vip); this.draw(); });
    session.listen("flushProcesFlag", (value) => { const one = value as { readonly index?: number }; this.vip = { ...this.vip, taken: { ...this.vip.taken, [String(one.index)]: takenOf(value) } }; this.draw(); });
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, Promise.all([vipData(), readVip(this.session)]).then(([data, vip]) => { [this.data, this.vip] = [data, vip]; this.open(); }), "Chưa mở được Đặc quyền VIP.");
  }
  private open(): void {
    if (this.box) return;
    this.shown = 1;
    this.box = originalWindow("Đặc quyền VIP", { width: 500, height: 340 }, () => this.close(), at(this.body, 0, 0));
    this.box.classList.add("vip");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    if (!this.box) return;
    const { vip } = this;
    const isOn = vip.level > 0;
    const level = isOn ? vip.level : this.shown;
    const name = String(this.session.self.name ?? "");
    const title = line(isOn ? `Thành viên ${LEVELS[level - 1]!.name}: ${name}` : `Thành viên VIP: ${name}`, [91, 45, 282, 23], isOn ? { size: 14, color: LEVELS[level - 1]!.color } : { size: 14 });
    const bar = hint(at(make("div", "vip-bar", Object.assign(make("i"), { style: `width:${100 * shareOf(vip.experience)}%` })), BAR_LEFT, 90, BAR_WIDTH, 13), `Kinh nghiệm VIP: ${number.format(vip.experience)}`);
    const until = isOn ? `Dừng đến ${new Date(vip.until).toLocaleString("vi-VN")}` : `Mở VIP ${LEVELS[level - 1]!.name}`;
    this.body.replaceChildren(at(make("div", "well"), 10, 39, 480, 285), at(Object.assign(make("img", "vip-face"), { src: portraitOf(this.portrait) ?? "", alt: "" }), 24, 48, 49, 49), title, press("Giới thiệu", [381, 45, 84, 23], "plain", () => this.help()),
      ...STEPS.map((least, index) => hint(at(picture(`level${index + 1}`, index < vip.level ? "" : "off"), BAR_LEFT - 12 + index * (BAR_WIDTH / (STEPS.length - 1)), 66, 24, 24), `VIP ${LEVELS[index]!.name}: từ ${number.format(least)} kinh nghiệm`)), bar,
      ...CARDS.flatMap((card, index) => this.card(card, 22 + index * 151)),
      at(make("div", "well"), 19, 175, 460, 142), line(until, [31, 180, 430, 20], { size: 13, color: isOn ? "#7dff7a" : LEVELS[level - 1]!.color }),
      at(make("ol", "scroll vip-rights", ...rightsAt(this.data.rights, level).map((right) => this.right(right, level))), 29, 202, 440, 108));
  }
  private card(card: (typeof CARDS)[number], left: number): readonly HTMLElement[] {
    const well = at(make("div", "well vip-card"), left, 107, 146, 64);
    if (this.vip.level <= 0) {
      well.classList.toggle("chosen", this.shown === card.card);
      well.addEventListener("click", () => { this.shown = card.card; this.draw(); });
    }
    return [well, at(picture(`card${card.card}`, "vip-look"), left + 18, 123, 32, 32), line(card.name, [left + 60, 111, 84, 18], { color: LEVELS[card.card - 1]!.color, align: "center" }),
      at(make("i", "vip-gold"), left + 66, 130, 15, 15), line(number.format(card.gold), [left + 84, 128, 56, 18]), press("Mua", [left + 74, 147, 57, 20], "main", () => this.buy(card))];
  }
  private buy(card: (typeof CARDS)[number]): void {
    const why = whyNotBuy(this.vip, card.card) || (Number(this.session.self.gold ?? 0) < card.gold ? "Không đủ vàng." : "");
    if (why) return this.tell(why);
    askBox(this.ui, "Đặc quyền VIP", askWords(this.vip, card), "Đồng ý", () => this.session.sendOnly("buyPm", card.card));
  }
  private right(right: Right, level: number): HTMLElement {
    const row = make("li", "", make("span", "", wordsAt(right, level)));
    const act = this.vip.level > 0 ? this.act(right) : undefined;
    if (act) row.append(act);
    return row;
  }
  private act(right: Right): HTMLElement | undefined {
    const { vip } = this;
    const link = (words: string, isDone: boolean, fn: () => void): HTMLElement => { const one = Object.assign(make("button", "vip-act", words), { type: "button", disabled: isDone }); one.addEventListener("click", fn); return one; };
    const take = (): void => this.session.sendOnly("doPmOperation", String(right.id));
    if (right.kind === RightKind.opens) return link("Mở", false, this.opens[right.id] ?? (() => this.tell("Chức năng này chưa có trong bản mới.")));
    if (right.kind === RightKind.catchesUp) return link(vip.canCatchUp ? "Nhận" : "Đã nhận", !vip.canCatchUp, () => { this.vip = { ...this.vip, canCatchUp: false }; take(); this.draw(); });
    if (right.kind !== RightKind.taken) return undefined;
    const used = usedNow(right, vip, new Date());
    return used >= right.times ? link("Đã nhận", true, () => undefined) : link(`Nhận (${used}/${right.times})`, false, take);
  }
  private help(): void {
    if (this.guide) return this.shut();
    const body = make("div");
    const rules = (): readonly HTMLElement[] => [...SIGNS.flatMap(([sign, one, two], index) => [at(make("div", "well"), 30 + 175 * index, 78, 171, 64), at(picture(sign), 45 + 175 * index, 82, 54, 55), line(one, [107 + 175 * index, 88, 80, 20], { size: 14, color: "#ffdf71" }), line(two, [107 + 175 * index, 110, 80, 20], { size: 14 })]), at(make("p", "scroll vip-rules", this.data.rules), 30, 148, 525, 164)];
    const levels = (): readonly HTMLElement[] => [at(make("div", "scroll vip-table", table(["Đặc quyền", ...LEVELS.map(({ name }) => name)], this.data.rights.map(({ short, marks }) => make("tr", "", make("td", "", short), ...marks.map((mark) => make("td", mark === "×" ? "off" : "", mark)))))), 26, 78, 533, 234)];
    const pages = [rules, levels] as const;
    const show = (index: number): void => body.replaceChildren(...pages[index]!());
    this.guide = originalWindow("Đặc quyền VIP", { width: 585, height: 340 }, () => this.shut(), at(make("div", "well"), 10, 72, 565, 250), tabsAt(tabRow("Đặc quyền VIP", [{ name: "Quy tắc" }, { name: "Đặc quyền cấp độ" }], show), 30, 49, [120, 120]), at(body, 0, 0));
    this.guide.classList.add("vip");
    show(0);
    showWindow(this.ui, this.guide);
  }
  private shut(): void {
    dropWindow(this.guide);
    this.guide = undefined;
  }
}
