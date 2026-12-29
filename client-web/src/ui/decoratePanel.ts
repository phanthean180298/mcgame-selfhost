/** "Hồn Khí Vương Tộc" in the places of the original (DecoratePanel): shapes, vessels with runes, the runes themselves and the secret treasures. */
import "./decoratePanel.css";
import { Decorating } from "../game/decoCalls.ts";
import type { DecoData } from "../game/deco.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { decoData } from "./data.ts";
import type { Host, Page } from "./decoParts.ts";
import { RunesPage } from "./decoRunes.ts";
import { ShapesPage } from "./decoShapes.ts";
import { TreasurePage } from "./decoTreasure.ts";
import { VesselPage } from "./decoVessel.ts";
import { make } from "./dom.ts";
import { tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow, widenWindow } from "./original.ts";
import { tabRow } from "./tables.ts";

const PAGES = ["Hồn Khí", "C.Hóa H.Khí", "Phù Văn", "Mật Bảo"].map((name) => ({ name }));
const Pages = { shapes: 0, vessels: 1, runes: 2, treasure: 3 } as const;
const [NARROW, WIDE, HEIGHT] = [600, 800, 440];
const FAILED = "Chưa làm được, hãy thử lại sau.";

export class DecoratePanel {
  private box: HTMLElement | undefined;
  private data: DecoData | undefined;
  private page: number = Pages.shapes;
  private busy = false;
  private isBagOpen = false;
  private tabs: HTMLElement | undefined;
  private readonly body = make("div");
  private readonly calls: Decorating;
  private readonly shapes = new ShapesPage();
  private readonly runes = new RunesPage();
  private readonly treasure = new TreasurePage();
  private readonly pages: readonly Page[];
  private readonly redraw = (): void => this.draw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.calls = new Decorating(session);
    this.calls.changed = this.redraw;
    const panel = this;
    this.pages = [this.shapes, new VesselPage({ get isOpen() { return panel.isBagOpen; }, turn: () => this.fold(!this.isBagOpen) }), this.runes, this.treasure];
  }
  toggle(): void {
    if (this.box) return this.close();
    [this.page, this.isBagOpen] = [Pages.shapes, false];
    this.shapes.open();
    this.treasure.forget();
    this.tabs = tabsAt(tabRow("Hồn Khí Vương Tộc", PAGES, (page) => this.turn(page)), 24, 39, [60, 66, 60, 60]);
    this.box = originalWindow("Hồn Khí Vương Tộc", { width: NARROW, height: HEIGHT }, () => this.close(), at(make("div", "well"), 15, 60, 570, 360), this.body, this.tabs);
    this.box.classList.add("decorate");
    for (const changed of [this.session.selfChanged, this.session.aurasChanged]) changed.add(this.redraw);
    showWindow(this.ui, this.box);
    void attempt(this.session, this.tell, decoData().then((data) => { this.data = data; this.draw(); return Promise.all([this.calls.loadRunes(), this.calls.loadTreasures()]); }).then(this.redraw), "Chưa mở được Hồn Khí.");
  }
  private close(): void {
    for (const changed of [this.session.selfChanged, this.session.aurasChanged]) changed.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private fold(isOpen: boolean): void {
    if (this.isBagOpen === isOpen || !this.box) return;
    this.isBagOpen = isOpen;
    widenWindow(this.box, isOpen ? WIDE : NARROW);
  }
  private turn(page: number): void {
    this.page = page;
    if (page !== Pages.vessels) this.fold(false);
    this.draw();
  }
  private act(done: () => Promise<unknown>): void {
    if (this.busy) return;
    this.busy = true;
    this.draw();
    void attempt(this.session, this.tell, done(), FAILED).finally(() => { this.busy = false; this.draw(); });
  }
  private draw(): void {
    const { data, session, ui, calls } = this;
    if (!this.box || !data) return;
    const host: Host = {
      session, ui, calls, data, isBusy: this.busy, tell: this.tell, act: (done) => this.act(done), redraw: this.redraw,
      go: (page, part) => { if (part !== undefined && page === Pages.runes) this.runes.part = part; this.tabs?.querySelectorAll("button")[page]?.click(); },
    };
    const kept = [...this.body.querySelectorAll(".scroll")].map(({ scrollTop }) => scrollTop);
    this.body.replaceChildren(...this.pages[this.page]!.draw(host));
    this.body.querySelectorAll(".scroll").forEach((element, index) => { element.scrollTop = kept[index] ?? 0; });
  }
}
