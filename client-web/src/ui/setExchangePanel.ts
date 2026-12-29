/** "Đổi bộ" in the places of the original (RecipeExchangePanel): sets for the points of paid draws. */
import type { Session } from "../game/session.ts";
import { DressKind, SetType, Wardrobe, type WardrobeData } from "../game/wardrobe.ts";
import { askBox, attempt } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt } from "./exact.ts";
import { slot } from "./frame.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";
import { colourOf, itemOf } from "./wardrobeSets.ts";

const [ROWS, STEP] = [5, 51];
const KINDS = [{ name: "Bộ thời trang", kind: DressKind.clothes }, { name: "Bộ phi hành", kind: DressKind.flyer }] as const;

export class SetExchangePanel {
  private box: HTMLElement | undefined;
  private tab = 0;
  private readonly page = [0, 0];
  private readonly body = make("div");
  private readonly pages = pager((step) => { this.page[this.tab]! += step; this.draw(); });
  private readonly redraw = (): void => this.draw();
  constructor(private readonly wardrobe: Wardrobe, private readonly session: Session, private readonly ui: HTMLElement, private readonly data: () => WardrobeData | undefined, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    this.tab = 0;
    this.box = originalWindow("Đổi bộ", { width: 300, height: 400 }, () => this.close(), at(make("div", "well"), 15, 60, 270, 325), this.body, at(this.pages.view, 76, 355, 149, 20),
      tabsAt(tabRow("Loại bộ", KINDS, (index) => { this.tab = index; this.draw(); }), 25, 41, [80, 70]));
    this.session.selfChanged.add(this.redraw);
    showWindow(this.ui, this.box);
    this.draw();
  }
  close(): void {
    this.session.selfChanged.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const data = this.data();
    if (!data) return;
    const all = Object.entries(data.sets).filter(([, { type, kind }]) => type === SetType.whole && kind === KINDS[this.tab]!.kind).sort(([, one], [, two]) => one.place - two.place);
    const pages = Math.max(1, Math.ceil(all.length / ROWS));
    const page = this.page[this.tab] = Math.min(Math.max(this.page[this.tab]!, 0), pages - 1);
    this.pages.show(page, pages);
    this.body.replaceChildren(at(make("div", "field"), 25, 70, 250, 30), line(`Điểm: ${this.wardrobe.closet.score}`, [32, 75, 220, 20]), ...all.slice(page * ROWS, (page + 1) * ROWS).map(([id, set], index) => {
      const item = itemOf(set, 1);
      const name = line(set.name, [45, 5, 133, 20]);
      name.dataset.quality = colourOf(set);
      const buy = (): void => askBox(this.ui, "Đổi bộ", coloured(`Xác nhận mất {#00FF00|${set.score} điểm thưởng} để {#00FF00|đổi}?`), () => void attempt(this.session, this.tell, this.wardrobe.exchange(Number(id)), "Chưa đổi được."));
      return at(make("div", "field set-row", at(slot(item), 5, 5, 34, 34), name, line(`${set.score} điểm`, [45, 21, 100, 20]), press("Đổi ngay", [180, 11, 60, 23], "plain", buy)), 25, 105 + index * STEP, 250, 45);
    }));
  }
}
