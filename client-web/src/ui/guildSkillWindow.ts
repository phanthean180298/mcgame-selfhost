/** The skills a guild opens at its academy, in the places of the original: five rows on a page, the levels one to ten, and a button that opens the next level for the whole guild. */
import "./guildLand.css";
import "./skillPanel.css";
import type { Guilds } from "../game/guild.ts";
import { skillRows, type GuildLand, type SkillRow } from "../game/guildLand.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { dict } from "../game/battle.ts";
import { showBox } from "./ask.ts";
import { landData } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { shown } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { skillTip } from "./tips.ts";

const NAME = "Kỹ năng bang";
const SIZE = { width: 372, height: 338 };
const [ON_PAGE, ROW, LEVELS] = [5, 47, 10];
const [FIRST_LEVEL, LEVEL_WIDE, LAST_WIDE] = [110, 16, 36];

export class GuildSkillWindow {
  private box: HTMLElement | undefined;
  private opened: Value | undefined;
  private page = 0;
  private readonly list = make("div");
  private readonly exp = shown([50, 303, 115, 18], "left");
  private readonly pages = pager((step) => { this.page += step; this.draw(); });
  private readonly draw = (): void => { this.redraw().catch((error: unknown) => this.tell(wordsOf(error))); };
  constructor(private readonly land: GuildLand, private readonly guilds: Guilds, session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    session.listen("onShowGuildSkillPanel", (value) => { this.opened = dict(value).skillDevData; this.open(); });
    session.listen("onGuildSkillDeveloped", (value) => {
      this.opened = dict(value).skillDevData;
      if (this.box) this.draw();
    });
  }
  private open(): void {
    if (!this.box) {
      this.page = 0;
      this.box = originalWindow(NAME, SIZE, () => this.close(), this.list, at(this.pages.view, 120, 275), hint(this.exp, "Kinh nghiệm bang hội"));
      this.guilds.changed.add(this.draw);
    }
    showWindow(this.ui, this.box);
    this.draw();
    this.guilds.load().catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private close(): void {
    this.guilds.changed.delete(this.draw);
    dropWindow(this.box);
    this.box = undefined;
  }
  private async redraw(): Promise<void> {
    const all = skillRows(await landData(), this.opened);
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(this.page, 0), pages - 1);
    this.list.replaceChildren(...all.slice(this.page * ON_PAGE, (this.page + 1) * ON_PAGE).map((row, index) => this.row(row, index)));
    this.pages.show(this.page, pages);
    this.exp.textContent = String(this.guilds.mine?.exp ?? "");
  }
  private row({ skill: { name, picture, steps }, level }: SkillRow, index: number): HTMLElement {
    const now = steps[Math.max(level, 1) - 1]!;
    const next = steps[level];
    const levels = Array.from({ length: LEVELS }, (_, at_) => {
      const one = make("button", "skill-level");
      Object.assign(one, { type: "button", ariaLabel: `Cấp ${at_ + 1}`, ariaDisabled: String(at_ >= level) });
      one.style.backgroundPositionX = `${-at_ * LEVEL_WIDE}px`;
      const step = steps[at_];
      if (step) hint(one, () => skillTip(step[0]));
      return at(one, FIRST_LEVEL + at_ * LEVEL_WIDE, 7, at_ === LEVELS - 1 ? LAST_WIDE : LEVEL_WIDE, 27);
    });
    const opens = hint(Object.assign(make("button", "skill-learn", "Mở"), { type: "button" }), () => this.needs(next, level + 1));
    opens.addEventListener("click", () => {
      const { mine } = this.guilds;
      if (!next || !mine) return showBox(this.ui, NAME, "Không thể mở kỹ năng mới");
      this.land.open(mine.id, next[0]);
    });
    const icon = hint(slot({ name, picture: `/art/icons/${picture}`, quality: "common", count: 1 }, () => undefined), () => skillTip(now[0]));
    return at(make("div", level > 0 ? "skill-row" : "skill-row unknown", at(icon, 6.5, 5), at(make("span", "skill-name", name), 50, 2, 58, 37), ...levels, at(opens, 293, 7, 33, 26)), 16, 41 + index * ROW, 340, 41);
  }
  /** What the next level asks of the guild. Red where it is missing. */
  private needs(next: readonly [id: number, exp: number, money: number] | undefined, level: number): HTMLElement {
    const { mine } = this.guilds;
    if (!next) return make("div", "skill-needs", make("p", "short", "Đã max cấp"));
    const [, exp, money] = next;
    const all = [[`Cấp độ bang cần: ${level}`, (mine?.level ?? 0) >= level], [`Kinh nghiệm bang cần: ${exp}`, (mine?.exp ?? 0) >= exp], [`Tiền vàng bang cần: ${money}`, (mine?.money ?? 0) >= money]] as const;
    return make("div", "skill-needs", ...all.map(([words, isMet]) => make("p", isMet ? "" : "lacking", words)));
  }
}
