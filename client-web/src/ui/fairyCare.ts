/** Raising the growth of a fairy, feeding it food and fruit, and what the player gains from it. */
import { addedBy, CARES, FRUITS, lentBy, MOST_GROWTH, POINTS, qualityOf, stepOf, type Fairy } from "../game/fairies.ts";
import type { Owned } from "../game/items.ts";
import { bagOf } from "../game/workshop.ts";
import { askBox } from "./ask.ts";
import { autoPress } from "./autoRise.ts";
import { itemRow } from "./data.ts";
import { make } from "./dom.ts";
import { bar, FairyWindow, levelsOf, nameOf, type House } from "./fairyWindow.ts";
import { button } from "./frame.ts";
import { at } from "./original.ts";
import { thingSlot } from "./starParts.ts";

const PRECIOUS = 3;
const GROWTH_ROWS = [90, 120, 155, 190, 225];
const WAY_PLACES = [31, 148, 267];
const WAY_WORDS = [
  "Mỗi lần nuôi dưỡng phải tốn 100000 bạc và nhận được 1 lượng điểm trưởng thành nhất định, có cơ hội nhận thêm Tiểu Bạo Kích (10x điểm trưởng thành)",
  "Mỗi lần nuôi dưỡng phải tốn 39 vàng và nhận được 1 lượng điểm trưởng thành nhất định, có cơ hội nhận thêm Tiểu Bạo Kích (10x điểm trưởng thành), Đại Bạo Kích (cấp độ trưởng thành + 1)",
  "Dùng 780 vàng để có 20 lần nuôi dưỡng, có cơ hội nhận Tiểu Bạo Kích (10x điểm trưởng thành), Đại Bạo Kích (cấp độ trưởng thành + 1)",
] as const;
const LUCK = ["", "Tiểu Bạo Kích，nhận được 10x điểm trưởng thành", "Đại Bạo Kích, cấp độ trưởng thành + 1"];

export class FairyGrowth extends FairyWindow {
  constructor(house: House) { super(house, "Nuôi dưỡng", 365, 380); }
  protected draw(): void {
    const { fairy, house, isBusy } = this;
    if (!fairy) return this.close();
    const [, growth] = levelsOf(house, fairy);
    const isTop = growth >= MOST_GROWTH;
    const side = (value: number, x: number): readonly HTMLElement[] => [at(make("div", "well"), x, 85, 155, 165), ...POINTS.map(([, name], row) => at(make("p", "fairy-words", `${name} tr.thành +`, make("em", "", String(value))), x + 10, GROWTH_ROWS[row]!, 141, 20))];
    const step = stepOf(fairy.growth, house.data.growth);
    const most = house.data.growth.at(-1) ?? 0;
    const level = at(make("b", "fairy-words fairy-big", `Cấp độ:${growth}`), 10, 265, 96);
    level.dataset.quality = String(qualityOf(growth));
    const ways = CARES.map(({ name }, way) => {
      const press = button(`Nuôi dưỡng ${name.toLowerCase()}`, "pay", () => this.care(fairy, way));
      press.classList.add("fairy-way");
      press.title = WAY_WORDS[way]!;
      press.disabled = isBusy || isTop || fairy.cares <= 0;
      return at(press, WAY_PLACES[way]!, 315, 80, 50);
    });
    this.body.replaceChildren(at(make("h3", "fairy-big", "Hiệu quả trước đó"), 48, 50), at(make("h3", "fairy-big", "Hiệu quả sau"), 214, 50), ...side(addedBy(growth), 31), ...side(addedBy(growth + 1), 192),
      level, at(bar(step?.now ?? most, step?.most ?? most, `Điểm trưởng thành:${step?.now ?? most}/${step?.most ?? most}`), 108, 267, 250, 18),
      at(make("p", "fairy-count", `${nameOf(house, fairy)} hôm nay hãy còn ${fairy.cares} lần nuôi dưỡng`), 10, 293, 345), ...ways,
      autoPress([229.5, 315, 36, 50], isBusy || isTop || fairy.cares <= 0, () => ({ session: house.session, tell: house.tell, over: this.body, name: `Nuôi dưỡng ${nameOf(house, fairy)}`, rise: { kind: "fairy", target: fairy.id }, changed: ({ gnum }) => house.fairies.keepCares(fairy.id, gnum) })));
  }
  private care(fairy: Fairy, way: number): void {
    const { fairies, tell, ui } = this.house;
    const go = (): void => this.act(async () => { const words = LUCK[await fairies.care(fairy.id, way)]; if (words) tell(words); }, "Chưa nuôi dưỡng được.");
    if (CARES[way]!.times === 1) return go();
    askBox(ui, "Nuôi dưỡng", "Xác nhận chọn Nuôi dưỡng cao cấp？(780 vàng cho 20 lần nuôi dưỡng)", go);
  }
}

