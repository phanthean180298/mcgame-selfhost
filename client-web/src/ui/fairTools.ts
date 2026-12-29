/** "Cân Lượng Đại Sư" (stones on a scale) and "Nông Dân Chính Hiệu" (a rabbit that plants carrots), in the places of the original. */
import { farmOf, REACHED, ROCK, stonesOf, weightWords, type Farm, type Stones } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { CYAN, drawing, FairGame, NOTE, OVER, photo, picture } from "./fairGame.ts";
import { at } from "./original.ts";

const STONES: readonly (readonly [number, number])[] = [[36, 46], [36, 110], [36, 175], [36, 240], [36, 307], [109, 336], [109, 278], [109, 220], [109, 162], [109, 104], [109, 46]];
const HEAP: readonly (readonly [number, number])[] = [[216, 206], [257, 206], [296, 207], [331, 207], [235, 173], [272, 173], [309, 173], [256, 133], [289, 133], [270, 100]];
const MOST = 10;

export class StonesGame extends FairGame {
  private game: Stones | undefined;
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("Cân Lượng Đại Sư", { width: 560, height: 430 }, session, ui, tell); }
  protected begin(): void { this.call("getWeightMasterData"); }
  private call(name: string, ...args: readonly Value[]): void { this.ask(async () => { this.game = stonesOf(await this.session.ask(name, ...args)); }); }
  private lay(kind: number): void {
    if (!this.game?.isOpen) return this.tell(OVER);
    if (this.game.count >= MOST) return this.tell("Bàn cân chỉ chứa được 10 viên đá.");
    this.call("addStoneToSteelyard", kind);
  }
  private stone(kind: number, [left, top]: readonly [number, number]): HTMLButtonElement {
    const button = at(make("button", "fair-stone", picture(drawing(`shitou${kind}`)), picture(drawing(`shitou${kind}L`), "", "lit")), left, top, 50, 50);
    return Object.assign(button, { type: "button", ariaLabel: `Viên đá ${kind}` } as const);
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    const play = (done: () => void): void => (game.isOpen ? done() : this.tell(OVER));
    const all = STONES.map((spot, index) => {
      const kind = index + 1;
      const button = this.stone(kind, spot);
      button.addEventListener("dblclick", () => this.lay(kind));
      button.addEventListener("keydown", ({ key }) => { if (key === "Enter") this.lay(kind); });
      return button;
    });
    const heap = game.kinds.flatMap((kind, index) => {
      if (kind === 0) return [];
      const button = this.stone(kind, HEAP[index]!);
      button.addEventListener("click", () => play(() => (game.left > 0 ? this.sure("Xác nhận dùng Xẻng tiêu hủy Đá?", () => this.call("removeStoneFromSteelyard", kind, index + 1)) : this.tell("Đã hết xẻng."))));
      return [button];
    });
    return [at(picture(photo("stones"), "", "fair-ground"), 9, 36, 400, 375), ...all, at(picture(drawing("goalNum")), 216, 46), line(String(game.target), [281, 58, 84, 28], { size: 18, color: "#000" }),
      at(picture(drawing("currentNum")), 235, 266), ...heap, line(weightWords(game), [279, 322, 60, 28], { size: 18, color: "#000" }),
      press("Xem", [266, 351, 34, 23], "plain", () => play(() => (game.isSeen ? this.tell("Bạn đang xem trọng lượng thật.") : this.sure("Xác nhận tiêu phí 50 Vàng để Xem Trộm?", () => this.call("seeTheTrueWeight"))))), press("Dừng", [307, 351, 39, 23], "plain", () => play(() => this.call("endWeightMasterGame"))),
      line(`Trọng lượng Bàn Cân (${game.count}/${MOST})`, [206, 380, 200, 20], { size: 14, align: "right", color: CYAN }),
      ...this.side(game.score, "Tiêu hủy đá", this.data.rules.stones, at(picture(photo("shovel")), 457, 100, 50, 50), ...this.uses(game.left, game.total, "Thêm xẻng", () => play(() => this.sure("Xác nhận tiêu phí 20 Vàng để tăng số Xẻng?", () => this.call("addWeightMasterTimes")))))];
  }
}

const [CELL, LEFT, TOP] = [50, 13, 41];
const GROUND = ["soil", "carrot", "rock", "reached"];
const GROUND_NAMES = ["Đất", "Cà rốt", "Nham thạch", "Đất có thể nhảy vào"];
export class FarmGame extends FairGame {
  private game: Farm | undefined;
  private isEnded = false;
  private readonly rabbit = at(picture(photo("rabbit0"), "Thỏ Con", "fair-rabbit"), 9, 36, CELL, CELL);
  constructor(session: Session, ui: HTMLElement, tell: (words: string) => void) { super("Nông Dân Chính Hiệu", { width: 560, height: 430 }, session, ui, tell); }
  protected begin(): void { this.isEnded = false; this.call("getFarmMasterData"); }
  private call(name: string, ...args: readonly Value[]): void { this.ask(async () => { this.game = farmOf(await this.session.ask(name, ...args)); }); }
  private enter(row: number, column: number): void {
    const { game } = this;
    const kind = game?.map[row]?.[column];
    if (!game) return;
    if (kind === REACHED) return this.call("openUpWasteland", row, column);
    if (kind !== ROCK || Math.abs(game.row - row) + Math.abs(game.column - column) !== 1) return;
    if (game.left <= 0) return this.tell("Đã hết thuốc nổ.");
    this.sure("Xác nhận dùng Thuốc Nổ để phá Nham Thạch?", () => this.call("clearRock", row, column));
  }
  private end(): void {
    this.ask(async () => {
      await this.session.askUnless(NOTE, "endFarmMaster");
      this.isEnded = true;
      this.game = farmOf(await this.session.ask("getFarmMasterData"));
    });
  }
  private more(): void {
    this.sure("Xác nhận tiêu phí 50 Vàng để tăng Thuốc Nổ?", () => this.ask(async () => { await this.session.askUnless(NOTE, "addFarmMasterTimes"); this.game = farmOf(await this.session.ask("getFarmMasterData")); }));
  }
  protected inside(): readonly Node[] | undefined {
    const { game, rabbit } = this;
    if (!game) return undefined;
    const cells = game.map.flatMap((row, y) => row.map((kind, x) => {
      const cell = at(make("button", `fair-soil ${GROUND[kind] ?? ""}`), LEFT + x * CELL, TOP + y * CELL, CELL, CELL);
      Object.assign(cell, { type: "button", ariaLabel: `${GROUND_NAMES[kind] ?? ""}, hàng ${y + 1} cột ${x + 1}` });
      cell.addEventListener("click", () => this.enter(y, x));
      return cell;
    }));
    rabbit.src = photo(`rabbit${game.facing}`);
    rabbit.style.transform = `translate(${game.column * CELL}px, ${game.row * CELL}px)`;
    const stop = press("Dừng", [366, 377, 39, 23], "plain", () => this.end());
    stop.disabled = this.isEnded;
    return [at(make("div", "well"), 9, 36, 400, 370), ...cells, rabbit, stop,
      ...this.side(game.score, "Phá Nham Thạch", this.data.rules.farm, at(picture(photo("dynamite")), 457, 100, 50, 50), ...this.uses(game.left, game.total, "Thêm thuốc nổ", () => this.more()))];
  }
}
