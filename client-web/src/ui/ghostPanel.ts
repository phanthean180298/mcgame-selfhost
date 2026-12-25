/** "Phòng Tu Luyện Ảo Ma" in the places of the original (XiulianshiPanel): five rooms above, the hall for all below, what happened and the rules at the right. */
import "./ghostPanel.css";
import { GhostRooms, priceOf, ROOMS, tierWords, type Guest, type Room, type Rooms } from "../game/ghostRooms.ts";
import { portraitOf } from "../world/look.ts";
import type { Session } from "../game/session.ts";
import { clock } from "../game/stars.ts";
import { askBox } from "./ask.ts";
import { defenceTeam } from "./defenceTeam.ts";
import { make } from "./dom.ts";
import { line, press, type Spot } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import { PetTeamPanel } from "./petTeamPanel.ts";
import RULES from "./ghostRules.ts";

const NAME = "Phòng Tu Luyện Ảo Ma";
const [YELLOW, SECOND] = ["#ffff00", 1000];
const PLACES = [74, 135, 198, 257, 318] as const;
const HALL = [51, 124, 197, 270, 343] as const;
const TAKEN = "Đối phương đã tu luyện đủ 2 giờ, có thể thiết lập pet cướp đoạt phòng tu luyện cao cấp. Khi cướp đoạt thành công thì điểm thành tích và số lượt tu luyện cao cấp ngày đó mới bị trừ, còn khiêu chiến thất bại sẽ không bị trừ.";

export class GhostPanel {
  private box: HTMLElement | undefined;
  private ticking: ReturnType<typeof setInterval> | undefined;
  private readonly rooms: GhostRooms;
  private readonly teams: PetTeamPanel;
  private readonly body = make("div");
  private readonly log = at(make("p", "ghost-log scroll"), 430, 67, 285, 250);

  constructor(private readonly session: Session, private readonly ui: HTMLElement, tell: (words: string) => void) {
    this.rooms = new GhostRooms(session);
    this.teams = new PetTeamPanel(session, ui, tell);
    this.rooms.changed = () => { if (this.box) this.draw(); };
  }
  toggle(): void {
    if (this.box) return this.close();
    this.box = originalWindow(NAME, { width: 730, height: 500 }, () => this.close(), at(make("div", "well"), 11, 62, 404, 208), at(make("div", "well"), 11, 282, 404, 208), at(make("div", "well"), 425, 62, 295, 428), this.log, this.body);
    this.draw();
    showWindow(this.ui, this.box);
    this.ticking = setInterval(() => this.tick(), SECOND);
    this.rooms.read();
  }
  private close(): void { clearInterval(this.ticking); dropWindow(this.box); this.box = undefined; }
  private tick(): void {
    for (const one of this.body.querySelectorAll<HTMLElement>("[data-since]")) one.textContent = clock((Date.now() - Number(one.dataset.since)) / SECOND);
  }
  private draw(): void {
    const { now } = this.rooms;
    this.log.textContent = this.rooms.log.join("\n");
    const prize = press("Nhận thưởng tu luyện", [500, 457, 146, 23], "main", () => askBox(this.ui, NAME, "Phần thưởng tu luyện chỉ nhận 1 lần. Lưu ý đủ ô trống trong túi để nhận. Nhận thưởng xong mới bắt đầu tu luyện lại. Xác định nhận thưởng?", "Nhận thưởng", () => this.rooms.takePrize()));
    prize.disabled = !now?.hasPrize;
    this.body.replaceChildren(line(now ? tierWords(now) : "", [15, 39, 700, 20], { align: "center", color: YELLOW, size: 14 }),
      line("Phòng Tu Luyện Cao Cấp", [24, 69, 180, 20], { color: YELLOW }), line(now?.left === undefined ? "" : `Số lượt tu luyện trong phòng cao cấp: ${now.left}`, [170, 69, 238, 20], { align: "right" }),
      ...(now ? Array.from({ length: ROOMS }, (_, index) => this.room(now, now.rooms[index]!, index)).flat() : []),
      line("*Pet thiết lập phòng thủ để tránh bị cướp đoạt phòng tu luyện cao cấp", [18, 242, 262, 20], { color: "#00ff00" }), press("Thiết lập pet", [285, 242, 120, 23], "plain", () => this.teams.open(defenceTeam(this.session, true))),
      line("Phòng Tu Luyện Công Cộng", [24, 289, 200, 20], { color: YELLOW }), ...(now ? this.hall(now) : []),
      at(make("p", "ghost-rules scroll", RULES), 430, 325, 285, 125), prize);
  }
  private since(guest: Guest | undefined, spot: Spot): HTMLElement {
    const words = line(guest ? clock((Date.now() - guest.since) / SECOND) : "", spot, { align: "center", size: 11 });
    if (guest) words.dataset.since = String(guest.since);
    return words;
  }
  private face(guest: Guest | undefined, left: number, top: number): HTMLElement {
    const source = guest && portraitOf(guest.icon);
    return at(source ? Object.assign(make("img", "ghost-face"), { src: source, alt: guest.name }) : make("div", "ghost-face"), left, top, 34, 34);
  }
  private room(now: Rooms, { guest, seat }: Room, index: number): readonly HTMLElement[] {
    const left = PLACES[index]!;
    const button = press(seat === "free" ? "Tu luyện" : seat === "takeable" ? "Cướp đoạt" : "Đang luyện", [left - 13, 195, 60, 22], "main", () => this.enter(index, seat), 11);
    button.disabled = !now.isOpen || seat === "busy" || now.isAdvanced || now.mine !== undefined;
    return [this.since(guest, [left - 14, 92, 62, 20]), this.face(guest, left, 120), line(guest?.name ?? "", [left - 14, 167, 62, 20], { align: "center", size: 11 }), button];
  }
  private enter(index: number, seat: Room["seat"]): void {
    const words = seat === "takeable" ? TAKEN : `Xác định dùng ${priceOf(this.session)} điểm Chiến tích để vào Phòng Tu Luyện Cao Cấp?`;
    askBox(this.ui, NAME, words, seat === "takeable" ? "Cướp đoạt" : "Tu luyện", () => this.rooms.enterRoom(index));
  }
  private hall(now: Rooms): readonly HTMLElement[] {
    const guests = [...Array.from({ length: HALL.length - 1 }, (_, index) => now.hall[index]), now.mine];
    const button = press(now.mine ? "Hủy bỏ" : "Tu luyện", [330, 424, 60, 22], now.mine ? "plain" : "main", () => {
      if (now.mine) askBox(this.ui, NAME, "Cứ tu luyện đủ 10 phút sẽ tích lũy phần thưởng nhận, nếu hủy sẽ làm mất phần thưởng. Xác định hủy bỏ?", "Hủy bỏ tu luyện", () => this.rooms.leaveHall());
      else askBox(this.ui, NAME, "Xác định vào Phòng Tu Luyện Công Cộng?", "Tu luyện", () => this.rooms.enterHall());
    }, 11);
    button.disabled = !now.isOpen || now.isAdvanced;
    return [...guests.flatMap((guest, index) => [this.face(guest, HALL[index]!, 351), line(guest?.name ?? "", [HALL[index]! - 18, 394, 70, 20], { align: "center", size: 11 })]), this.since(now.mine, [325, 321, 70, 20]), button];
  }
}
