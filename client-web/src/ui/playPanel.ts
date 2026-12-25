/** "How to play" in the places of the original: what there is to do, who gives it, and when. */
import "./guidePanels.css";
import type { Session } from "../game/session.ts";
import type { Goal } from "../world/scene.ts";
import { guides, type Guides, type Play } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";
import { dropWindow, originalWindow, showWindow, tick } from "./original.ts";
import { isUpright, tabRow, table } from "./tables.ts";

const LATER = ["Lợi ích", "Thông báo", "Độ năng nổ"];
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
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly travel: (goal: Goal) => Promise<void>, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    guides().then(({ plays }) => this.open(plays)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private open(plays: Guides["plays"]): void {
    if (this.box) return;
    [this.all, this.tab] = [plays, 0];
    const shut = (name: string) => ({ name, shut: () => this.tell(`${name} chưa có trong bản mới.`) });
    /** The tab of the pets stands second, as in the original, and has no list here. */
    const tabs = tabRow("Cách chơi", [{ name: plays[0]![0] }, shut("Pet"), ...plays.slice(1).map(([name]) => ({ name })), ...LATER.map(shut)], (index) => { this.tab = Math.max(0, index - 1); this.chosen = undefined; this.list.scrollTop = 0; this.draw(); });
    this.box = originalWindow("Cách chơi đề nghị", isUpright() ? { width: 340, height: 600 } : { width: 650, height: 450 }, () => this.close(), tabs, make("div", "well", make("div", "well left", this.filter, this.list), this.about));
    this.box.classList.add("play");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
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
