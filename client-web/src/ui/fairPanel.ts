/** "Đại Tiệc Pháp Thuật" in the places of the original (AnniversaryPanel): six boards with their prizes and the doors of eight games. */
import "./fairPanel.css";
import { dict, listOf } from "../game/battle.ts";
import type { FairData } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { attempt } from "./ask.ts";
import { fairData, number } from "./data.ts";
import { make } from "./dom.ts";
import { sampleOf } from "./exchangePanel.ts";
import { line, press, tabsAt } from "./exact.ts";
import { CubeGame, GemsGame, PipesGame } from "./fairBoards.ts";
import { PairsGame, SlideGame } from "./fairCards.ts";
import { drawing, photo, picture, type FairGame } from "./fairGame.ts";
import { HorseGame } from "./fairHorse.ts";
import { FarmGame, StonesGame } from "./fairTools.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { table, tabRow } from "./tables.ts";

const NAME = "Đại Tiệc Pháp Thuật";
const BOARDS = ["updateAnniversaryRank", "updateAnniPerRank", "updateAnniversaryCrossRank"] as const;
const AWARDS = ["getAnniversaryAward", "getAnniversaryAwardFinal"] as const;
const COLUMNS: readonly (readonly string[])[] = [["XH", "Tên", "Cống hiến"], ["Toàn Sv", "Sv", "Tên", "Điểm"], ["XH", "Sv", "Điểm"], ["XH", "Tên", "Tích lũy"], ["XH Sv", "Sv", "Tên", "Điểm"], ["XH", "Sv", "Điểm"]];
const TOPS = ["Top 1", "Top 2", "Top 3", "Top 5", "Top 10"];
const PRIZE_LEFT = [221, 293, 364, 436, 508];
const [LEFT, RIGHT] = [37, 606];
const TAB_WIDTHS = [54, 72, 66, 72, 68, 64];
const OF_SERVERS = 2;

export class FairPanel {
  private box: HTMLElement | undefined;
  private data!: FairData;
  private page = 0;
  private ranks: ReadonlyMap<number, readonly Value[]> = new Map();
  private prizes: readonly HTMLElement[] = [];
  private readonly body = make("div");
  private readonly doors: readonly { readonly art: string; readonly left: number; readonly top: number; readonly game: FairGame }[];

  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    const door = (art: string, left: number, top: number, game: FairGame): FairPanel["doors"][number] => ({ art, left, top: top + 39, game });
    this.doors = [door("mashangjiqing", LEFT, 10, new HorseGame(session, ui, tell)), door("shuiguanyouhuo", LEFT, 130, new PipesGame(session, ui, tell)), door("tiantianxiaochu", LEFT, 250, new GemsGame(session, ui, tell)), door("jiugongpitu", LEFT, 370, new SlideGame(session, ui, tell)),
      door("zhongzhinengshou", RIGHT, 10, new FarmGame(session, ui, tell)), door("chengzhongdashi", RIGHT, 130, new StonesGame(session, ui, tell)), door("mofafangkuai", RIGHT, 250, new CubeGame(session, ui, tell)), door("chongwupaidui", RIGHT, 370, new PairsGame(session, ui, tell))];
    session.listen("onUpdateAnniRank", (news) => { const { type, rank } = dict(news ?? null); this.ranks = new Map(this.ranks).set(Number(type) - 1, listOf(rank ?? null)); this.draw(); });
  }
  toggle(): void {
    if (this.box) { dropWindow(this.box); this.box = undefined; return; }
    void attempt(this.session, this.tell, this.open(), `Chưa mở được ${NAME}.`);
  }
  private async open(): Promise<void> {
    this.data = await fairData();
    if (this.box) return;
    this.page = 0;
    const tabs = tabsAt(tabRow("Bảng xếp hạng", this.data.tabs.map((name) => ({ name })), (index) => { this.page = index; void attempt(this.session, this.tell, this.turn(), "Chưa xem được bảng này."); }), 186, 85, TAB_WIDTHS);
    this.box = originalWindow(NAME, { width: 760, height: 550 }, () => this.toggle(), at(picture(photo("back"), "", "fair-ground"), 13, 39, 740, 490), tabs, this.body, ...this.doors.map(({ art, left, top, game }) => {
      const button = at(make("button", "fair-door", picture(drawing(art))), left, top, 113, 113);
      Object.assign(button, { type: "button", ariaLabel: game.name });
      button.addEventListener("click", () => game.toggle());
      return hint(button, `${game.name}. Mỗi ngày chơi 1 lần.`);
    }));
    showWindow(this.ui, this.box);
    await this.turn();
  }
  private refresh(): void { this.session.sendOnly(BOARDS[this.page % BOARDS.length]!, this.page < BOARDS.length ? 1 : 2); }
  private async turn(): Promise<void> {
    const { page } = this;
    this.prizes = [];
    this.draw();
    this.refresh();
    const seen = await Promise.all(this.data.prizes[page]!.map((template) => see(sampleOf({ equipment: false, template, count: 1, bound: true }))));
    if (page !== this.page) return;
    this.prizes = seen.map((one, index) => at(hint(slot(one.item), () => explain(one)), PRIZE_LEFT[index]!, 419, 38, 38));
    this.draw();
  }
  private draw(): void {
    if (!this.box) return;
    const { page } = this;
    const rows = (this.ranks.get(page) ?? []).map((row) => make("tr", "", ...Object.values(dict(row)).slice(0, COLUMNS[page]!.length).map((cell) => make("td", "", typeof cell === "number" ? number.format(cell) : String(cell)))));
    const kind = page % BOARDS.length;
    this.body.replaceChildren(at(make("div", "well thin scroll", table(COLUMNS[page]!, rows), ...(rows.length === 0 ? [make("p", "fair-empty", "Chưa có ai trong bảng này.")] : [])), 191, 132, 384, 244),
      line(kind === OF_SERVERS ? "Thưởng Sv" : "Thưởng", [330, 381, 100, 20], { align: "center", color: "#ffe45c" }), press("Làm mới", [515, 381, 57, 23], "main", () => this.refresh()),
      ...TOPS.map((words, index) => line(words, [PRIZE_LEFT[index]! - 8, 401, 56, 18], { align: "center" })), ...this.prizes,
      press("Nhận", [352, 462, 60, 23], "main", () => this.session.sendOnly(AWARDS[page < BOARDS.length ? 0 : 1], kind + 1)));
  }
}
