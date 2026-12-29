/** What another player wears and is (CharactorInfoPanel), with the small things one can do to them. */
import "./personPanel.css";
import { dict, type Dict } from "../game/battle.ts";
import { CLASSES, CLASS_RANKS, numberOf } from "../game/hero.ts";
import { thingsOf } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { askBox, askWord, attempt, countInput } from "./ask.ts";
import { bodyShape } from "./bodyShape.ts";
import { number } from "./data.ts";
import { make } from "./dom.ts";
import { line, press, tabsAt, type Spot } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see, type Seen } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow, tipOf } from "./original.ts";
import { setWords } from "./setWords.ts";
import { tabRow } from "./tables.ts";

type Place = readonly [place: number, name: string, x: number, y: number];
const WORN: readonly Place[] = [
  [1, "Mũ", 25, 217], [4, "Áo", 25, 253], [2, "Đai", 25, 289], [5, "Quần", 25, 325], [6, "Trang sức", 25, 361], [21, "Thời trang", 68, 289], [3, "Vũ khí", 68, 325], [14, "Phi hành", 68, 361],
  [22, "Cánh", 198, 289], [7, "Trợ thủ", 198, 325], [13, "Trang bị Đào khoáng", 198, 361], [8, "Dây chuyền", 241, 217], [10, "Hộ vai", 241, 253], [9, "Nhẫn", 241, 289], [12, "Giày", 241, 325], [11, "Trang sức", 241, 361],
];
const ARTIFACTS: readonly Place[] = [[15, "TK chính", 132, 292], [16, "TK phụ1", 86, 230], [17, "TK phụ2", 176, 230], [18, "TK phụ3", 203, 315], [19, "TK phụ4", 132, 365], [20, "TK phụ5", 65, 315]];
/** The words for whole sets stand in the page of what is worn, which starts here. */
const SETS = [[53, 214], [173, 213]] as const;
const SHAPE = [112, 221] as const;
/** The picture for this window stands so far behind the large one in the tables. */
const SMALLER = 200_000;
const pictureOf = (code: number): string => (code > 0 ? `/art/guide/person${String(code + SMALLER).slice(4)}.jpg` : "");
const NO_GUILD = "Không bang hội";
const LEAST_GUILD_LEVEL = 30;
/** The small things that are used on somebody: their numbers in the item table, the month ones too. */
const USES = [
  { picture: "personseek", x: 52, name: "Dùng Thiên Nhãn Phù", things: [1033, 1482], none: "Bạn không có Thiên Nhãn Phù có thể dùng", call: "useSeek" },
  { picture: "persontrack", x: 69, name: "Dùng Truy Hồn Phù", things: [1034, 1483], none: "Bạn không có Truy Hồn Phù có thể dùng", call: "useTrack" },
  { picture: "personflower", x: 86, name: "Tặng hoa", things: [724], none: "Bạn không có hoa có thể tặng.", call: "addPopNum", count: "Chọn số hoa cần tặng:", step: 1 },
  { picture: "personegg", x: 103, name: "Ném trứng", things: [783], none: "Bạn không có trứng có thể dùng.", call: "delPopNum", count: "Chọn số trứng cần dùng:", step: -1 },
] as const;
export interface PersonDeeds { befriend(name: string): void; toGuild(id: string): void; whisper(name: string): void; group(id: string): void; readonly hasGuild: () => boolean }

