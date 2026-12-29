/** "Cân Lượng Đại Sư" (stones on a scale) and "Nông Dân Chính Hiệu" (a rabbit that plants carrots), in the places of the original. */
import { farmOf, REACHED, ROCK, stonesOf, weightWords, type Farm, type Stones } from "../game/fair.ts";
import type { Session } from "../game/session.ts";
import type { Value } from "../net/channel.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { drawing, FairGame, NOTE, OVER, photo, picture } from "./fairGame.ts";
import { hint } from "./hover.ts";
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
  private stone(kind: number, [left, top]: readonly [number, number], words: string): HTMLButtonElement {
    const button = at(make("button", "fair-stone", picture(drawing(`shitou${kind}`)), picture(drawing(`shitou${kind}L`), "", "lit")), left, top, 50, 50);
    Object.assign(button, { type: "button", ariaLabel: `Viên đá ${kind}` });
    return hint(button, words);
  }
  protected inside(): readonly Node[] | undefined {
    const { game } = this;
    if (!game) return undefined;
    const play = (done: () => void): void => (game.isOpen ? done() : this.tell(OVER));
    const all = STONES.map((spot, index) => {
      const kind = index + 1;
      const button = this.stone(kind, spot, "Nhấp đôi để bỏ lên bàn cân");
      button.addEventListener("dblclick", () => this.lay(kind));
      button.addEventListener("keydown", ({ key }) => { if (key === "Enter") this.lay(kind); });
      return button;
    });
    const heap = game.kinds.flatMap((kind, index) => {
      if (kind === 0) return [];
      const button = this.stone(kind, HEAP[index]!, "Bấm để dùng xẻng tiêu hủy viên đá này");
      button.addEventListener("click", () => play(() => (game.left > 0 ? this.sure("Xác nhận dùng xẻng tiêu hủy đá?", () => this.call("removeStoneFromSteelyard", kind, index + 1)) : this.tell("Đã hết xẻng."))));
      return [button];
    });
    return [at(picture(photo("stones"), "", "fair-ground"), 9, 36, 400, 375), ...all, at(picture(drawing("goalNum")), 216, 46), line(String(game.target).padStart(4, "0"), [281, 53, 84, 28], { size: 20, align: "center", color: "#ffd84a" }),
      at(picture(drawing("currentNum")), 235, 266), ...heap, line(weightWords(game), [262, 318, 78, 28], { size: 20, align: "center", color: "#7dff7a" }),
      press("Xem", [266, 351, 35, 23], "plain", () => play(() => (game.isSeen ? this.tell("Bạn đang xem trọng lượng thật.") : this.sure("Xác nhận tiêu phí 50 vàng để xem trộm?", () => this.call("seeTheTrueWeight"))))), press("Dừng", [307, 351, 40, 23], "plain", () => play(() => this.sure("Dừng cân và nhận thưởng theo số điểm?", () => this.call("endWeightMasterGame")))),
      line(`Trọng lượng Bàn Cân (${game.count}/${MOST})`, [200, 388, 205, 20], { align: "center", color: "#1c4a63" }),
      ...this.side(game.score, "Tiêu hủy đá", this.data.rules.stones, at(picture(photo("shovel")), 457, 100, 50, 50), line(`Số lần (${game.left}/${game.total})`, [418, 163, 100, 20]), this.plus([522, 163], "Thêm 1 xẻng: 20 vàng", () => play(() => this.sure("Xác nhận tiêu phí 20 vàng để tăng số xẻng?", () => this.call("addWeightMasterTimes")))))];
  }
}

const [CELL, LEFT, TOP] = [50, 34, 48];
const GROUND = ["soil", "carrot", "rock", "reached"];
const GROUND_NAMES = ["Đất", "Cà rốt", "Nham thạch", "Đất có thể nhảy vào"];
export class FarmGame extends FairGame {
  private game: Farm | undefined;
  private isEnded = false;
  private readonly rabbit = at(picture(photo("rabbit0"), "Thỏ Con", "fair-rabbit"), LEFT, TOP, CELL, CELL);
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
    this.sure("Xác nhận dùng thuốc nổ để phá nham thạch?", () => this.call("clearRock", row, column));
  }
  private end(): void {
    this.ask(async () => {
      const answer = await this.session.askUnless(NOTE, "endFarmMaster");
      this.isEnded = true;
      this.tell(`Trò chơi kết thúc, bạn được ${Number(answer) || 0} điểm.`);
      this.game = farmOf(await this.session.ask("getFarmMasterData"));
    });
  }
  private more(): void {
    this.sure("Xác nhận tiêu phí 50 vàng để tăng thuốc nổ?", () => this.ask(async () => { await this.session.askUnless(NOTE, "addFarmMasterTimes"); this.game = farmOf(await this.session.ask("getFarmMasterData")); }));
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
    const spot: Spot = [373, 380, 36, 23];
    const stop = press("Dừng", spot, "plain", () => this.sure("Dừng trồng và nhận thưởng theo số điểm?", () => this.end()));
    stop.disabled = this.isEnded;
    return [at(make("div", "well"), 9, 36, 400, 370), ...cells, rabbit, stop,
      ...this.side(game.score, "Phá Nham Thạch", this.data.rules.farm, at(picture(photo("dynamite")), 457, 100, 50, 50), line(`Số lần (${game.left}/${game.total})`, [418, 163, 100, 20]), this.plus([522, 163], "Thêm 1 thuốc nổ: 50 vàng", () => this.more()))];
  }
}
