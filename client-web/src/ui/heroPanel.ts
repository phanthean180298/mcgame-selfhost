/** The character window in the places of the original: what is worn, the numbers it gives, and the points still to give out. */
import "./heroPanel.css";
import { CLASSES, costOf, numberOf } from "../game/hero.ts";
import { isWithin, lying, Places } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { TitlePanel } from "./titlePanel.ts";
import { DecoratePanel } from "./decoratePanel.ts";
import { WardrobePanel } from "./wardrobePanel.ts";
import { portraitOf } from "../world/look.ts";
import { levels, number, titleTable } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { Figure } from "./figure.ts";
import { dragged, pressed, takesDrops } from "./carry.ts";
import { button, slot, tabs } from "./frame.ts";
import { isOn } from "../game/options.ts";
import { attempt, secondPassword } from "./ask.ts";
import { MountPanel } from "./mountPanel.ts";
import { at, dropWindow, originalWindow, showWindow, tick, tipOf } from "./original.ts";
import { details, fightNumbers, line, nowAndMost, Points, type PointPlaces } from "./points.ts";
import { see, type Seen } from "./itemView.ts";
import { setWords } from "./setWords.ts";
import { StarPage } from "./starPage.ts";

type Spot = readonly [place: number, name: string, x: number, y: number];
const SIZE = { width: 315, height: 460 };
const WORN: readonly Spot[] = [
  [1, "Mũ", 11, 10], [4, "Áo", 11, 46], [2, "Đai", 11, 82], [5, "Quần", 11, 119], [6, "Trang sức", 11, 155],
  [21, "Thời trang", 57, 83], [3, "Vũ khí", 57, 119], [14, "Phi hành", 57, 155],
  [22, "Cánh", 187, 83], [7, "Hộ thủ", 187, 119], [13, "Găng thu thập", 187, 155],
  [8, "Dây chuyền", 232, 10], [10, "Hộ vai", 232, 46], [9, "Nhẫn", 232, 82], [12, "Giày", 232, 119], [11, "Trang sức", 232, 155],
];
const ARTIFACTS: readonly Spot[] = [[15, "TK chính", 126, 84], [16, "TK phụ", 80, 22], [17, "TK phụ", 170, 22], [18, "TK phụ", 197, 107], [19, "TK phụ", 126, 153], [20, "TK phụ", 59, 107]];
/** The numbers stand below the worn things, outside of the well. */
const [LEFT, TOP] = [23, 245];
const RIGHT_ROWS = [8, 30, 52, 73, 95, 117, 139, 160].map((y) => TOP + y);
/** What everybody sees of the clothes and the wings, with the small boxes beside their places. */
const HIDDEN = [["dressHide", "Ẩn thời trang", 90], ["wingHide", "Ẩn cánh", 174]] as const;
const POINT_PLACES: PointPlaces = { name: LEFT, value: [LEFT + 37, 60], more: LEFT + 99, add: LEFT + 101, less: LEFT + 124, rows: [51, 73, 95, 117, 139, 160].map((y) => TOP + y), ten: [LEFT + 75, TOP + 160], give: [LEFT + 111, TOP + 160] };
/** What is won in the events, below the name in the original. */
const COINS: readonly (readonly [key: string, name: string])[] = [["btPnt", "Giác đấu"], ["dogM", "HC giác đấu"], ["cbM", "HC Achilles"], ["paPnt", "Đấu pet"], ["soulPnt", "Pha lê"], ["threePvpPnt", "HC dũng sĩ"], ["stoneSealPoint", "Bụi ấn thạch"], ["elementPnt", "Nguyên tố"], ["pvePoint", "Anh linh"], ["wisdonCrystal", "Trí thạch"], ["npPnt", "Tự nhiên"], ["mysteryCrystal", "Thần bí"]];

export class HeroPanel {
  private box: HTMLElement | undefined;
  private readonly worn = make("div", "hero-page worn-at");
  private readonly artifacts = make("div", "hero-page worn-at");
  private readonly who = make("div", "hero-page");
  private readonly numbers = make("div");
  private readonly sets = make("div");
  private readonly figure = new Figure(80, 175);
  private readonly points: Points;
  private readonly stars: StarPage;
  private readonly titles: TitlePanel;
  private readonly wardrobe: WardrobePanel;
  private readonly decorate: DecoratePanel;
  private readonly mounts: MountPanel;
  private turn = 0;
  private readonly drawSelf = (): void => { this.tellWho(); this.tellNumbers(); };
  private readonly drawThings = (): void => { void this.tellWorn().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly portrait: string, private readonly tell: (words: string) => void) {
    this.titles = new TitlePanel(session, ui, tell);
    this.wardrobe = new WardrobePanel(session, ui, tell);
    this.decorate = new DecoratePanel(session, ui, tell);
    this.mounts = new MountPanel(session, ui, tell);
    this.stars = new StarPage(session, ui, tell);
    this.points = new Points(POINT_PLACES, (draft) => session.givePoints(draft), tell);
  }

