/** "Thành tựu" in the places of the original (AchievementPanel, AchievementDetail): the overview, and the achievements of each kind five on a page. */
import "./achievementPanel.css";
import { KINDS, TYPES, typesOf, type Achievement, type Achievements, type Deeds } from "../game/achievements.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { achievements } from "./data.ts";
import { make } from "./dom.ts";
import { line, lines, press, type Spot } from "./exact.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

const [ON_PAGE, LATEST] = [5, 3];
const YELLOW = "#ff0";
/** The words of the six kinds with their bars, two in a line below the bar of all. */
const [KIND_LEFT, KIND_TOP, KIND_STEP] = [[5, 184], 280, 25];
const two = (value: number): string => String(value).padStart(2, "0");
const dayOf = (time: number): string => { if (!time) return ""; const day = new Date(time); return `${day.getFullYear()}.${two(day.getMonth() + 1)}.${two(day.getDate())}`; };
function bar(value: number, most: number, [left, top, width, height]: Spot, words = `${value}/${most}`): HTMLElement {
  const fill = make("i");
  fill.style.width = `${most > 0 ? Math.min(100, (value / most) * 100) : 0}%`;
  const element = at(make("div", "deed-bar", fill, make("span", "", words)), left, top, width, height);
  Object.assign(element, { role: "progressbar", ariaValueNow: String(value), ariaValueMax: String(most), ariaLabel: words });
  return element;
}

