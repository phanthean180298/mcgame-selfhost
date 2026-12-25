/** "Mê Trận" in the places of the original (MazePanel): the chest of the day, its refresh and the way in. */
import "./mazePanel.css";
import { CHEST_GIFTS, CHESTS, LEAST_LEVEL, type Before, type Maze } from "../game/maze.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

const PICTURES = [17.5, 127.5, 232.5, 337.5, 442.5] as const;
const NAMES = [34, 143, 249, 353, 461] as const;
const RULES = `1. Người chơi cấp 120 trở lên mỗi ngày nhận 1 lần bảo rương. Người chưa chuyển sinh sẽ nhận được kinh nghiệm. Người chuyển sinh nhận được Công Trạng và phần thưởng.
2. Cấp độ bảo rương càng cao thì phần thưởng bên trong càng lớn. Nếu cảm thấy không hài lòng về phần thưởng có thể Làm Mới để đổi lại, mỗi lần làm mới cần 5 vàng. Có xác suất thất bại nhưng cấp độ bảo rương không giảm!
3. Nhấp chọn Vào để vào Mê Trận, nếu chiến thắng từ Điểm Đầu đến Điểm Cuối sẽ nhận được Phần Thưởng Cuối, thất bại sẽ không nhận.
4. Trong Mê Trận không thể mở túi, không thể hồi máu khi chiến đấu. Khi chuyển kênh sẽ bị đưa ra khỏi Mê Trận (mặc định là thất bại). Nếu rớt mạng phải đăng nhập đúng kênh mới có thể vào lại Mê Trận.`;

export class MazePanel {
  private box: HTMLElement | undefined;
  private data: Before | undefined;
  private isBusy = false;
  private readonly body = make("div", "maze-body");
  constructor(private readonly maze: Maze, private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  toggle(): void {
    if (this.box) return this.close();
    if (Number(this.session.self.level ?? 0) < LEAST_LEVEL) return this.tell("Cấp độ không đủ, cần cấp 120 mới có thể vào Mê Trận.");
    this.do(this.maze.before().then((data) => { this.data = data; if (data) this.open(); }), "Chưa mở được Mê Trận.");
  }
  private open(): void {
    if (this.box) return;
    this.box = originalWindow("Mê Trận", { width: 586, height: 388 }, () => this.close(), this.body);
    this.draw();
    showWindow(this.ui, this.box);
  }
  private close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
  private do(asked: Promise<unknown>, failed: string): void {
    this.isBusy = true;
    if (this.box) this.draw();
    void attempt(this.session, this.tell, asked, failed).finally(() => { this.isBusy = false; if (this.box) this.draw(); });
  }
  private draw(): void {
    const { entries, free, cost, chest } = this.data!;
    const [name, color] = CHESTS[chest - 1] ?? CHESTS[0];
    const isTop = chest >= CHESTS.length;
    const enter = press("Vào", [227.5, 355, 65, 20], "main", () => this.do(this.maze.enter().then(() => this.close()), "Chưa vào được Mê Trận."));
    const refresh = press("Làm mới", [318.5, 355, 65, 20], "main", () => this.refresh());
    for (const one of [enter, refresh]) one.disabled = this.isBusy || (entries <= 0 && !this.maze.run);
    this.body.replaceChildren(
      line(`Cấp độ bảo rương: 【Bảo Rương ${name}】`, [15.5, 38, 555, 20], { size: 14, align: "center", color }),
      ...CHESTS.flatMap(([words, tint], index) => {
        const picture = at(make("div", `maze-chest${index + 1 === chest ? ` on${chest}` : ""}`), 15.5 + PICTURES[index]!, 62, 100, 140);
        hint(picture, () => make("p", "", CHEST_GIFTS[index]!));
        return [picture, line(`Bảo Rương ${words}`, [NAMES[index]! - 4, 203, 104, 18], { size: 13, align: "center", color: tint })];
      }),
      at(make("div", "well maze-rules", RULES), 15.5, 222, 555, 126),
      line(`Còn ${entries} lượt vào hôm nay`, [18, 355, 200, 20]), enter, refresh,
      ...(isTop ? [] : [line(free > 0 ? `Làm mới miễn phí: ${free} lần` : `Tiêu hao ${cost} vàng để làm mới 1 lần`, [392, 355, 185, 20])]),
    );
  }
  private refresh(): void {
    const { chest, free, cost } = this.data!;
    if (chest >= CHESTS.length) return this.tell("Đã đạt cấp cao nhất, không thể làm mới.");
    const go = (): void => this.do(this.maze.refresh().then((data) => {
      if (!data) return;
      this.data = data;
      this.tell(data.chest === chest ? "Làm mới thất bại." : "Làm mới thành công.");
    }), "Chưa làm mới được.");
    if (free > 0) return go();
    if (Number(this.session.self.gold ?? 0) < cost) return this.tell("Không đủ vàng.");
    askBox(this.ui, "Mê Trận", `Tiêu hao ${cost} vàng để làm mới cấp độ bảo rương, xác nhận tiếp tục?`, "Xác nhận", go);
  }
}
