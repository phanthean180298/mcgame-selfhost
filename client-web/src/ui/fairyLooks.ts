/** The looks a fairy can take. An owned one is shown or put away, others cost gold. */
import { LOOK_COST, type Looks } from "../game/fairies.ts";
import { askBox } from "./ask.ts";
import { make, wordsOf } from "./dom.ts";
import { fairyDoll, fairyFigure, FairyWindow, type House } from "./fairyWindow.ts";
import type { Figure } from "./figure.ts";
import { button } from "./frame.ts";
import { at } from "./original.ts";
import { art } from "./starParts.ts";

const CARD = 135;
export class FairyLooks extends FairyWindow {
  private looks: Looks | undefined;
  private readonly figures = new Map<number, Figure>();
  constructor(house: House) { super(house, "Hoán đổi", 320, 400); }
  override open(): void {
    super.open();
    this.house.fairies.looks().then((looks) => this.learn(looks)).catch((error: unknown) => this.house.tell(wordsOf(error)));
  }
  private learn(looks: Looks): void { this.looks = looks; if (this.box) this.draw(); }
  protected draw(): void {
    const { house: { data, fairies, ui }, looks } = this;
    if (!looks) return this.body.replaceChildren(make("p", "missing soft", "Đang tải hình dạng…"));
    const from = this.body.querySelector(".fairy-looks")?.scrollTop ?? 0;
    const owned = new Set(looks.owned);
    const kinds = Object.keys(data.kinds).map(Number).sort((a, b) => Number(owned.has(b)) - Number(owned.has(a)) || a - b);
    const cards = kinds.map((kind, index) => {
      const [name, look, hue] = data.kinds[kind]!;
      const figure = this.figures.get(kind) ?? fairyFigure();
      this.figures.set(kind, figure);
      figure.show(look, hue);
      const [isShown, isOwned] = [looks.shown === kind, owned.has(kind)];
      const deed = isOwned
        ? button(isShown ? "Ẩn" : "Hiện", "pay", () => this.act(async () => { await fairies.wear(kind, !isShown); this.learn({ ...looks, shown: isShown ? 0 : kind }); }, "Chưa đổi được hình dạng."))
        : button("Kích Hoạt", "pay", () => askBox(ui, name, `Xác nhận tốn ${LOOK_COST} vàng để đổi lấy hình dạng tinh linh này？`, "Đồng ý", () => this.act(async () => this.learn(await fairies.buyLook(kind)), "Chưa đổi được. Hãy xem lại số vàng.")));
      deed.disabled = this.isBusy;
      const back = at(art("fairy"), 5, 5, 128, 128);
      back.classList.toggle("fairy-dim", !isOwned);
      const card = make("section", "well fairy-look", back, at(fairyDoll(figure), 0, 0, CARD, CARD), ...(isOwned ? [at(art("bound"), 5, 5, 29, 90)] : []), at(deed, isOwned ? 88 : 62, 105, isOwned ? 42 : 68));
      card.ariaLabel = card.title = name;
      return at(card, index % 2 ? 147 : 5, 5 + Math.floor(index / 2) * CARD, CARD, CARD);
    });
    this.body.replaceChildren(at(make("div", "fairy-looks scroll", ...cards), 10, 34, 300, 351));
    this.body.firstElementChild!.scrollTop = from;
  }
}
