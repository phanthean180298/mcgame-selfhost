/** The talent bag of the original (tools/original/look.mjs PetTalentFuncPanel): 28 places a page, and three works on stones beside it. A press puts a stone into the work, another takes it out. */
import { numberOf } from "../game/hero.ts";
import * as rules from "../game/petTalents.ts";
import type { TalentData, Talents } from "../game/petTalents.ts";
import type { Value } from "../net/channel.ts";
import type { Session } from "../game/session.ts";
import { attempt, countInput } from "./ask.ts";
import { itemRow, number } from "./data.ts";
import { make } from "./dom.ts";
import { box as tickBox, line, press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { tabRow } from "./tables.ts";
import { stoneSlot } from "./talentParts.ts";

const ON_PAGE = 28;
const YELLOW = "#fffa7a";
const FAILED = "Chưa làm được. Hãy thử lại.";
type Place = readonly [x: number, y: number];
const WORKS: readonly { readonly name: string; readonly places: readonly Place[] }[] = [
  { name: "Dung hợp", places: [[100, 26], [35, 41], [137, 83], [62, 83], [166, 41]] },
  { name: "Tái thiết lập", places: [[100, 26], [100, 82]] },
  { name: "Phân giải", places: [[100, 26]] },
];

export class TalentBag {
  private box: HTMLElement | undefined;
  private data: TalentData | undefined;
  private all: Talents | undefined;
  private work = 0;
  private page = 0;
  /** The places of the bag whose stones lie in the work, in the order they were put there. */
  private used: readonly number[] = [];
  private withGuide = false;
  private isBusy = false;
  private guideName = "Định Hướng Phù";
  private readonly bench = make("div", "well talent-bench");
  private readonly stones = make("div", "talent-stones");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void, private readonly changed: (bag: Talents["bag"]) => void) {}

  get isOpen(): boolean { return this.box !== undefined; }
  toggle(data: TalentData, all: Talents): void {
    if (this.box) return this.close();
    [this.data, this.all, this.used, this.page] = [data, all, [], 0];
    void itemRow(false, rules.GUIDE_STONE).then((row) => { if (row) { this.guideName = row[0]; this.draw(); } });
    const tabs = tabRow("Việc với đá", WORKS, (index) => { this.work = index; this.used = []; this.draw(); });
    this.work = 0;
    const words = make("div", "well talent-words scroll", ...data.guides[1].split("\n").map((one) => make("p", "", one)));
    const right = make("div", "well talent-bag", this.stones, this.pages.view);
    this.box = originalWindow("Túi Thiên Phú", { width: 442, height: 385 }, () => this.close(), tabsAt(tabs, 20, 40, [100, 100, 100]), this.bench, words, this.refresh(), right);
    this.box.classList.add("talent-window");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private refresh(): HTMLElement {
    const tab = make("button", "", "Làm mới");
    tab.type = "button";
    tab.addEventListener("click", () => this.arrange());
    return tabsAt(make("div", "tabs", tab), 356, 40, [55]);
  }
  close(): void { dropWindow(this.box); this.box = undefined; }
  show(all: Talents): void {
    this.all = all;
    /** Stones that are gone leave the work too. */
    this.used = this.used.filter((place, index) => rules.isLeft(all.bag, this.used.slice(0, index), place));
    this.draw();
  }

  private run(call: string, args: readonly Value[], done: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.ask(call, ...args).then((answer) => {
      const change = rules.changeOf(answer);
      if (!change) return;
      this.used = [];
      this.changed(rules.withChange(this.all!.bag, change));
      const [got] = [...change.put.values()];
      const name = got && this.data!.rows[got.kind]?.[0];
      this.tell(name ? `${done}: ${name}` : done);
    }), FAILED).finally(() => { this.isBusy = false; });
  }
  private arrange(): void {
    if (this.isBusy) return;
    this.isBusy = true;
    void attempt(this.session, this.tell, this.session.ask("arrangeTalentBag").then((answer) => { this.used = []; this.changed(rules.bagOf(answer)); }), FAILED).finally(() => { this.isBusy = false; });
  }
  private readonly kindAt = (place: number): number => this.all?.bag.get(place)?.kind ?? 0;
  private put(place: number): void {
    const { used } = this;
    if (used.length >= WORKS[this.work]!.places.length) return this.tell("Các ô đã đủ đá. Bấm vào một viên bên trái để lấy ra.");
    if (!rules.isLeft(this.all!.bag, used, place)) return;
    if (used.length > 0 && !rules.areAlike(this.data!, this.kindAt(used[0]!), this.kindAt(place))) return this.tell("Xác nhận cấp độ và màu của Thiên Phú Thạch tương đồng");
    this.used = [...used, place];
    this.draw();
  }
  private move(from: number, to: number): void {
    if (from !== to && this.all?.bag.has(from)) void attempt(this.session, this.tell, this.session.ask("moveStoneBagToBag", from, to), FAILED);
  }

  private draw(): void {
    if (!this.box || !this.data || !this.all) return;
    const { data, all, session, used } = this;
    const last = Math.max(0, ...all.bag.keys());
    const pages = Math.max(1, Math.ceil(last / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.stones.replaceChildren(...Array.from({ length: ON_PAGE }, (_, index) => {
      const place = this.page * ON_PAGE + index + 1;
      const stones = all.bag.get(place);
      const left = (stones?.count ?? 0) - used.filter((one) => one === place).length;
      const element = stoneSlot(data, session, stones?.kind, left, stones ? () => this.put(place) : undefined);
      element.classList.toggle("unwanted", stones !== undefined && left === 0);
      element.draggable = stones !== undefined;
      element.addEventListener("dragstart", (event) => event.dataTransfer?.setData("text/plain", String(place)));
      /** A shut button takes no drops in some browsers, so an empty place is only quiet. */
      if (!stones) { element.disabled = false; element.tabIndex = -1; }
      element.addEventListener("dragover", (event) => event.preventDefault());
      element.addEventListener("drop", (event) => { event.preventDefault(); this.move(Number(event.dataTransfer?.getData("text/plain")), place); });
      return element;
    }));
    this.pages.show(this.page, pages);
    const places = WORKS[this.work]!.places.map(([x, y], index) => {
      const from = used[index];
      return at(stoneSlot(data, session, from === undefined ? undefined : this.kindAt(from), 1, from === undefined ? undefined : () => { this.used = used.filter((_, other) => other !== index); this.draw(); }), x, y);
    });
    this.bench.replaceChildren(...places, ...[this.fuse, this.change, this.breakUp][this.work]!.call(this));
  }
  private doing(words: string, [left, top, width]: readonly [number, number, number], isReady: boolean, done: () => void): HTMLButtonElement { return Object.assign(press(words, [left, top, width, 23], "plain", done), { disabled: !isReady }); }
  private readonly joined = (values: readonly number[]): string => values.join("|");

  private fuse(): readonly HTMLElement[] {
    const { used } = this;
    const level = this.data!.rows[this.kindAt(used[0] ?? 0)]?.[2] ?? 0;
    const need = rules.guidesFor(level);
    const has = [...this.session.things.values()].filter(({ equipment, template, place }) => !equipment && template === rules.GUIDE_STONE && place < 301).reduce((sum, { count }) => sum + count, 0);
    const words = level >= rules.MOST_LEVEL ? "Đá này đã ở cấp cao nhất" : this.withGuide && need > 0 ? `Cần dùng ${need}, đang có ${number.format(has)}` : "";
    return [tickBox(`Dùng ${this.guideName}`, [25, 119, 200, 22], this.withGuide, () => { this.withGuide = !this.withGuide; this.draw(); }), line(words, [25, 142, 106, 20], { color: YELLOW }),
      this.doing("Dung hợp", [132, 141, 64], used.length === rules.FUSED && level < rules.MOST_LEVEL, () => {
        if (this.withGuide && has < need) return this.tell("Số Định Hướng Phù cần cho dung hợp không đủ");
        this.run("upTalentStone", [this.joined(used), this.joined(used.map(this.kindAt)), this.withGuide], "Dung hợp thành công");
      })];
  }
  private change(): readonly HTMLElement[] {
    const { used } = this;
    return [this.doing("Tái thiết lập", [142, 138, 76], used.length === rules.CHANGED, () => this.run("resetTalentSlot", [this.joined(used.map(this.kindAt)), this.joined(used)], "Tái thiết lập thành công"))];
  }
  private breakUp(): readonly HTMLElement[] {
    const [place] = this.used;
    const stones = place === undefined ? undefined : this.all!.bag.get(place);
    const input = Object.assign(countInput(1, stones?.count ?? 1), { disabled: !stones });
    const worth = this.data!.rows[stones?.kind ?? 0]?.[4] ?? 0;
    const words = make("p", "line");
    words.style.color = YELLOW;
    const countNow = (): number => Math.min(stones?.count ?? 1, Math.max(1, Math.floor(Number(input.value)) || 1));
    const tellWorth = (): void => { words.textContent = stones ? `Nhận Điểm Anh Linh: ${number.format(worth * countNow())}` : ""; };
    input.addEventListener("input", tellWorth);
    tellWorth();
    return [at(words, 63, 85, 160, 20), line(`Điểm Anh Linh:${number.format(numberOf(this.session.self, "pvePoint"))}`, [63, 105, 160, 20], { color: YELLOW }), at(input, 63, 136, 72, 22), this.doing("Phân giải", [142, 138, 61], stones !== undefined, () => this.run("breakTalentStone", [place!, stones!.kind, countNow()], "Phân giải thành công"))];
  }
}