export class AchievementPanel {
  private box: HTMLElement | undefined;
  private all: Achievements = [];
  private kind = 0;
  private type = 0;
  private page = 0;
  private chosen = 0;
  private readonly tree = make("div", "scroll deed-tree");
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.chosen = 0; this.draw(); });
  private readonly redraw = (): void => this.draw();

  constructor(private readonly deeds: Deeds, private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    deeds.onFinished = (id) => { achievements().then((all) => { const deed = all.find((one) => one.id === id); if (deed) tell(`Đạt thành tựu: ${deed.name}`); }).catch((error: unknown) => console.warn("The name of an achievement could not be read.", error)); };
  }
  toggle(): void {
    if (this.box) return this.close();
    void attempt(this.session, this.tell, achievements().then((all) => { this.all = all; this.open(); }), "Chưa tải được thành tựu.");
  }
  private open(): void {
    if (this.box) return;
    [this.kind, this.type, this.page, this.chosen] = [0, 0, 0, 0];
    this.box = originalWindow("Thành tựu", { width: 515, height: 410 }, () => this.close(), at(this.tree, 6, 39, 131, 358), at(make("i", "deed-rule"), 138, 36, 1, 362), at(this.body, 0, 0));
    this.box.classList.add("deeds");
    this.deeds.changed.add(this.redraw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.deeds.changed.delete(this.redraw);
  }
  private go(kind: number, type: number): void { [this.kind, this.type, this.page, this.chosen] = [kind, type, 0, 0]; this.draw(); }
  private draw(): void {
    if (!this.box) return;
    this.drawTree();
    if (this.kind === 0) this.drawOverview();
    else this.drawList();
  }
  private drawTree(): void {
    const leaf = (words: string, isOn: boolean, done: () => void, className = ""): HTMLElement => { const one = button(words, isOn ? "main" : "plain", done); one.className += ` ${className}`; one.ariaPressed = String(isOn); return one; };
    this.tree.replaceChildren(leaf("Tổng quan", this.kind === 0, () => this.go(0, 0)), ...Object.entries(KINDS).flatMap(([key, name]) => {
      const kind = Number(key);
      const isOpen = kind === this.kind;
      return [leaf(name, isOpen && this.type === 0, () => this.go(isOpen && this.type === 0 ? 0 : kind, 0)), ...(isOpen ? typesOf(kind).map((type) => leaf(TYPES[type]!, type === this.type, () => this.go(kind, type), "leaf-type")) : [])];
    }));
  }
  private drawOverview(): void {
    const { all, deeds } = this;
    const progress = (isOf: (deed: Achievement) => boolean): readonly [number, number] => { const those = all.filter(isOf); return [those.filter(({ id }) => deeds.isFinished(id)).length, those.length]; };
    const latest = deeds.latest(all, LATEST);
    this.body.replaceChildren(
      line(`Điểm thành tựu ${deeds.points}`, [145, 38, 360, 25], { size: 15, color: YELLOW, align: "center" }), line("Thành tựu gần đây", [155, 66, 150, 20], { color: YELLOW }),
      at(make("div", "scroll deed-list", ...(latest.length ? latest.map((deed) => this.row(deed)) : [make("p", "soft", "Chưa đạt thành tựu nào.")])), 161, 87, 350, 175),
      line("Hiển thị tổng quan", [155, 264, 150, 20], { color: YELLOW }), line("Tổng tiến độ", [150, 287, 50, 20], { color: YELLOW }), bar(...progress(() => true), [200, 290, 300, 13]),
      ...Object.entries(KINDS).flatMap(([key, name], index) => {
        const [left, top] = [145 + KIND_LEFT[index % 2]!, 32 + KIND_TOP + Math.floor(index / 2) * KIND_STEP];
        return [line(name, [left, top, 50, 20], { color: YELLOW }), bar(...progress(({ kind }) => kind === Number(key)), [left + 50, top + 3, 120, 13])];
      }));
  }
  private drawList(): void {
    const those = this.deeds.list(this.all, ({ kind, type }) => (this.type ? type === this.type : kind === this.kind));
    const pages = Math.max(1, Math.ceil(those.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    this.body.replaceChildren(at(make("div", "scroll deed-list", ...those.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((deed) => this.row(deed))), 150, 39, 356, 322), at(this.turner.view, 262, 367, 150));
  }
  private row(deed: Achievement): HTMLElement {
    const { deeds } = this;
    const isDone = deeds.isFinished(deed.id);
    const isOpen = this.chosen === deed.id;
    const title = line(deed.name, [6, 3, 209, 20], { size: 14 });
    title.dataset.color = String(deed.color);
    const open = make("button", "deed-open");
    Object.assign(open, { type: "button", ariaLabel: deed.name, ariaExpanded: String(isOpen) });
    open.addEventListener("click", () => { this.chosen = isOpen ? 0 : deed.id; this.draw(); });
    const head = make("div", "deed-head", open, title, lines(deed.info, [6, 23, deeds.mayTake(deed) ? 210 : 293, 28]), line(dayOf(deeds.when(deed.id)), [215, 4, 83, 18], { align: "right" }), at(make("b", "deed-flag", String(deed.points)), 296, 5, 42, 42));
    if (deeds.mayTake(deed)) {
      const take = press("Nhận", [222, 24, 62, 24], "main", () => { take.disabled = true; void attempt(this.session, this.tell, deeds.take(deed), "Chưa nhận được phần thưởng.").finally(() => { take.disabled = false; }); });
      take.title = deed.prize;
      head.append(take);
    }
    const row = make("div", `feat${isDone ? " done" : ""}`, head);
    row.title = deed.prize;
    if (isOpen) row.append(this.detail(deed));
    return row;
  }
  private detail(deed: Achievement): HTMLElement {
    const steps = deed.show === 1 ? [make("div", "deed-names", ...deed.needs.map((need) => make("span", this.deeds.isMet(deed, need) ? "met" : "", need[1])))]
      : deed.show === 2 ? deed.needs.map((need) => bar(this.deeds.reached(deed, need), need[2], [0, 0, 250, 13], `${need[1]}: ${this.deeds.reached(deed, need)}/${need[2]}`)) : [];
    return make("div", "deed-more", ...(deed.detail ? [make("p", "", deed.detail)] : []), ...(deed.prize ? [make("p", "prize", deed.prize)] : []), ...steps);
  }
}
