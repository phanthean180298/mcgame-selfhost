/** The small box of the seal window that takes a gem straight from the bag. A press opens the gems of the bag, and a press there sets one. The original has only the holes; the owner asked for the box. */
import type { Owned } from "../game/items.ts";
import { dragged, takesDrops } from "./carry.ts";
import { adder, line } from "./exact.ts";
import { make } from "./dom.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropList, listUnder } from "./original.ts";

const [LEFT, TOP, PLACE] = [560, 321, 34] as const;
const NOTHING = "Trong túi không có ngọc thạch. Hãy mua hoặc nhặt thêm rồi quay lại.";
export interface GemTaker {
  /** The hole that the next gem goes into, or why there is none. */
  readonly hole: number | string;
  readonly gems: () => readonly Owned[];
  readonly put: (gem: Owned) => void;
  readonly takeDrop: (from: number) => void;
  /** What this gem and the one above the hole add together. */
  readonly adds: (gem: Owned) => Promise<string>;
}

export class SealGems {
  private readonly head = make("h3");
  private readonly rows = make("div", "seal-gems");
  private readonly words = make("section", "picks", this.head, this.rows);
  private taker: GemTaker | undefined;
  constructor(private readonly win: () => HTMLElement | undefined, private readonly tell: (words: string) => void) {}

  draw(taker: GemTaker): readonly HTMLElement[] {
    this.taker = taker;
    if (this.words.isConnected) this.fill();
    const { hole } = taker;
    const box = at(slot(undefined, () => this.open(box)), LEFT, TOP, PLACE, PLACE);
    box.classList.add("seal-gem-box");
    box.ariaLabel = "Khảm ngọc thạch";
    hint(box, "Kéo ngọc thạch từ túi đồ vào đây, hoặc bấm để chọn ngọc rồi khảm.");
    takesDrops(box, taker.takeDrop);
    const cross = adder("Chọn ngọc thạch để khảm", LEFT + 8, TOP + 8, () => this.open(box));
    takesDrops(cross, taker.takeDrop);
    const words = line(typeof hole === "number" ? `Khảm vào lỗ ${hole + 1}` : "Khảm ngọc thạch", [LEFT + 40, TOP - 1, 150, 18], { bold: true });
    words.classList.add("seal-gem-words");
    return [box, cross, words];
  }
  open(from: Element): void {
    const win = this.win();
    if (!win || !this.taker) return;
    if (typeof this.taker.hole === "string") return this.tell(this.taker.hole);
    this.fill();
    listUnder(win, this.words, from);
  }
  private fill(): void {
    const { taker } = this;
    if (!taker || typeof taker.hole === "string") { const win = this.win(); if (win) dropList(win); return; }
    this.head.textContent = `Khảm vào lỗ ${taker.hole + 1}`;
    const gems = taker.gems();
    if (gems.length === 0) return this.rows.replaceChildren(make("p", "soft", NOTHING));
    void Promise.all(gems.map(async (gem) => {
      const [seen, adds] = await Promise.all([see(gem), taker.adds(gem)]);
      const place = hint(slot(seen.item, () => taker.put(gem)), () => { const tip = explain(seen); tip.append(make("p", "gain", adds)); return tip; });
      dragged(place, gem.place);
      return place;
    })).then((all) => { if (this.taker === taker) this.rows.replaceChildren(...all); }).catch((error: unknown) => console.warn("The gems could not be listed.", error));
  }
}
