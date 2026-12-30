/** "Luyện pet", the training window of the original: one page for every way to make a pet better, and a bag that folds out beside it. */
import "./trainPanel.css";
import { PAGES, PILLS_OF, type TrainPage } from "../game/trainPlaces.ts";
import { pillOf } from "../game/petTraining.ts";
import { isPetBook } from "../game/petCare.ts";
import { learnRates } from "../game/liveRates.ts";
import type { Session } from "../game/session.ts";
import { make, wordsOf } from "./dom.ts";
import { tabsAt, told } from "./exact.ts";
import { tabs } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { SeniorPanel } from "./seniorPanel.ts";
import { TrainBag } from "./trainBag.ts";
import { TrainBoard } from "./trainBoard.ts";
import { GUIDES } from "./trainGuides.ts";
import { pagesOf } from "./trainPages.ts";
import { Desk } from "./trainSlots.ts";

const SIZE = { width: 459, height: 343 };
const TAB = 50;

export class TrainPanel {
  private box: HTMLElement | undefined;
  private page: TrainPage = "Cường Hóa";
  private readonly bodies = new Map<TrainPage, HTMLElement>(PAGES.map((name) => [name, make("div", "pet-page")]));
  private turn = 0;
  private readonly bag: TrainBag;
  private readonly board: TrainBoard;
  private readonly senior: SeniorPanel;
  private readonly pages = pagesOf(() => this.senior.show(this.board.main, this.box));
  private readonly draw = (): void => void this.redraw().catch((error: unknown) => this.tell(wordsOf(error)));

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.bag = new TrainBag(session, tell, this.draw);
    this.board = new TrainBoard(session, ui, tell, new Desk(() => this.box, this.bag), this.bag, this.draw);
    this.senior = new SeniorPanel(session, ui, tell, this.bag);
  }

  get isOpen(): boolean { return this.box !== undefined; }
  private get changes(): readonly Set<() => void>[] { return [this.session.petsChanged, this.session.thingsChanged, this.session.aurasChanged]; }
  show(page: TrainPage, pet: number): void {
    if (this.board.main !== pet) this.board.empty();
    this.board.main = pet;
    if (this.box) dropWindow(this.box); else for (const changed of this.changes) changed.add(this.draw);
    const heads = tabs(PAGES.map((name) => ({ name, body: this.bodies.get(name)!, shown: () => { if (this.page === name) return; this.page = name; this.board.turn(); this.draw(); } })));
    const row = heads.firstElementChild as HTMLElement;
    this.box = originalWindow("Luyện pet", SIZE, () => this.close(), at(make("div", "well"), 12, 60, 432, 266), tabsAt(row, 25, 41, PAGES.map(() => TAB)), ...this.bodies.values());
    this.box.classList.add("train-box");
    this.page = page;
    showWindow(this.ui, this.box);
    this.bag.join(this.box, SIZE);
    (row.children[PAGES.indexOf(page)] as HTMLElement).click();
    this.draw();
    void learnRates(this.session, () => { if (this.box) this.draw(); });
  }
  close(): void {
    for (const changed of this.changes) changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
    this.senior.close();
  }
  private async redraw(): Promise<void> {
    const [turn, { page }] = [++this.turn, this];
    if (!await this.board.read(page, () => turn !== this.turn || !this.box)) return;
    const body = this.bodies.get(page)!;
    const { scrollTop } = body.querySelector(".told > .scroll") ?? { scrollTop: 0 };
    const guide = told(GUIDES[page], page === "Nguyên Tố" ? [23, 68, 410, 100] : [22, 67, 412, 102]);
    body.replaceChildren(guide, ...this.pages[page](this.board));
    guide.firstElementChild!.scrollTop = scrollTop;
    this.board.showBag(page);
    this.bag.sell(({ thing, row }) => (page === "Kỹ Năng" ? isPetBook(row) : !thing.equipment && PILLS_OF[page].some((kind) => kind === pillOf(thing.template)?.[0])));
  }
}
