/** "Thành tựu" as in the original (AchievementPanel): the overview with the last three, and the achievements of each kind five on a page. */
import "./achievementPanel.css";
import { KINDS, TYPES, typesOf, type Achievement, type Achievements, type Deeds } from "../game/achievements.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { chapterRows, type Chapter } from "./chapters.ts";
import { achievements } from "./data.ts";
import { deedBar, deedCard } from "./deedCard.ts";
import { make } from "./dom.ts";
import { line } from "./exact.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";

const [ON_PAGE, LATEST, TREE_WIDE] = [5, 3, 131];
const YELLOW = "#ffff00";
/** The words of the six kinds with their bars, two in a line below the bar of all. */
const [KIND_LEFT, KIND_TOP, KIND_STEP] = [[150, 329], 312, 25];

export class AchievementPanel {
  private box: HTMLElement | undefined;
  private all: Achievements = [];
  private kind = 0;
  private type = 0;
  private page = 0;
  private chosen = 0;
  private isOpen = false;
  private readonly tree = make("div", "scroll chapters");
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
    [this.kind, this.type, this.page, this.chosen, this.isOpen] = [0, 0, 0, 0, false];
    this.box = originalWindow("Thành tựu", { width: 515, height: 410 }, () => this.close(), at(this.tree, 6, 39, TREE_WIDE, 358), at(make("i", "deed-rule"), 138, 36, 2, 362), at(this.body, 0, 0));
    this.deeds.changed.add(this.redraw);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.deeds.changed.delete(this.redraw);
  }
  private go(kind: number, type: number, isOpen: boolean): void { [this.kind, this.type, this.page, this.chosen, this.isOpen] = [kind, type, 0, 0, isOpen]; this.draw(); }
  private draw(): void {
    if (!this.box) return;
    this.drawTree();
    if (this.kind === 0) this.drawOverview();
    else this.drawList();
  }
  /** A press on an open kind closes it and shows all of it, as the tree of the original does. */
  private drawTree(): void {
    const { kind, type } = this;
    const all: readonly Chapter[] = [{ name: "Tổng quan", isOn: kind === 0, press: () => this.go(0, 0, false) }, ...Object.entries(KINDS).flatMap(([key, name]): readonly Chapter[] => {
      const own = Number(key);
      const isOpen = this.isOpen && own === kind;
      return [{ name, isOn: own === kind && type === 0, isOpen, press: () => this.go(own, 0, !isOpen) }, ...(isOpen ? typesOf(own).map((one): Chapter => ({ name: TYPES[one]!, isOn: one === type, isUnder: true, press: () => this.go(own, one, true) })) : [])];
    })];
    const { scrollTop } = this.tree;
    this.tree.replaceChildren(...chapterRows(TREE_WIDE, all));
    this.tree.scrollTop = scrollTop;
  }
  private drawOverview(): void {
    const { all, deeds } = this;
    const progress = (isOf: (deed: Achievement) => boolean): readonly [number, number] => { const those = all.filter(isOf); return [those.filter(({ id }) => deeds.isFinished(id)).length, those.length]; };
    const latest = deeds.latest(all, LATEST);
    this.body.replaceChildren(
      line(`Điểm thành tựu ${deeds.points}`, [145, 38, 375, 25], { size: 15, color: YELLOW, align: "center" }), line("Thành tựu gần đây", [155, 66, 100, 20], { color: YELLOW }),
      at(make("div", "scroll deed-list", ...latest.map((deed) => this.card(deed))), 161, 87, 350, 175),
      line("Hiển thị tổng quan", [155, 264, 100, 20], { color: YELLOW }), line("Tổng tiến độ", [150, 287, 50, 20], { color: YELLOW }), deedBar(...progress(() => true), [200, 290, 300, 13]),
      ...Object.entries(KINDS).flatMap(([key, name], index) => {
        const [left, top] = [KIND_LEFT[index % 2]!, KIND_TOP + Math.floor(index / 2) * KIND_STEP];
        return [line(name, [left, top, 50, 20], { color: YELLOW }), deedBar(...progress(({ kind }) => kind === Number(key)), [left + 50, top + 3, 120, 13])];
      }),
      line("* Giữ phím shift và nhấn Thành tựu để tạo link", [161, 385, 315, 20]));
  }
  private drawList(): void {
    const those = this.deeds.list(this.all, ({ kind, type }) => (this.type ? type === this.type : kind === this.kind));
    const pages = Math.max(1, Math.ceil(those.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    this.body.replaceChildren(at(make("div", "scroll deed-list", ...those.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((deed) => this.card(deed))), 150, 39, 363, 320), at(this.turner.view, 262, 367, 150));
  }
  private card(deed: Achievement): HTMLElement {
    const isOpen = this.chosen === deed.id;
    return deedCard(deed, this.deeds, isOpen, {
      choose: () => { this.chosen = isOpen ? 0 : deed.id; this.draw(); },
      take: (button) => { button.disabled = true; void attempt(this.session, this.tell, this.deeds.take(deed), "Chưa nhận được phần thưởng.").finally(() => { button.disabled = false; }); },
    });
  }
}
