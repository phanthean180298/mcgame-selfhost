/** "Đặc quyền VIP" in the places of the original (PmPanel): the cards, how far the level is, and what this level gives. Its help (PmInfoPanel) is a window of its own. */
import "./vipPanel.css";
import type { Session } from "../game/session.ts";
import { askWords, CARDS, LEVELS, readVip, RightKind, rightsAt, shareOf, STEPS, takenOf, usedNow, vipOf, whyNotBuy, wordsAt, type Right, type Vip, type VipData } from "../game/vip.ts";
import { portraitOf } from "../world/look.ts";
import { askBox, attempt } from "./ask.ts";
import { vipData } from "./data.ts";
import { make } from "./dom.ts";
import { coloured } from "./colouredWords.ts";
import { line, lines, press, tabsAt, told } from "./exact.ts";
import { Grid, type Head } from "./grid.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

/** Where the badge of each level stands over the bar. */
const BADGES = [85.5, 130, 177, 222, 270, 315, 362, 409, 455] as const;
const CARD_WIDTH = 151;
const HEADS: readonly Head[] = [["Đặc quyền chức năng", 141.9], ...LEVELS.map(({ name }): Head => [name, 41.2])];
const [GREEN, RED] = ["#00ff00", "#ff0000"];
const clock = (time: number): string => { const at = new Date(time); return `${at.getFullYear()}/${at.getMonth() + 1}/${at.getDate()} ${at.getHours()}:${at.getMinutes()}:${at.getSeconds()}`; };
const SIGNS = [["rich", "T.Sản", "K.Phiếu"], ["care", "T.Thuật", "Tăng tốc"], ["power", "S.Mạnh", "Th.Tính"]] as const;
const SIGN_WIDTH = 169;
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
    const title = lines(`Thành viên ${isOn ? LEVELS[level - 1]!.words : "VIP"}:${name}`, [91, 45, 282, 23]);
    title.classList.add("vip-name");
    const full = Object.assign(make("i"), { style: `clip-path:inset(0 ${100 - 100 * shareOf(vip.experience)}% 0 0)` });
    const bar = hint(at(make("div", `vip-bar${isOn ? "" : " off"}`, full), 94, 90, 372, 15), String(vip.experience));
    const until = isOn ? `Dừng đến {${GREEN}|${clock(vip.until)}}` : `Mở ${LEVELS[level - 1]!.words}`;
    const head = lines(until, [34, 185, 350, 27]);
    head.classList.add("vip-until");
    this.body.replaceChildren(at(make("div", "area"), 10, 39, 480, 285), at(Object.assign(make("img", "vip-face"), { src: portraitOf(this.portrait) ?? "", alt: "" }), 24, 52, 49, 47), title, press("Giới thiệu", [381, 45, 84, 23], "plain", () => this.help()),
      ...STEPS.map((least, index) => hint(at(picture(`level${index + 1}`, index < vip.level ? "" : "off"), BADGES[index]!, 67, 26, 22), String(least))), bar,
      ...CARDS.flatMap((card, index) => this.card(card, 22 + index * CARD_WIDTH)), at(make("div", "area"), 19, 175, 460, 140), head,
      at(make("ol", "scroll vip-rights", ...rightsAt(this.data.rights, level).map((right, index) => this.right(right, level, index + 1))), 29, 213, 436, 91));
  }
  private card(card: (typeof CARDS)[number], left: number): readonly HTMLElement[] {
    const well = at(make("div", "plate vip-card"), left, 107, 150, 66);
    /** A press tells what the card gives, as long as none was ever bought. */
    if (this.vip.level <= 0) {
      well.classList.add("open");
      well.addEventListener("click", () => { this.shown = card.card; this.draw(); });
    }
    return [well, at(picture(`card${card.card}`, "vip-look"), left + 18, 125, 32, 32), line(card.name, [left + 66, 117, 83, 18], { color: card.color }),
      at(make("i", "vip-gold"), left + 61, 133, 16, 16), line(String(card.gold), [left + 78, 131, 70, 18], { size: 11 }), press("Mua", [left + 85, 147, 57, 20], "plain", () => this.buy(card))];
  }
  private buy(card: (typeof CARDS)[number]): void {
    const why = whyNotBuy(this.vip, card.card) || (Number(this.session.self.gold ?? 0) < card.gold ? "Không đủ vàng." : "");
    if (why) return this.tell(why);
    askBox(this.ui, "Đặc quyền VIP", coloured(askWords(this.vip, card)), () => this.session.sendOnly("buyPm", card.card));
  }
  private right(right: Right, level: number, order: number): HTMLElement {
    const row = make("li", "", make("span", "", `${order}: ${wordsAt(right, level)}`));
    const act = this.vip.level > 0 ? this.act(right) : undefined;
    if (act) row.append(act);
    return row;
  }
  private act(right: Right): HTMLElement | undefined {
    const { vip } = this;
    const link = (words: string, isDone: boolean, fn: () => void): HTMLElement => { const one = Object.assign(make("button", "vip-act", words), { type: "button", disabled: isDone });
one.style.color = isDone ? RED : GREEN; one.addEventListener("click", fn); return one; };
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
    const rules = (): readonly HTMLElement[] => [...SIGNS.flatMap(([sign, one, two], index) => [at(make("div", "area"), 30 + SIGN_WIDTH * index, 73, SIGN_WIDTH, 68), at(picture(sign), 45 + SIGN_WIDTH * index, 79, 54, 55), line(one, [107 + SIGN_WIDTH * index, 85, 85, 20], { size: 13 }), line(two, [107 + SIGN_WIDTH * index, 108, 85, 20])]), told(this.data.rules, [30, 144, 525, 160])];
    const levels = (): readonly HTMLElement[] => {
      const grid = new Grid("Đặc quyền cấp độ", [28, 78, 529, 228], HEADS);
      grid.fill(this.data.rights.map(({ id, short, marks }) => ({ id: String(id), cells: [short, ...marks] })));
      return [grid.element];
    };
    const pages = [rules, levels] as const;
    const show = (index: number): void => body.replaceChildren(...pages[index]!());
    this.guide = originalWindow("Đặc quyền VIP", { width: 585, height: 340 }, () => this.shut(), at(make("div", "area"), 10, 39, 565, 285), at(make("div", "area"), 20, 70, 545, 244), tabsAt(tabRow("Đặc quyền VIP", [{ name: "Quy tắc" }, { name: "Đặc quyền cấp độ" }], show), 30, 49, [120, 120]), at(body, 0, 0));
    this.guide.classList.add("vip");
    show(0);
    showWindow(this.ui, this.guide);
  }
  private shut(): void {
    dropWindow(this.guide);
    this.guide = undefined;
  }
}
