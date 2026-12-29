/** One's own room (PVPGroupPanel): three circles to stand on, the numbers of the room, and the news of its fights. */
import { CLASSES, numberOf } from "../game/hero.ts";
import { CODE_LENGTH, type Guest, type PvpRooms, type Report, type Room } from "../game/pvpRooms.ts";
import type { Session } from "../game/session.ts";
import { askBox, attempt, codeInput } from "./ask.ts";
import { coloured } from "./colouredWords.ts";
import { make } from "./dom.ts";
import { line, press, rule, stepper, tabsAt, told, type Spot } from "./exact.ts";
import { Figure } from "./figure.ts";
import { sign } from "./frame.ts";
import { hint } from "./hover.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";
import type { PersonWindow } from "./personPanel.ts";
import { tabRow } from "./tables.ts";

const HEAD = { size: 15, bold: true, align: "center", color: "#ffdf71" } as const;
/** The word of this line is longer than the others. */
const RANK_LINE = 3;
const SEATS = [[273, 341, 0, 0], [108, 247, 195, 165], [423, 247, 456, 165]] as const;
const MOST_LEVEL = 180;
const SECOND = 1000;
const two = (value: number): string => String(value).padStart(2, "0");
const reportWords = ({ won, points, at: when }: Report): string =>
  `{#00FF00|[Chiến báo ${two(when.getHours())}:${two(when.getMinutes())}]} Bạn đã ${won ? "chiến thắng" : "thua"}, nhận ${points} điểm`;

export interface RoomDoors { readonly bag: () => void; readonly auto: () => void }

export class PvpRoomPanel {
  private box: HTMLElement | undefined;
  private clock = 0;
  private limits: readonly [number, number] = [0, 0];
  private readonly body = make("div");
  private readonly waited = line("", [230, 62, 230, 68], { size: 60, align: "center" });
  private readonly figures = SEATS.map(() => new Figure(130, 145));
  private readonly looks = new Map<string, readonly [look: string, hue: number]>();
  constructor(private readonly rooms: PvpRooms, private readonly session: Session, private readonly ui: HTMLElement, private readonly person: PersonWindow, private readonly doors: RoomDoors, private readonly tell: (words: string) => void) {}

