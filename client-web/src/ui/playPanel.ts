/** "Cách chơi đề nghị" of the original, 650x450 (GameIntroPanel): what there is to do, who gives it and when, the pets on sale, the gifts, the news and the points of the day. */
import "./playPanel.css";
import type { Diary } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { dailyData, guides, plays, type Link, type Plays } from "./data.ts";
import type { DiaryPage } from "./diaryPage.ts";
import { make, wordsOf } from "./dom.ts";
import { press, tabsAt } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { playCards } from "./playCards.ts";
import { PlayGains } from "./playGains.ts";
import { PlayLists } from "./playLists.ts";
import { PlayPets } from "./playPets.ts";
import { isUpright, tabRow } from "./tables.ts";

type Page = keyof Plays | "pets" | "gains" | "news" | "points";
const PAGES: readonly (readonly [name: string, page: Page])[] = [
  ["Sự kiện", "events"], ["Pet", "pets"], ["Luyện cấp", "levels"], ["Kiếm tiền", "money"], ["Tầm bảo", "treasure"], ["Thi đấu", "sports"], ["Phụ bản", "dungeons"], ["BOSS", "bosses"], ["Lợi ích", "gains"], ["Thông báo", "news"], ["Độ năng nổ", "points"],
];
const NO_NEWS = "Hiện chưa có thông báo sự kiện.";
const [WIDE, UPRIGHT] = [{ width: 650, height: 450 }, { width: 340, height: 600 }];
const [TAB, TAB_UPRIGHT] = [51, 52];
/** On an upright phone these pages keep the places of the original and are drawn smaller. */
const LARGE: readonly Page[] = ["pets", "gains", "news", "points"];
export interface PlayDoors { readonly travel: (goal: Goal) => Promise<void>; readonly help: (id: string) => void }

export class PlayPanel {
  private box: HTMLElement | undefined;
  private all: Plays | undefined;
  private page: Page = "events";
  private news = "";
  private isOld = true;
  private readonly sheet = make("div", "play-page");
  private readonly pets: PlayPets;
  private readonly gains: PlayGains;
  private readonly lists: PlayLists;
  private readonly redraw = (): void => { if (this.page === "points") this.points(); };
  constructor(session: Session, private readonly ui: HTMLElement, private readonly doors: PlayDoors, private readonly tell: (words: string) => void, private readonly diary: Diary, private readonly doing: DiaryPage) {
    const show = (page: Page) => (inside: readonly HTMLElement[]): void => { if (this.page === page) this.sheet.replaceChildren(...inside); };
    this.pets = new PlayPets(session, ui, tell, show("pets"));
    this.gains = new PlayGains(session, tell, show("gains"));
    this.lists = new PlayLists(() => Number(session.self.level ?? 0), this.follow, (inside) => this.sheet.replaceChildren(...inside));
  }

  toggle(): void {
    if (this.box) return this.close();
    this.show();
  }
  /** Opens at "Lợi ích", where "Phúc lợi mỗi ngày" leads. */
  showGains(): void { this.close(); this.show("gains"); }
  private show(page: Page = "events"): void {
    Promise.all([plays(), guides(), dailyData()]).then(([all, { news }, { tasks }]) => {
      [this.all, this.news, this.doing.tasks] = [all, news, tasks];
      this.open(page);
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private open(page: Page): void {
    if (this.box) return;
    const isPhone = isUpright();
    const row = tabRow("Cách chơi", PAGES.map(([name]) => ({ name })), (index) => this.choose(PAGES[index]![1]));
    const tabs = isPhone ? tabsAt(row, 11, 40, PAGES.map(() => TAB_UPRIGHT)) : tabsAt(row, 14, 46, PAGES.map(() => TAB));
    const frame = isPhone ? at(make("div", "well"), 8, 88, 324, 502) : at(make("div", "well"), 10, 65, 630, 365);
    this.box = originalWindow("Cách chơi đề nghị", isPhone ? UPRIGHT : WIDE, () => this.close(), frame, tabs, this.sheet);
    this.box.classList.add("play");
    this.box.classList.toggle("upright", isPhone);
    this.diary.changed.add(this.redraw);
    showWindow(this.ui, this.box);
    row.querySelectorAll<HTMLButtonElement>("button")[PAGES.findIndex(([, one]) => one === page)]?.click();
    if (page === PAGES[0]![1]) this.choose(page);
  }
  private readonly follow = ({ goal, help }: Link): void => {
    if (help !== undefined) return this.doors.help(help);
    if (goal) this.doors.travel(goal).then(() => this.close()).catch((error: unknown) => this.tell(wordsOf(error)));
  };
  private choose(page: Page): void {
    this.page = page;
    this.sheet.classList.toggle("large", LARGE.includes(page));
    this.sheet.replaceChildren();
    this.lists.reset();
    const all = this.all!;
    if (page === "events" || page === "dungeons" || page === "bosses") this.lists.draw(page, all[page], isUpright());
    else if (page === "pets") this.pets.draw().catch((error: unknown) => this.tell(wordsOf(error)));
    else if (page === "gains") this.gains.draw();
    else if (page === "news") this.tidings();
    else if (page === "points") { this.points(); this.doing.load(); }
    else this.sheet.replaceChildren(...playCards(all[page], isUpright(), this.follow));
  }
  private points(): void { this.sheet.replaceChildren(...this.doing.draw(false)); }
  private tidings(): void {
    const turn = (isOld: boolean) => (): void => { this.isOld = isOld; this.tidings(); };
    this.sheet.replaceChildren(at(make("div", "play-news"), 30, 85, 590, 325), at(make("p", "scroll play-words", this.isOld ? this.news : NO_NEWS), 50, 105, 550, 285),
      press("Cập nhật", [240, 395, 75, 25], this.isOld ? "main" : "plain", turn(true)), press("Sự kiện", [335, 395, 75, 25], this.isOld ? "plain" : "main", turn(false)));
  }
  private close(): void {
    this.diary.changed.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
}