export class PersonWindow {
  private box: HTMLElement | undefined;
  private readonly body = make("div");
  private about: Dict = {};
  private seen: ReadonlyMap<number, Seen> = new Map();
  private page = 0;
  private chosen = 0;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly deeds: PersonDeeds, private readonly tell: (words: string) => void) {}

  show(id: string): void { void attempt(this.session, this.tell, this.load(id), "Chưa xem được thông tin người này."); }
  /** How somebody looks who may stand on another map. */
  async lookOf(id: string): Promise<readonly [look: string, hue: number]> {
    const data = dict(dict(await this.session.ask("showChaInfo", Number(id))).data);
    return [String(data.resCode ?? ""), numberOf(data, "colorCode")];
  }
  private async load(id: string): Promise<void> {
    const about = dict(await this.session.ask("showChaInfo", Number(id)));
    if (dict(about.data).id === undefined) return this.tell("Người chơi này không online.");
    const things = thingsOf(Object.values(dict(about.equiptList)));
    this.seen = new Map((await Promise.all([...things.values()].map(see))).map((one) => [one.thing.place, one]));
    this.about = about;
    [this.page, this.chosen] = [0, 0];
    this.open();
  }
  private open(): void {
    dropWindow(this.box);
    const data = dict(this.about.data);
    const [id, name] = [String(data.id), String(data.name ?? "")];
    const guild = String(this.about.guild ?? "");
    const toGuild = press("Mời bang", [97, 407, 80, 23], "main", () => this.inviteToGuild(id, numberOf(data, "level")));
    toGuild.disabled = guild !== NO_GUILD;
    const pages = tabsAt(tabRow("Trang bị", [{ name: "Trang bị" }, { name: "Thần khí" }], (page) => { [this.page, this.chosen] = [page, 0]; this.draw(); }), 25, 193, [40, 46]);
    this.box = originalWindow("Nhân vật", { width: 300, height: 450 }, () => this.close(), at(make("div", "well"), 15, 35, 270, 370), at(make("div", "well"), 123, 40, 152, 148),
      at(Object.assign(make("img", "person-face"), { src: pictureOf(numberOf(data, "imgCode")), alt: "" }), 20, 40, 100, 130), this.body, pages,
      press("Phong ấn bảo thạch", [115, 193, 80, 23], "main", () => this.tell("Chưa có thông tin")), press("Quan sát thành tựu", [196, 193, 80, 23], "main", () => this.tell("Chưa có thông tin")),
      press("Kết bạn", [15, 407, 80, 23], "main", () => this.deeds.befriend(name)), toGuild, press("Chat", [180, 407, 50, 23], "main", () => this.deeds.whisper(name)), press("Nhóm", [235, 407, 50, 23], "main", () => this.deeds.group(id)));
    this.box.classList.add("other-person");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void { dropWindow(this.box); this.box = undefined; }
  private inviteToGuild(id: string, level: number): void {
    if (!this.deeds.hasGuild()) return askBox(this.ui, "Bang Hội", "Bạn chưa có bang hội.", "Đồng ý", () => undefined);
    if (level < LEAST_GUILD_LEVEL) return this.tell("Người chơi dưới cấp 30 không thể gia nhập bang.");
    this.deeds.toGuild(id);
  }
  private draw(): void {
    if (!this.box) return;
    const data = dict(this.about.data);
    const count = (key: string): string => number.format(Math.max(0, numberOf(data, key)));
    const rank = CLASS_RANKS[numberOf(data, "cl")];
    const rows: readonly (readonly [string, string])[] = [
      ["Tên", String(data.name ?? "")], ["Nghề", [rank, CLASSES[numberOf(data, "classId")]].filter(Boolean).join(" ")], ["Cấp", count("level")], ["Bang", String(this.about.guild ?? "")],
      ["DH", ""], ["PK", count("honor")], ["Nhân khí", number.format(numberOf(data, "pop"))], ["Danh tiếng", count("chival")],
    ];
    const spot = (index: number, left: number, width: number): Spot => [left, 43 + index * 18, width, 18];
    this.body.replaceChildren(...rows.flatMap(([name, words], index) => [line(name, spot(index, 127, 44)), line(words, spot(index, 171, 102))]),
      ...(numberOf(data, "honor") < 0 ? [line("[Wanted]", [18, 172, 40, 18], { color: "#f00", size: 10 })] : []), ...USES.map((use) => this.use(use)),
      ...(this.page === 0 ? [bodyShape(data, ...SHAPE), ...setWords(data, SETS[0], SETS[1])] : []), ...(this.page === 0 ? WORN : ARTIFACTS).map((place) => this.place(place)));
    const one = this.seen.get(this.chosen);
    tipOf(this.box, one && explain(one), one && this.box.querySelector(`[data-place="${this.chosen}"]`), () => { this.chosen = 0; this.draw(); });
  }
  private place([place, name, x, y]: Place): HTMLElement {
    const one = this.seen.get(place);
    const element = at(slot(one?.item, one && (() => { this.chosen = this.chosen === place ? 0 : place; this.draw(); })), x, y);
    element.dataset.place = String(place);
    if (!one) { element.ariaLabel = `${name}: trống`; element.append(make("span", "", name)); element.disabled = false; element.tabIndex = -1; }
    return element;
  }
  private use(use: (typeof USES)[number]): HTMLElement {
    const element = hint(at(make("button", `person-use ${use.picture}`), use.x, 172, 15, 15), use.name);
    Object.assign(element, { type: "button", ariaLabel: use.name });
    element.addEventListener("click", () => {
      const have = [...this.session.things.values()].filter((one) => !one.equipment && (use.things as readonly number[]).includes(one.template)).reduce((sum, one) => sum + one.count, 0);
      if (have <= 0) return this.tell(use.none);
      const data = dict(this.about.data);
      if (!("count" in use)) return this.session.sendOnly(use.call, String(data.name ?? ""));
      askWord(this.ui, use.name, use.count, countInput(1, have), "Đồng ý", (word) => {
        const count = Math.floor(Number(word));
        this.session.sendOnly(use.call, String(data.name ?? ""), count);
        this.about = { ...this.about, data: { ...data, pop: numberOf(data, "pop") + use.step * count } };
        this.draw();
      });
    });
    return element;
  }
}