  get isOpen(): boolean { return this.box !== undefined; }
  show(room: Room): void {
    if (!this.box) {
      this.box = originalWindow("Chiến Trường Dũng Sĩ", { width: 900, height: 570 }, () => this.askOut(), this.body, this.waited);
      this.box.classList.add("duel-room");
      this.waited.classList.add("room-clock");
      this.clock = window.setInterval(() => this.drawWait(), SECOND);
      showWindow(this.ui, this.box);
    }
    this.draw(room);
  }
  hide(): void {
    dropWindow(this.box);
    this.box = undefined;
    window.clearInterval(this.clock);
  }
  private askOut(): void {
    if (this.rooms.waitsSince) return this.tell("Đang sắp xếp thi đấu, không thể rời phòng!");
    askBox(this.ui, "Chiến Trường Dũng Sĩ", "Xác nhận rời phòng?", () => { void attempt(this.session, this.tell, this.rooms.leave(), "Chưa rời được phòng."); });
  }
  private drawWait(): void {
    const { waitsSince } = this.rooms;
    const passed = waitsSince ? Math.floor((Date.now() - waitsSince) / SECOND) : 0;
    this.waited.textContent = waitsSince ? `${two(Math.floor(passed / 60))}:${two(passed % 60)}` : "";
  }
  private draw(room: Room): void {
    this.drawWait();
    this.body.replaceChildren(...room.guests.flatMap((one, seat) => (one ? this.seat(room, one, seat) : [])), this.numbers(room), this.self(room), this.news(),
      press("Thiết lập", [648, 494, 72, 23], "plain", this.doors.auto), this.picture(sign("bag", "Túi", this.doors.bag), "room-bag", [750, 482, 40, 45]), this.picture(this.quit(), "room-quit", [798, 480, 50, 50]));
  }
  private tab(words: string, left: number, top: number, done: () => void): HTMLElement {
    const row = tabRow(words, [{ name: words, opens: done }], () => undefined);
    row.firstElementChild!.ariaSelected = "false";
    return tabsAt(row, left, top, [66]);
  }
  private picture(button: HTMLElement, name: string, spot: Spot): HTMLElement {
    button.classList.add(name);
    return at(button, ...spot);
  }
  private quit(): HTMLElement {
    const quit = hint(make("button"), "Rời phòng");
    Object.assign(quit, { type: "button", ariaLabel: "Rời phòng" });
    quit.addEventListener("click", () => this.askOut());
    return quit;
  }
  private seat(room: Room, one: Guest, seat: number): readonly HTMLElement[] {
    const [x, y, readyX, readyY] = SEATS[seat]!;
    const figure = this.figures[seat]!;
    this.look(one.id, figure);
    const isLeader = one.id === room.leader;
    const isMe = one.id === this.session.me;
    const out = [
      at(figure.view, x - 5, y - 15), line(one.name, [x + 70, y - 15, 65, 20], { align: "center" }), line(`Cấp: ${one.level}`, [x + 70, y + 3, 65, 20], { align: "center" }),
      ...(isLeader ? [at(make("i", "room-leader"), x + 45, y - 10, 22, 21)] : []), ...(isMe ? [] : [this.tab("Thông tin", x + 32, y + 130, () => this.person.show(one.id))]),
      ...(this.rooms.leads && !isMe ? [this.tab("Rời phòng", x + 32, y - 42, () => askBox(this.ui, "Chiến Trường Dũng Sĩ", `Xác nhận trục xuất ${one.name}?`, () => this.rooms.kick(one.id)))] : []),
      ...(one.ready && !isLeader ? [line("Sẵn sàng", [readyX, readyY, 60, 24])] : []),
    ];
    return out;
  }
  /** People of the room may stand on other maps, so the server tells how they look. */
  private look(id: string, figure: Figure): void {
    const { self, me } = this.session;
    if (id === me) return figure.show(String(self.resCode ?? ""), numberOf(self, "colorCode"));
    const known = this.looks.get(id);
    if (known) return figure.show(...known);
    this.person.lookOf(id).then((look) => { this.looks.set(id, look); figure.show(...look); }).catch(() => undefined);
  }
  private numbers(room: Room): HTMLElement {
    const { leads } = this.rooms;
    this.limits = [room.min, room.max];
    const code = Object.assign(codeInput("Mật mã phòng", CODE_LENGTH), { value: room.code, required: false, disabled: !leads });
    const save = press("Sửa", [159, 9, 36, 21], "plain", () => {
      const [min, max] = this.limits;
      if (min > max) return this.tell("Cấp thấp nhất phải nhỏ hơn cấp cao nhất.");
      if (min !== room.min || max !== room.max) this.rooms.limit(min, max);
      if (code.value !== room.code && code.reportValidity()) this.rooms.shut(code.value);
    });
    save.hidden = !leads;
    const least = stepper([70, 35, 59, 22], "Cấp thấp nhất", room.min, MOST_LEVEL, (value) => { this.limits = [value, this.limits[1]]; });
    const most = stepper([137, 35, 58, 22], "Cấp cao nhất", room.max, MOST_LEVEL, (value) => { this.limits = [this.limits[0], value]; });
    for (const one of [least, most]) one.classList.toggle("off", !leads);
    return at(make("div", "area", line(`P: ${room.id}`, [10, 10, 60, 20]), line("Pass:", [70, 10, 38, 20]), at(code, 102, 10, 56, 21), save, line("Giới hạn lv:", [10, 39, 62, 20]), least, most), 690, 10, 200, 67);
  }
  private self(room: Room): HTMLElement {
    const { self } = this.session;
    const { leads, waitsSince, points, rank } = this.rooms;
    const isReady = room.guests.some((one) => one?.id === this.session.me && one.ready);
    const rows = [["Tên", String(self.name ?? "")], ["Cấp độ", String(numberOf(self, "level"))], ["Nghề", CLASSES[numberOf(self, "classId")] ?? ""], ["Xếp hạng", String(rank)], ["Điểm", String(points)]] as const;
    return at(make("div", "area", line("Thông tin cá nhân", [0, 8, 200, 24], HEAD), rule(3, 32, 194), ...rows.flatMap(([name, words], index) => [line(name, [35, 45 + index * 25, 55, 20]), line(words, [index === RANK_LINE ? 88 : 78, 45 + index * 25, 105, 20])]),
      ...(leads ? [press("Mời nhanh", [35, 168, 72, 23], "plain", () => this.rooms.invite())] : []),
      press(leads ? (waitsSince ? "Bỏ sắp xếp" : "Bắt đầu") : isReady ? "Hủy" : "Chuẩn bị", [118, 168, 60, 23], "plain", () => this.rooms.ready())), 690, 85, 200, 200);
  }
  private news(): HTMLElement {
    const words = make("div", "scroll room-news", ...this.rooms.reports.map((one) => make("p", "", ...coloured(reportWords(one)))));
    return at(make("div", "area", line("Chiến báo cá nhân", [0, 8, 200, 24], HEAD), rule(3, 32, 194), told(words, [10, 45, 180, 125])), 690, 292, 200, 180);
  }
}
