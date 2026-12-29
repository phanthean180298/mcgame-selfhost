/** The pages of "Cách chơi" with a table at the left and what the chosen row is about at the right: events, dungeons and bosses. */
import type { Play } from "./data.ts";
import { make } from "./dom.ts";
import { box, type Spot } from "./exact.ts";
import { Figure } from "./figure.ts";
import { Grid, type GridRow, type Head } from "./grid.ts";
import { at } from "./original.ts";
import { linkOf, plainWords, wordsView, type Follow } from "./playWords.ts";

export type ListKind = "events" | "dungeons" | "bosses";
interface Places { readonly left: Spot; readonly picks: number; readonly grid: Spot; readonly under: number; readonly right: Spot; readonly picture: Spot; readonly text: Readonly<Record<ListKind, Spot>> }
const WIDE: Places = {
  left: [20, 75, 422, 345], picks: 76, grid: [30, 95, 402, 315], under: 10, right: [450, 75, 180, 345], picture: [460, 85, 160, 120],
  text: { events: [460, 213, 160, 197], dungeons: [460, 218, 160, 192], bosses: [460, 228, 160, 182] },
};
/** An upright phone has the text below the table. */
const UPRIGHT: Places = {
  left: [13, 97, 314, 300], picks: 98, grid: [18, 117, 304, 274], under: 12, right: [13, 402, 314, 183], picture: [20, 409, 112, 84],
  text: { events: [138, 409, 182, 169], dungeons: [138, 409, 182, 169], bosses: [138, 409, 182, 169] },
};
const HEADS: Readonly<Record<ListKind, readonly Head[]>> = {
  events: [["Tên sự kiện", 70], ["NPC nhận", 82], ["Thời gian sự kiện", 158], ["Kênh", 42], ["Cấp", 34]],
  dungeons: [["Tên", 75], ["Cấp độ", 69], ["Bản đồ", 129], ["NPC nhận", 129]],
  bosses: [["Tên", 79], ["Cấp độ", 79], ["Kênh", 114], ["Bản đồ", 114]],
};
const PICKS: Readonly<Record<ListKind, readonly string[]>> = { events: ["Tất cả", "Có thể tham gia"], dungeons: [], bosses: ["BOSS Mặt Đất", "BOSS Không Trung"] };
const PICK_WIDTH = [75, 110];
const AQUA = "#1deefb";
/** The feet of a boss stand here, seen from the left and the bottom of its text. */
const [STAGE, TALL, FEET] = [170, 118, 193];

export class PlayLists {
  private readonly figure = new Figure(STAGE, TALL, 1);
  private second = false;
  constructor(private readonly level: () => number, private readonly follow: Follow, private readonly show: (inside: readonly HTMLElement[]) => void) {}

  draw(kind: ListKind, plays: readonly Play[], isUpright: boolean): void {
    const places = isUpright ? UPRIGHT : WIDE;
    const [left, , width] = places.grid;
    const share = width / WIDE.grid[2];
    const about = make("div");
    const shown = plays.filter((play) => kind === "bosses" ? play.isInTheAir === this.second : kind === "dungeons" || !this.second || play.level <= this.level());
    const grid = new Grid(kind, kind === "dungeons" ? [left, places.grid[1] - places.under, width, places.grid[3] + places.under] : places.grid, HEADS[kind].map(([name, wide]) => [name, wide * share] as const), () => tell());
    const tell = (): void => { about.replaceChildren(...this.about(kind, shown[Number(grid.chosen || 0)], places)); };
    if (kind !== "events") grid.element.classList.add("middle");
    grid.fill(shown.map((play, index) => ({ id: String(index), cells: this.cells(kind, play) })));
    tell();
    const picks = PICKS[kind].map((name, index) => {
      const pick = box(name, [left + index * (PICK_WIDTH[0]! + 1) + (index && kind === "bosses" ? 14 : 0), places.picks, PICK_WIDTH[index]! + (kind === "bosses" ? 12 : 0), 18], this.second === (index === 1), () => { this.second = index === 1; this.draw(kind, plays, isUpright); });
      pick.style.color = AQUA;
      return pick;
    });
    this.show([at(make("div", "well"), ...places.left), ...picks, grid.element, at(make("div", "well"), ...places.right), about]);
  }
  /** Another tab begins with its first choice again. */
  reset(): void { this.second = false; }

  private cells(kind: ListKind, play: Play): GridRow["cells"] {
    const { name, level, line, time, who, where } = play;
    const map = where[0] ? linkOf(where[0], this.follow) : "";
    if (kind === "bosses") return [name, String(level), line, map];
    const person = who[0] ?? "";
    if (kind === "dungeons") return [name, String(level), map, typeof person === "string" ? person : linkOf(person, this.follow)];
    return [name, plainWords(who), time, line, String(level)];
  }
  private about(kind: ListKind, play: Play | undefined, { picture, text, right }: Places): readonly HTMLElement[] {
    if (!play) return [];
    const words = at(make("p", "play-text scroll", ...wordsView(play.words, this.follow)), ...text[kind]);
    if (kind === "bosses") {
      this.figure.show(play.look ?? "", play.dye ?? 0);
      const isBeside = text.bosses[0] > right[0] + right[2] / 2 - STAGE / 2 && text.bosses[1] < FEET;
      return [at(this.figure.view, isBeside ? right[0] - 24 : right[0] + (right[2] - STAGE) / 2, isBeside ? right[1] + 40 : FEET - TALL * 0.9), words];
    }
    const image = play.picture ? [at(Object.assign(make("img"), { src: `/art/guide/${play.picture}`, alt: "" }), ...picture)] : [];
    return [...image, words];
  }
}
