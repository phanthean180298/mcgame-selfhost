/** The list of rooms (PVPRoomListPanel), and the own room in its place once one is inside. */
import "./pvpRooms.css";
import { CODE_LENGTH, crowdOf, LEAST_LEVEL, PvpRooms, SEATS, type Room } from "../game/pvpRooms.ts";
import type { Session } from "../game/session.ts";
import { askBox, askWord, attempt, codeInput } from "./ask.ts";
import { make } from "./dom.ts";
import { line, press } from "./exact.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { PvpRoomPanel } from "./pvpRoomPanel.ts";
import { table } from "./tables.ts";
import type { PersonWindow } from "./personPanel.ts";

const ON_PAGE = 9;
const PLACES = [[10, 40], [177, 40], [344, 40], [11, 141], [178, 141], [346, 141], [11, 242], [178, 243], [345, 243]] as const;
const TITLE = "Chiến Trường Dũng Sĩ";
const SEAT_NAMES = ["Chủ phòng", "Thành viên 1", "Thành viên 2"];

export class PvpRoomsPanel {
  private box: HTMLElement | undefined;
  private page = 0;
  private readonly body = make("div");
  private readonly turner = pager((step) => { this.page += step; this.draw(); });
  private readonly rooms: PvpRooms;
  private readonly inside: PvpRoomPanel;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, person: PersonWindow, bag: () => void, private readonly tell: (words: string) => void) {
    this.rooms = new PvpRooms(session, { tell, ask: (...question) => askBox(ui, ...question) });
    this.inside = new PvpRoomPanel(this.rooms, session, ui, person, bag, tell);
    this.rooms.changed.add(() => this.follow());
  }
  toggle(): void {
    if (this.box) return this.close();
    if (this.rooms.own) return;
    if (Number(this.session.self.level ?? 0) < LEAST_LEVEL) return this.tell(`Người chơi cấp ${LEAST_LEVEL} trở lên mới có thể tham gia!`);
    this.open();
    void attempt(this.session, this.tell, this.rooms.load(), "Chưa tải được danh sách phòng.");
  }
  private open(): void {
    const ranks = table(["Tên", "Điểm"], []);
    this.box = originalWindow(TITLE, { width: 668, height: 380 }, () => this.close(), this.body, at(this.turner.view, 178, 349, 160),
      press("Lập phòng", [64, 350, 65, 23], "main", () => this.do(this.rooms.create())), press("Vào nhanh", [345, 350, 68, 23], "main", () => this.quick()),
      at(make("div", "well room-ranks", make("h3", "", "BXH tuần trước"), ranks), 514, 35, 147, 340));
    this.box.classList.add("rooms");
    this.draw();
    showWindow(this.ui, this.box);
  }
  private hide(): void { dropWindow(this.box); this.box = undefined; }
  private close(): void { this.hide(); this.rooms.away(); }
  /** Inside a room its own window stands there. Outside again, the list comes back. */
  private follow(): void {
    const { own } = this.rooms;
    if (own && this.box) this.hide();
    if (own) return this.inside.show(own);
    if (this.inside.isOpen) { this.inside.hide(); this.open(); }
    this.draw();
  }
  private do(work: Promise<void>): void { void attempt(this.session, this.tell, work, "Thao tác chưa thành công, hãy thử lại."); }
  private join(room: Room): void {
    const level = Number(this.session.self.level ?? 0);
    if (level < room.min || level > room.max) return this.tell("Cấp độ không phù hợp yêu cầu, không thể gia nhập");
    if (!room.code) return this.do(this.rooms.join(room, ""));
    askWord(this.ui, TITLE, `Vui lòng điền mật mã phòng ${room.id}`, codeInput("Mật mã", CODE_LENGTH), "Gia nhập", (code) => {
      if (code === room.code) this.do(this.rooms.join(room, code)); else this.tell("Sai mật mã");
    });
  }
  private quick(): void {
    askWord(this.ui, TITLE, "Vui lòng điền số phòng", codeInput("Số phòng", CODE_LENGTH), "Vào nhanh", (number) => {
      const room = this.rooms.all.get(Number(number));
      if (room) this.join(room); else this.tell("Phòng không tồn tại");
    });
  }
  private draw(): void {
    if (!this.box) return;
    const all = [...this.rooms.all.values()];
    const pages = Math.max(1, Math.ceil(all.length / ON_PAGE));
    this.page = Math.min(Math.max(0, this.page), pages - 1);
    this.turner.show(this.page, pages);
    this.body.replaceChildren(...PLACES.map(([x, y], index) => {
      const room = all[this.page * ON_PAGE + index];
      const place = at(make("div", "well"), x, y, 159, 93);
      if (!room) return place;
      const about = hint(line("Thông tin", [78, 3, 76, 20], { color: "#f20f1b", align: "right" }), room.guests.flatMap((one, seat) => (one ? [`${SEAT_NAMES[seat]}: ${one.name}  lv: ${one.level}`] : [])).join("\n"));
      about.classList.add("room-about");
      const go = press(`Gia nhập(${crowdOf(room)}/${SEATS})`, [38, 51, 83, 23], "main", () => this.join(room));
      go.disabled = crowdOf(room) >= SEATS;
      place.append(line(`Phòng${room.id}`, [5, 3, 74, 20]), about, line(`Cấp:(${room.min}-${room.max})`, [20, 27, 125, 20]), go);
      return place;
    }));
  }
}