export class FairyMeal extends FairyWindow {
  private isFruit = false;
  private picked = 0;
  constructor(house: House) { super(house, "Cho ăn", 250, 300); }
  protected draw(): void {
    const { fairy, house, isFruit } = this;
    if (!fairy) return this.close();
    const wanted: readonly number[] = isFruit ? FRUITS : house.data.food;
    const things = bagOf(house.session.things, ({ equipment, template }) => !equipment && wanted.includes(template));
    const place = things.findIndex(({ id }) => id === this.picked);
    const picked = things[place];
    const choose = ({ id }: Owned): void => { this.picked = id; this.draw(); };
    const heads = make("div", "tabs", ...["Độ no", "Exp"].map((name, index) => {
      const head = make("button", "", name);
      head.type = "button";
      head.ariaSelected = head.ariaPressed = String((index === 1) === isFruit);
      head.addEventListener("click", () => { [this.isFruit, this.picked] = [index === 1, 0]; this.draw(); });
      return head;
    }));
    /** Something is dragged here in the original. A press takes the next fitting thing of the bag. */
    const used = thingSlot(isFruit ? "Quả Tinh Linh" : "Nguyên liệu chế tạo", picked, 108, 144, () => {
      const next = things[(place + 1) % things.length];
      if (next) choose(next); else house.tell("Không đủ vật phẩm");
    });
    const fruits = isFruit ? FRUITS.map((kind, index) => {
      const own = things.find(({ template }) => template === kind);
      return thingSlot("Quả Tinh Linh", own, 29 + index * 79, 79, () => (own ? choose(own) : house.tell("Không đủ vật phẩm")));
    }) : [];
    const [level, growth] = levelsOf(house, fairy);
    const words = (text: string, x: number, y: number, width: number): HTMLElement => at(make("p", "fairy-words", text), x, y, width, 20);
    const press = button("Dùng", "pay", () => { if (picked) void this.feed(fairy, picked); else house.tell("Không đủ vật phẩm"); });
    press.disabled = this.isBusy;
    this.body.replaceChildren(at(make("div", "well"), 5, 60, 240, 220), at(heads, 5, 40), ...fruits, used, words(nameOf(house, fairy), 15, 144, 91),
      words(isFruit ? `Cấp:${level}` : `Độ no:${Math.round(fairy.food / 100)}`, 15, 170, 90), ...(isFruit ? [words(`Cấp độ:${growth}`, 15, 196, 88)] : []),
      at(make("p", "fairy-words fairy-wrap", isFruit ? "Có thể đặt Quả Tinh Linh vào" : "Có thể đặt nguyên liệu chế tạo để bổ sung"), 105, 196, 132, 30), at(press, 127, 233, 60, 23),
      ...(isFruit ? [at(make("p", "fairy-count fairy-wrap", `${nameOf(house, fairy)} hôm nay hãy còn cho ăn được ${fairy.fruits} Quả Tinh Linh`), 10, 257, 230)] : []));
  }
  private async feed(fairy: Fairy, { id, template }: Owned): Promise<void> {
    const { fairies, tell, ui } = this.house;
    const { isFruit } = this;
    const row = await itemRow(false, template);
    const go = (): void => this.act(async () => {
      const got = await (isFruit ? fairies.giveFruit(fairy.id, id) : fairies.feed(fairy.id, id));
      if (isFruit) tell(`Tinh linh nhận ${got} kinh nghiệm.`);
    }, "Cho ăn thất bại");
    if (!isFruit && row && row[4] >= PRECIOUS) return askBox(ui, "Cho ăn", `Xác nhận dùng (${row[0]}) để bổ sung Độ no？`, go);
    go();
  }
}

const GAIN_PLACES = [[93, 27], [83, 37], [91, 29], [99, 21], [84, 36]] as const;
/** "Hiệu quả": what the player gains while the fairy is on guard. */
export class FairyGain extends FairyWindow {
  constructor(house: House) { super(house, "Hiệu quả", 230, 190); }
  protected draw(): void {
    const { fairy, house } = this;
    if (!fairy) return this.close();
    const [level, growth] = levelsOf(house, fairy);
    this.body.replaceChildren(...POINTS.flatMap(([key, name], row) => {
      const [x, width] = GAIN_PLACES[row]!;
      return [at(make("span", "fairy-label", name), x - 4, 40 + row * 25, width + 4, 18), at(make("em", "fairy-words", `+ ${lentBy(fairy, key, level, growth)}`), 135, 40 + row * 25, 85, 18)];
    }));
  }
}
