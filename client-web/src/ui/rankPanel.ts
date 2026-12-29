/** "Xếp hạng" in the places of the original (ActivePanel): nine tabs in a row and one below, small tabs where a place has several boards. */
import { cellOf, type Board, COUPLES, COUPLES_ON_PAGE, FLOORS_ALL, FLOORS_HERE, GUILDS, PLACES, rowsOf } from "../game/ranks.ts";
import { dict, type Dict } from "../game/battle.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { make, wordsOf } from "./dom.ts";
import { fill, line, press, tabsAt } from "./exact.ts";
import { Grid } from "./grid.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { strangerLines, type Meeting } from "./personLines.ts";
import { popMenu } from "./popMenu.ts";
import { isUpright, tabRow } from "./tables.ts";

export interface Ranked extends Meeting { invite(id: string): void; trade(id: string, name: string): void; shun(name: string): void }
/** Couples come from the server in parts of four pages. */
const PART = COUPLES_ON_PAGE * 4;
const [WIDE, TALL] = [{ width: 500, height: 390 }, { width: 330, height: 540 }];
const [IN_ROW, IN_TALL_ROW] = [9, 5];
/** The small tabs of the nine floors have long names. */
const [SMALL, LONG] = [48, 121];
const KEPT = "Dữ liệu này sẽ làm mới sau bảo trì";
const RED = "#d4203e";
/** Size, weight and least size of the words on a tab. Longer ones are cut as in the original. */
const TAB = [12, 400, 10] as const;

export class RankPanel {
  private box: HTMLElement | undefined;
  private turn = 0;
  private place = 0;
  private board = 0;
  private page = 0;
  private couples = 0;
  private readonly known = new Map<string, readonly Dict[]>();
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page = Math.min(Math.max(0, this.page + step), this.pages - 1); this.draw(); });
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly meeting: () => Ranked, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    [this.place, this.board, this.page] = [0, 0, 0];
    this.known.clear();
    this.box = originalWindow("Xếp hạng", isUpright() ? TALL : WIDE, () => this.close(), this.body, this.tabs());
    this.box.classList.add("rank");
    showWindow(this.ui, this.box);
    this.draw();
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
    this.turn += 1;
  }
  private get pages(): number { return Math.max(1, Math.ceil(this.couples / COUPLES_ON_PAGE)); }
  /** Two rows, because the ten names do not fit into one. */
  private tabs(): HTMLElement {
    const row = tabRow("Bảng xếp hạng", PLACES.map(({ name }) => ({ name })), (index) => { [this.place, this.board, this.page] = [index, 0, 0]; this.draw(); });
    const inRow = isUpright() ? IN_TALL_ROW : IN_ROW;
    const wide = isUpright() ? 59 : 51;
    tabsAt(row, 0, 0, PLACES.map((place) => (isUpright() ? wide : place.wide)));
    [...row.children].forEach((tab, index) => { at(tab as HTMLElement, (isUpright() ? 15 : 20) + (index % inRow) * (wide + 1), 40 + Math.floor(index / inRow) * 22); fill(tab as HTMLElement, PLACES[index]!.name, (isUpright() ? wide : PLACES[index]!.wide) - 4, ...TAB); (tab as HTMLElement).title = PLACES[index]!.name; });
    return row;
  }
  private draw(): void {
    if (!this.box) return;
    const { boards } = PLACES[this.place]!;
    const board = boards[this.board]!;
    const { width, height } = isUpright() ? TALL : WIDE;
    const [hasSmall, isPaged] = [boards.length > 1, board.what === COUPLES];
    const top = hasSmall ? 107 : 82;
    const wide = width - 36;
    const share = wide / (WIDE.width - 36);
    const grid = new Grid(board.name || PLACES[this.place]!.name, [18, top + 8, wide, height - 15 - top - (isPaged ? 41 : 16)], board.columns.map(([name, , size]) => [name, size * share]));
    const wideTab = board.what === FLOORS_HERE || board.what === FLOORS_ALL ? LONG : SMALL;
    const small = !hasSmall ? [] : boards.map(({ name }, index) => {
      const button = press(name, [30 + index * wideTab, 85, wideTab, 20], index === this.board ? "pay" : "green", () => { [this.board, this.page] = [index, 0]; this.draw(); });
      button.ariaPressed = String(index === this.board);
      return button;
    });
    this.turner.show(this.page, this.pages);
    this.body.replaceChildren(at(make("div", "well"), 10, top, width - 20, height - 15 - top), grid.element, ...small, ...(isPaged ? [at(this.turner.view, (width - 150) / 2, height - 38, 150), line(KEPT, [18, height - 35, 160, 18], { color: RED, size: 10 })] : []));
    void this.load(board, grid);
  }
  private async load(board: Board, grid: Grid): Promise<void> {
    const turn = ++this.turn;
    try {
      const rows = await this.rows(board);
      if (turn !== this.turn || !this.box) return;
      this.turner.show(this.page, this.pages);
      grid.fill(rows.map((row, index) => this.lineOf(board, row, index)));
    } catch (error) { if (turn === this.turn) this.tell(wordsOf(error)); }
  }
  private async rows({ what }: Board): Promise<readonly Dict[]> {
    const part = what === COUPLES ? Math.floor((this.page * COUPLES_ON_PAGE) / PART) : 0;
    const key = `${what}${part}`;
    const known = this.known.get(key) ?? await this.ask(what, part);
    this.known.set(key, known);
    const from = this.page * COUPLES_ON_PAGE - part * PART;
    return what === COUPLES ? known.slice(from, from + COUPLES_ON_PAGE) : known;
  }
  private async ask(what: string, part: number): Promise<readonly Dict[]> {
    const { session } = this;
    const answer: Value = what === COUPLES ? await session.askPlain("getCoupleRank", part) : what === GUILDS ? await session.askPlain("getGuildWarRank", null) : what === FLOORS_HERE || what === FLOORS_ALL ? await session.askPlain("getNineBossRankByClient", Date.now(), 0, 0) : await session.askPlain("rankGet", what);
    if (what === COUPLES) this.couples = Number(dict(answer).num) || 0;
    return rowsOf(what, answer);
  }
  private lineOf({ what, columns }: Board, row: Dict, index: number): { readonly id: string; readonly cells: readonly string[]; readonly open?: (x: number, y: number) => void } {
    const [id, name] = [row.id === undefined ? "" : String(row.id), String(row.name ?? "")];
    const cells = columns.map(([, field]) => cellOf(what, field, row, index));
    return id && name ? { id, cells, open: (x, y) => this.menu(x, y, id, name) } : { id: id || String(index), cells };
  }
  private menu(x: number, y: number, id: string, name: string): void {
    const meeting = this.meeting();
    const [whisper, chat, info, befriend] = strangerLines(meeting, id, name);
    popMenu(this.ui, x, y, [whisper!, chat!, info!, ["Mời lập nhóm", () => meeting.invite(id)], ["Giao dịch", () => meeting.trade(id, name)], befriend!, ["Thêm danh sách đen", () => meeting.shun(name)]]);
  }
}
