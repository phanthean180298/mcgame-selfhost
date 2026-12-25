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
import { petPage } from "./workshopPet.ts";
import { wingPage } from "./workshopWing.ts";

const [WIDE, NARROW] = [{ width: 500, height: 400 }, { width: 384, height: 562 }];

export class WorkshopPanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private page: Page | undefined;
  private readonly work: Workshop;
  private readonly draw = (): void => this.page?.draw();

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) { this.work = new Workshop(session); }

  toggle(): void {
    if (this.box) return this.close();
    const turn = ++this.turn;
    craftData().then((craft) => {
      if (turn !== this.turn || this.box) return;
      const narrow = isUpright();
      const body = narrow ? at(make("div", "area work-body"), 10, 66, 364, 486) : at(make("div", "area work-body"), 15, 62, 470, 325);
      const box = originalWindow("Tạo", narrow ? NARROW : WIDE, () => this.close());
      box.classList.add("workshop");
      const bench = new Bench(this.session, craft, this.work, box, this.tell, this.draw);
      const pages = [makePage(bench, narrow), mixPage(bench, narrow, "material"), mixPage(bench, narrow, "gem"), gearPage(bench, narrow), magicPage(bench, narrow), petPage(bench, narrow), wingPage(bench, narrow)];
      const show = (index: number): void => {
        bench.closeTip();
        this.page = pages[index];
        body.replaceChildren(this.page!.view);
        this.draw();
      };
      const heads = tabRow("Tạo", [{ name: "Trang bị" }, { name: "Ng.liệu" }, { name: "Bảo thạch" }, { name: "Cải tạo" }, { name: "Thần khí" }, { name: "T.bị pet" }, { name: "Cánh" }], show);
      box.append(at(heads, narrow ? 13 : 25, 40), body);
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