  toggle(): void {
    if (this.box) return this.close();
    const numbers = make("div", "", this.numbers, this.points.box);
    const shown = (visible: boolean) => (): void => { numbers.hidden = !visible; };
    const pages = [{ name: "Tr.bị", body: this.worn, shown: shown(true) }, { name: "Th.khí", body: this.artifacts, shown: shown(true) }, { name: "Tinh Cung", body: this.stars.view, shown: () => { numbers.hidden = true; this.stars.open(); } }, { name: "T.tính", body: this.who, shown: shown(false) }];
    const heads = tabs(pages).firstElementChild as HTMLElement;
    /** As in the original, the last tab opens a window of its own. */
    const ride = make("button", "word", "Thú cưỡi");
    ride.type = "button";
    ride.addEventListener("click", () => this.mounts.toggle());
    heads.append(ride);
    for (const head of heads.children) (head as HTMLElement).style.width = "47px";
    const row = button(this.session.inFront ? "Trước" : "Sau", "plain", () => {
      const front = !this.session.inFront;
      row.disabled = true;
      void attempt(this.session, this.tell, this.session.standInFront(front), "Chưa đổi được hàng đứng.").finally(() => { row.disabled = false; row.textContent = this.session.inFront ? "Trước" : "Sau"; });
    });
    row.classList.add("small");
    row.title = "Đứng hàng trước hoặc hàng sau khi đấu";
    const fold = make("button", "fold", "▸");
    Object.assign(fold, { type: "button", title: "Chỉ số chi tiết", ariaLabel: "Chỉ số chi tiết" });
    this.box = originalWindow("Nhân vật", SIZE, () => this.close(), at(heads, 20, 38), at(row, 257, 39, 42), at(make("div", "well", ...pages.map(({ body }) => body)), 15, 60, 285, 386), numbers, at(fold, 301, 184, undefined, 120));
    this.box.classList.add("person");
    const { box } = this;
    fold.addEventListener("click", () => this.explain(box.querySelector(".tip .details") ? undefined : make("section", "", make("h3", "", "Chỉ số chi tiết"), details(this.session.self))));
    this.points.reset(this.session.self);
    this.session.selfChanged.add(this.drawSelf);
    this.session.thingsChanged.add(this.drawThings);
    this.session.settingsChanged.add(this.drawThings);
    this.drawSelf();
    this.drawThings();
    showWindow(this.ui, this.box);
  }
  close(): void {
    this.turn += 1;
    this.stars.close();
    this.session.selfChanged.delete(this.drawSelf);
    this.session.thingsChanged.delete(this.drawThings);
    this.session.settingsChanged.delete(this.drawThings);
    dropWindow(this.box);
    this.box = undefined;
  }
  private explain(words: HTMLElement | undefined, chosen?: Element | null): void {
    if (this.box) tipOf(this.box, words, chosen, () => this.explain(undefined));
  }

