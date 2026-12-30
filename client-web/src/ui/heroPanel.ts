/** The character window in the places of the original: what is worn, the numbers it gives, and the points still to give out. */
import "./heroPanel.css";
import { numberOf } from "../game/hero.ts";
import { LEAST_LEVEL } from "../game/stars.ts";
import { isWithin, lying, Places } from "../game/items.ts";
import { isArtifact } from "../game/repair.ts";
import type { Session } from "../game/session.ts";
import { TitlePanel } from "./titlePanel.ts";
import { DecoratePanel } from "./decoratePanel.ts";
import { WardrobePanel } from "./wardrobePanel.ts";
import { bodyShape } from "./bodyShape.ts";
import { make, wordsOf } from "./dom.ts";
import { dragged, pressed, takesDrops } from "./carry.ts";
import { slot, tabs } from "./frame.ts";
import { isOn } from "../game/options.ts";
import { ArtifactRepair } from "./artifactRepair.ts";
import { attempt } from "./ask.ts";
import { HERO_DETAILS } from "./detailRows.ts";
import { line as exactLine, press, tabsAt } from "./exact.ts";
import { HeroWho } from "./heroWho.ts";
import { hint } from "./hover.ts";
import { MountPanel } from "./mountPanel.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { details, fightNumbers, line, nowAndMost, Points, type PointPlaces } from "./points.ts";
import { see, type Seen } from "./itemView.ts";
import { setWords } from "./setWords.ts";
import { StarPage } from "./starPage.ts";

type Spot = readonly [place: number, name: string, x: number, y: number];
const SIZE = { width: 315, height: 460 };
const WORN: readonly Spot[] = [
  [1, "Mũ", 11, 10], [4, "Áo", 11, 46], [2, "Đai", 11, 82], [5, "Quần", 11, 120], [6, "Trang\nsức", 11, 156],
  [21, "Thời\ntrang", 57, 83], [3, "Vũ\nkhí", 57, 119], [14, "Phi\nhành", 57, 156],
  [22, "Cánh", 187, 82], [7, "Hộ\nthủ", 187, 119], [13, "Găng\nthu thập", 187, 156],
  [8, "Dây\nchuyền", 232, 10], [10, "Hộ\nvai", 232, 46], [9, "Nhẫn", 232, 82], [12, "Giày", 232, 119], [11, "Trang\nsức", 232, 155],
];
const ARTIFACTS: readonly Spot[] = [[15, "TK chính", 126, 84], [16, "TK phụ", 80, 22], [17, "TK phụ", 170, 22], [18, "TK phụ", 197, 107], [19, "TK phụ", 126, 157], [20, "TK phụ", 59, 107]];
/** The numbers stand below the worn things, outside of the well. */
const [LEFT, TOP] = [15, 241];
/** Both columns share their rows, 22 dots apart. The original is a dot or two uneven here; Phan asked for straight ones on 30 Dec 2026. */
const ROWS = Array.from({ length: 8 }, (_, index) => TOP + 8 + 22 * index);
/** What everybody sees of the clothes and the wings, with the small boxes beside their places. */
const HIDDEN = [["dressHide", "Chọn ẩn bộ thời trang", 90], ["wingHide", "Chọn ẩn cánh", 174]] as const;
const POINT_PLACES: PointPlaces = { name: LEFT, value: [LEFT + 37, 60], more: [LEFT + 72, 28], inField: false, add: LEFT + 101, less: LEFT + 124, rows: ROWS.slice(2), ten: [LEFT + 75, ROWS[7]! + 1], give: [LEFT + 112, ROWS[7]! - 0.5, 30] };
/** The tabs, and the window with the rare numbers that folds out at the right side. */
const TABS = [45, 45, 45, 45, 45];
const DETAIL_SIZE = { width: 300, height: 380 };
const ROW_STEP = 21;
const ARTIFACT_LEVEL = 50;

