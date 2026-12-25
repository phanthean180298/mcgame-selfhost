/** "How to play" in the places of the original: what there is to do, who gives it, and when. */
import "./guidePanels.css";
import type { Diary } from "../game/daily.ts";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { dailyData, guides, type Guides, type Play } from "./data.ts";
import type { DiaryPage } from "./diaryPage.ts";
import { make, wordsOf } from "./dom.ts";
import { press } from "./exact.ts";
import { button } from "./frame.ts";
import { at, dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { PlayGains } from "./playGains.ts";
import { PlayPets } from "./playPets.ts";
import { isUpright, tabRow, table } from "./tables.ts";

/** The pages behind the lists, in the places of the original. */
const PETS = 1;
const [GAINS, NEWS, POINTS] = ["Lợi ích", "Thông báo", "Độ năng nổ"];
const HELPS = [GAINS!, NEWS!, POINTS!];
const NO_NEWS = "Hiện chưa có thông báo sự kiện.";
const [EVENTS, BOSSES] = ["Sự kiện", "BOSS"];

export class PlayPanel {
  private box: HTMLElement | undefined;
  private all: Guides["plays"] = [];
  private tab = 0;
  private onlyMine = false;
  private chosen: Play | undefined;
  private readonly filter = make("div", "filter");
  private readonly list = make("div", "scroll list");
  private readonly about = make("div", "well about");
  /** The name of the page on show, or nothing while a list is. */
  private page = "";
  private news = "";
  private isOld = true;
  private readonly sheet = make("div", "play-page");
  private readonly pets: PlayPets;
  private readonly gains: PlayGains;
  private readonly redraw = (): void => { if (this.page === POINTS) this.points(); };
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly travel: (goal: Goal) => Promise<void>, private readonly tell: (words: string) => void, private readonly diary: Diary, private readonly doing: DiaryPage) {
    this.pets = new PlayPets(session, ui, tell, (inside) => { if (this.page === "Pet") this.sheet.replaceChildren(...inside); });
    this.gains = new PlayGains(session, tell, (inside) => this.sheet.replaceChildren(...inside));
  }

  toggle(): void {
    if (this.box) return this.close();
    this.show();
  }
  /** Opens at "Lợi ích", where "Phúc lợi mỗi ngày" leads. */
  showGains(): void { this.close(); this.show(GAINS); }
  private show(page = ""): void {
    Promise.all([guides(), dailyData()]).then(([{ plays, news }, { tasks }]) => {
      [this.news, this.doing.tasks] = [news, tasks];
      this.open(plays);
      if (page) [...this.box!.querySelectorAll<HTMLButtonElement>(".tabs button")].find(({ textContent }) => textContent === page)?.click();
    }).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private open(plays: Guides["plays"]): void {
    if (this.box) return;
    [this.all, this.tab] = [plays, 0];
    const names = plays.map(([name]) => name);
    /** The tab of the pets stands second, as in the original. */
    const all = [...names.slice(0, PETS), "Pet", ...names.slice(PETS), ...HELPS];
    const tabs = tabRow("Cách chơi", all.map((name) => ({ name })), (index) => this.choose(all[index]!, names.indexOf(all[index]!)));
    this.box = originalWindow("Cách chơi đề nghị", isUpright() ? { width: 340, height: 600 } : { width: 650, height: 450 }, () => this.close(), tabs, make("div", "well", make("div", "well left", this.filter, this.list), this.about), this.sheet);
    this.box.classList.add("play");
    this.choose(names[0]!, 0);
    this.diary.changed.add(this.redraw);
    showWindow(this.ui, this.box);
  }
  private choose(name: string, list: number): void {
    this.page = list < 0 ? name : "";
    this.box!.classList.toggle("paged", list < 0);
    this.sheet.replaceChildren();
    if (list >= 0) {
      [this.tab, this.chosen, this.list.scrollTop] = [list, undefined, 0];
      this.draw();
    } else if (name === GAINS) this.gains.draw();
    else if (name === NEWS) this.tidings();
    else if (name === POINTS) { this.points(); this.doing.load(); }
    else this.pets.draw().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private points(): void { this.sheet.replaceChildren(at(make("div", "well"), 10, 65, 630, 365), ...this.doing.draw(420, 345, 445)); }
  private tidings(): void {
    const turn = (isOld: boolean) => (): void => { this.isOld = isOld; this.tidings(); };
    const [old, fresh] = [press("Cập nhật", [240, 395, 75, 25], this.isOld ? "main" : "plain", turn(true)), press("Sự kiện", [335, 395, 75, 25], this.isOld ? "plain" : "main", turn(false))];
    this.sheet.replaceChildren(at(make("div", "well"), 10, 65, 630, 365), at(make("p", "scroll play-words", this.isOld ? this.news : NO_NEWS), 50, 85, 550, 300), old, fresh);
  }
  private close(): void {
    this.diary.changed.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private draw(): void {
    const [tab, plays] = this.all[this.tab]!;
    const level = Number(this.session.self.level ?? 0);
    const shown = plays.filter((play) => !this.onlyMine || play.level <= level);
    if (!this.chosen || !shown.includes(this.chosen)) this.chosen = shown[0];
    const choose = (on: boolean) => (): void => { this.onlyMine = on; this.draw(); };
    this.filter.replaceChildren(tick("Tất cả", !this.onlyMine, choose(false)), tick("Có thể tham gia", this.onlyMine, choose(true)));
    const isBoss = tab === BOSSES;
    const hasLine = tab === EVENTS && !isUpright();
    const lines = shown.map((play) => {
      const name = make("button", "leaf", play.name);
      name.type = "button";
      const line = make("tr", "", make("td", "", name), make("td", "", play.who), ...(isBoss ? [] : [make("td", "", play.time)]), ...(hasLine ? [make("td", "", play.line.replace(/^Kênh /, ""))] : []), make("td", play.level > level ? "far" : "", String(play.level)));
      if (play === this.chosen) line.ariaCurrent = "true";
      line.addEventListener("click", () => { this.chosen = play; this.draw(); });
      return line;
    });
    this.list.replaceChildren(shown.length > 0 ? table(["Tên", isBoss ? "Bản đồ" : "NPC nhận", ...(isBoss ? [] : ["Thời gian"]), ...(hasLine ? ["Kênh"] : []), "Cấp"], lines) : make("p", "soft empty", "Chưa có việc nào hợp với cấp của bạn."));
    this.explain(isBoss);
  }
  private explain(isBoss: boolean): void {
    const { chosen } = this;
    if (!chosen) return this.about.replaceChildren();
    const { name, picture, info, line, goal } = chosen;
    const image = make("img");
    Object.assign(image, { src: `/art/guide/${picture}`, alt: "", className: isBoss ? "small" : "" });
    this.about.replaceChildren(...(picture ? [image] : []), make("div", "scroll text", make("h3", "", name), ...(line ? [make("p", "soft", line)] : []), make("p", "", info)),
      ...(goal ? [button("Đến đó", "main", () => { this.travel(goal).then(() => this.close()).catch((error: unknown) => this.tell(wordsOf(error))); })] : []));
  }
}
