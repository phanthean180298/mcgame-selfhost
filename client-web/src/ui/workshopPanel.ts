/** The workshop ("Tạo") in the places of the original: making gear, materials, gems, and changing gear. */
import "./workshopPanel.css";
import type { Session } from "../game/session.ts";
import { Workshop } from "../game/workshop.ts";
import { Bench, type Page } from "./bench.ts";
import { craftData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { isUpright, tabRow } from "./tables.ts";
import { gearPage } from "./workshopGear.ts";
import { magicPage } from "./workshopMagic.ts";
import { makePage } from "./workshopMake.ts";
import { mixPage } from "./workshopMix.ts";
import { BODY } from "./workshopParts.ts";
import { petPage } from "./workshopPet.ts";
import { wingPage } from "./workshopWing.ts";

type Size = Parameters<typeof originalWindow>[1];
interface Look { readonly title: string; readonly wide: Size; readonly narrow: Size; readonly body?: string; pages(bench: Bench, narrow: boolean, openWings: () => void): readonly (readonly [name: string, page: Page])[] }
const GEAR: Look = {
  title: "Tạo", wide: { width: 500, height: 400 }, narrow: { width: 384, height: 580 }, body: "area",
  pages: (bench, narrow, openWings) => [["Trang bị", makePage(bench, narrow)], ["Cải tạo", gearPage(bench, narrow, openWings)], ["Ng.liệu", mixPage(bench, narrow, "material")], ["Bảo thạch", mixPage(bench, narrow, "gem")], ["Thần khí", magicPage(bench, narrow)], ["T.bị pet", petPage(bench, narrow)]],
};
/** Wings have a window of their own, as in the original. */
const WINGS: Look = { title: "Cải tạo cánh", wide: { width: 500, height: 350 }, narrow: { width: 414, height: 476 }, pages: (bench, narrow) => [["Cải tạo cánh", wingPage(bench, narrow)]] };

abstract class CraftPanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private page: Page | undefined;
  private readonly work: Workshop;
  private readonly draw = (): void => this.page?.draw();

  constructor(private readonly look: Look, private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly openWings: () => void = () => undefined) { this.work = new Workshop(session); }

  toggle(): void {
    if (this.box) return this.close();
    const turn = ++this.turn;
    craftData().then((craft) => {
      if (turn !== this.turn || this.box) return;
      const { look } = this;
      const narrow = isUpright();
      const size = narrow ? look.narrow : look.wide;
      const body = make("div", `work-body ${look.body ?? ""}`);
      if (!look.body) at(body, narrow ? 10 : 0, narrow ? 38 : 0, size.width - (narrow ? 20 : 0), size.height - (narrow ? 38 : 0));
      else if (narrow) at(body, 10, 66, 364, 504);
      else at(body, BODY.left, BODY.top, BODY.width, BODY.height);
      const box = originalWindow(look.title, size, () => this.close());
      box.classList.add("workshop");
      box.classList.toggle("narrow", narrow);
      const bench = new Bench(this.session, craft, this.work, box, this.tell, this.draw);
      const pages = look.pages(bench, narrow, this.openWings);
      const show = (index: number): void => {
        bench.closeTip();
        this.page = pages[index]![1];
        body.replaceChildren(this.page.view);
        this.draw();
      };
      if (pages.length > 1) box.append(at(tabRow(look.title, pages.map(([name]) => ({ name })), show), narrow ? 13 : 25, 40));
      box.append(body);
      this.box = box;
      showWindow(this.ui, box);
      for (const changed of [this.session.thingsChanged, this.session.aurasChanged]) changed.add(this.draw);
      show(0);
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  close(): void {
    this.turn += 1;
    for (const changed of [this.session.thingsChanged, this.session.aurasChanged]) changed.delete(this.draw);
    dropWindow(this.box);
    [this.box, this.page] = [undefined, undefined];
  }
}
export class WingPanel extends CraftPanel {
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super(WINGS, session, ui, tell); }
}
export class WorkshopPanel extends CraftPanel {
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) {
    const wings = new WingPanel(session, ui, tell);
    super(GEAR, session, ui, tell, () => wings.toggle());
  }
}