export class HeroPanel {
  private box: HTMLElement | undefined;
  private readonly worn = make("div", "hero-page worn-at");
  private readonly artifacts = make("div", "hero-page worn-at");
  private readonly who: HeroWho;
  private more: HTMLElement | undefined;
  private readonly numbers = make("div");
  private readonly sets = make("div");
  private readonly divine = make("div");
  private readonly shape = make("div");
  private readonly points: Points;
  private readonly stars: StarPage;
  private readonly titles: TitlePanel;
  private readonly repair: ArtifactRepair;
  private readonly wardrobe: WardrobePanel;
  private readonly decorate: DecoratePanel;
  private readonly mounts: MountPanel;
  private turn = 0;
  private readonly drawSelf = (): void => { this.who.draw(); this.tellNumbers(); this.tellMore(); };
  private readonly drawThings = (): void => { void this.tellWorn().catch((error: unknown) => this.tell(wordsOf(error))); };

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.titles = new TitlePanel(session, ui, tell);
    this.repair = new ArtifactRepair(session, tell);
    this.who = new HeroWho(session, ui, tell, () => this.titles.toggle());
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
    const pages = [{ name: "Tr.bị", body: this.worn, shown: shown(true) }, { name: "Th.khí", body: this.artifacts, shown: shown(true), refuses: this.below(ARTIFACT_LEVEL, "Cần đạt cấp 50 mới có thể trang bị thần khí") }, { name: "Tinh Cung", body: this.stars.view, refuses: this.below(LEAST_LEVEL, "Cấp 80 trở lên mới kích hoạt được hệ thống Tinh Cung"), shown: () => { numbers.hidden = true; this.stars.open(); } }, { name: "T.tính", body: this.who.view, shown: shown(false) }];
    const heads = tabs(pages).firstElementChild as HTMLElement;
    /** As in the original, the last tab opens a window of its own. */
    const ride = make("button", "word", "Thú Cưỡi");
    ride.type = "button";
    ride.addEventListener("click", () => this.mounts.toggle());
    heads.append(ride);
    const row = make("button", "battle-place", this.session.inFront ? "Trước" : "Sau");
    row.type = "button";
    row.addEventListener("click", () => {
      const front = !this.session.inFront;
      row.disabled = true;
      void attempt(this.session, this.tell, this.session.standInFront(front), "Chưa đổi được hàng đứng.").finally(() => { row.disabled = false; row.textContent = this.session.inFront ? "Trước" : "Sau"; });
    });
    const fold = Object.assign(make("button", "fold"), { type: "button", ariaLabel: "Chi tiết" });
    fold.addEventListener("click", () => this.toggleMore());
    this.box = originalWindow("Nhân vật", SIZE, () => this.close(), tabsAt(heads, 24, 40, TABS), hint(at(row, 260, 38, 40, 19), "Nút đổi vị trí chiến đấu"), at(make("div", "well", ...pages.map(({ body }) => body)), 15, 59, 285, 385), numbers, at(fold, 303, 147, 12, 155));
    this.box.classList.add("person");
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
    dropWindow(this.more);
    dropWindow(this.box);
    this.more = undefined;
    this.box = undefined;
  }
  private below(least: number, words: string): () => boolean {
    return () => {
      if (numberOf(this.session.self, "level") >= least) return false;
      this.tell(words);
      return true;
    };
  }
  /** "Chi tiết" stands beside this window and goes away with it. */
  private toggleMore(): void {
    this.box?.querySelector(".fold")?.setAttribute("aria-expanded", String(!this.more));
    if (this.more) { dropWindow(this.more); this.more = undefined; return; }
    this.more = originalWindow("Chi tiết", DETAIL_SIZE, () => this.toggleMore());
    this.tellMore();
    showWindow(this.ui, this.more, this.box);
  }
  private tellMore(): void {
    if (!this.more) return;
    this.more.querySelector(".details")?.remove();
    this.more.append(at(details(this.session.self, HERO_DETAILS, ROW_STEP), 14, 38, 272, 332));
  }
  private tellNumbers(): void {
    const { self } = this.session;
    this.numbers.replaceChildren(...line("HP", nowAndMost(self, "currentHp", "finalHp"), [LEFT, ROWS[0]!], [LEFT + 37, 105]), ...line("MP", nowAndMost(self, "currentMp", "finalMp"), [LEFT, ROWS[1]!], [LEFT + 37, 105]),
      ...fightNumbers(self, LEFT + 150, ROWS, [LEFT + 218, 52], 10));
    this.divine.replaceChildren(exactLine(`Thần tu: ${numberOf(self, "spirituality")}`, [17, 172, 103, 18], { color: "#36ccd5" }));
    this.shape.replaceChildren(bodyShape(self, 100, 16));
    this.sets.replaceChildren(...setWords(self, [46, 13], [163, 13]));
    this.points.draw(self);
  }
  private async tellWorn(): Promise<void> {
    const turn = ++this.turn;
    const seen = new Map((await Promise.all([...lying(this.session.things, Places.worn).values()].map(see))).map((one) => [one.thing.place, one]));
    if (turn !== this.turn || !this.box) return;
    this.worn.replaceChildren(this.shape, this.sets, ...WORN.map((spot) => this.place(spot, seen)), ...HIDDEN.map(([key, words, x]) => this.hider(key, words, x)), press("Tủ đồ", [92, 175, 42, 23], "plain", () => this.wardrobe.toggle()), press("Hồn Khí", [136, 175, 54, 23], "plain", () => this.decorate.toggle()));
    this.artifacts.replaceChildren(...ARTIFACTS.map((spot) => this.place(spot, seen)), this.divine, this.repair.button([225, 165, 50, 23]));
  }
  private place([place, name, x, y]: Spot, seen: ReadonlyMap<number, Seen>): HTMLElement {
    const one = seen.get(place);
    const element = at(slot(one?.item, one && (() => this.touch(one, () => pressed({ place, picture: one.item.picture }, () => this.takeOff(one))))), x, y);
    element.dataset.place = String(place);
    if (!one) { element.ariaLabel = `${name.replace("\n", " ")}: trống`; element.append(make("span", "", name)); element.disabled = false; element.tabIndex = -1; }
    takesDrops(element, (from) => this.wear(from));
    if (!one) return element;
    dragged(element, place);
    element.addEventListener("contextmenu", (event) => { event.preventDefault(); this.takeOff(one); });
    return element;
  }
  /** The hammer comes before lifting a thing. */
  private touch({ thing }: Seen, otherwise: () => void): void {
    if (!isArtifact(thing.place) || !this.repair.takes(thing)) otherwise();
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
  private takeOff({ thing, item }: Seen): void {
    this.session.takeOff(thing.id).then(() => this.tell(`Đã tháo ${item.name}.`)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  /** A thing of the bag that is put on a place is worn. The server knows where it belongs. */
  private wear(from: number): void {
    const thing = [...this.session.things.values()].find(({ place }) => place === from);
    if (thing && isWithin(from, Places.bag)) void attempt(this.session, this.tell, this.session.wear(thing.id), "Chưa mặc được.");
  }
}