  private tellNumbers(): void {
    const { self } = this.session;
    this.numbers.replaceChildren(...line("HP", nowAndMost(self, "currentHp", "finalHp"), [LEFT, TOP + 8], [LEFT + 37, 104]), ...line("MP", nowAndMost(self, "currentMp", "finalMp"), [LEFT, TOP + 30], [LEFT + 37, 104]),
      ...fightNumbers(self, LEFT + 158, RIGHT_ROWS, [LEFT + 222, 46], true));
    this.sets.replaceChildren(...setWords(self, [46, 13], [163, 13]));
    this.points.draw(self);
  }
  private tellWho(): void {
    const { self } = this.session;
    this.figure.show(String(self.resCode ?? ""), numberOf(self, "colorCode"));
    const level = numberOf(self, "level");
    const count = (key: string): string => number.format(numberOf(self, key));
    const both = (key: string, most: string): string => `${count(key)}/${count(most)}`;
    const face = at(Object.assign(make("img", "hero-face"), { src: portraitOf(this.portrait) ?? "", alt: "" }), 10, 10, 104, 104);
    const exp = at(make("p", "soft"), 10, 122, 104);
    const up = button("Up", "plain", () => this.askSecond());
    up.classList.add("small");
    up.ariaLabel = "Thăng cấp";
    up.hidden = true;
    const change = button("D.hiệu", "plain", () => this.titles.toggle());
    change.classList.add("small");
    const title = line("", "", [125, 76], [169, 105])[1]!;
    const rows: readonly (readonly [string, string])[] = [["Tên", String(self.name ?? "")], ["Nghề", CLASSES[numberOf(self, "classId")] ?? ""], ["Cấp", String(level)], ["", ""], ["C.tích", count("expBattle")], ["PK", count("pk")],
      ["N.khí", count("pop")], ["D.tiếng", count("chival")], ["N.lượng", both("actpoint", "maxActpoint")], ["Sức lực", both("vigor", "maxVigor")]];
    this.who.replaceChildren(face, exp, ...rows.flatMap(([name, words], index) => name === "" ? [title] : line(name, words, [125, 10 + index * 22], [169, name === "Cấp" ? 50 : 105])), at(up, 224, 53, 40, 19), at(change, 122, 75, 44, 19),
      ...COINS.flatMap(([key, name], index) => line(name, count(key), [index < 6 ? 10 : 146, 238 + (index % 6) * 23], [index < 6 ? 77 : 213, 60])));
    titleTable().then((all) => { title.textContent = all[numberOf(self, "t")]?.name ?? ""; }).catch((error: unknown) => console.warn("The titles could not be read.", error));
    levels().then((all) => {
      const [have, cost] = [numberOf(self, "expSkill"), costOf(all, level)];
      exp.textContent = `Kinh nghiệm\n${number.format(have)}${cost ? ` / ${number.format(cost)}` : ""}`;
      up.hidden = !cost || have < cost;
    }).catch((error: unknown) => { exp.textContent = wordsOf(error); });
  }
  /** Going up a level is asked for with the second password, as in the original. */
  private askSecond(): void {
    const word = secondPassword();
    const form = make("form", "ask", make("h3", "", "Xác nhận thăng cấp?"), word, make("div", "row", button("Thôi", "plain", () => this.explain(undefined)), Object.assign(button("Đồng ý", "main", () => undefined), { type: "submit" })));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      form.inert = true;
      this.session.levelUp(word.value).then((done) => {
        this.tell(done ? "Đã thăng cấp." : "Chưa thăng cấp được. Hãy xem lại mật khẩu cấp 2.");
        form.inert = false;
        if (done) this.explain(undefined);
      }).catch((error: unknown) => { form.inert = false; this.tell(wordsOf(error)); });
    });
    this.explain(form);
    word.focus();
  }

  private async tellWorn(): Promise<void> {
    const turn = ++this.turn;
    const seen = new Map((await Promise.all([...lying(this.session.things, Places.worn).values()].map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn || !this.box) return;
    this.worn.replaceChildren(at(this.figure.view, 101, 14), this.sets, ...WORN.map((spot) => this.place(spot, seen)), ...HIDDEN.map(([key, words, x]) => this.hider(key, words, x)), this.opener("Tủ đồ", 92, 42, () => this.wardrobe.toggle()), this.opener("Hồn Khí", 137, 52, () => this.decorate.toggle()));
    this.artifacts.replaceChildren(...ARTIFACTS.map((spot) => this.place(spot, seen)));
  }
  private place([place, name, x, y]: Spot, seen: ReadonlyMap<number, Seen>): HTMLElement {
    const one = seen.get(place);
    const element = at(slot(one?.item, one && (() => pressed({ place, picture: one.item.picture }, () => this.takeOff(one)))), x, y);
    element.dataset.place = String(place);
    if (!one) { element.ariaLabel = `${name}: trống`; element.append(make("span", "", name)); element.disabled = false; element.tabIndex = -1; }
    takesDrops(element, (from) => this.wear(from));
    if (!one) return element;
    dragged(element, place);
    element.addEventListener("contextmenu", (event) => { event.preventDefault(); this.takeOff(one); });
    return element;
  }
  private hider(key: "dressHide" | "wingHide", words: string, x: number): HTMLElement {
    const hidden = isOn(this.session.settings[key]);
    const box = tick("", hidden, () => {
      box.disabled = true;
      void attempt(this.session, this.tell, this.session.setOptions({ [key]: !hidden }), "Chưa đổi được. Hãy thử lại.").finally(() => { box.disabled = false; });
    });
    Object.assign(box, { title: words, ariaLabel: words });
    return at(box, x, 81);
  }
  private opener(name: string, x: number, width: number, open: () => void): HTMLElement {
    const press = button(name, "plain", open);
    press.classList.add("small");
    return at(press, x, 175, width, 20);
  }
  private takeOff({ thing, item }: Seen): void {
    this.session.takeOff(thing.id).then(() => this.tell(`Đã tháo ${item.name}.`)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  /** A thing of the bag that is put on a place is worn. The server knows where it belongs. */
  private wear(from: number): void {
    const thing = [...this.session.things.values()].find(({ place }) => place === from);
    if (thing && isWithin(from, Places.bag)) void attempt(this.session, this.tell, this.session.wear(thing.id), "Chưa mặc được.");
  }
}
