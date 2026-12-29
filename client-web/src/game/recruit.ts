/** Looking for a group: the open searches of others, and the own one with its members, those who ask to join, and its talk. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export const LEAST_LEVEL = 30;
export const MOST_MEMBERS = 5;
const [SOONEST, LATEST] = [5 * 60_000, 2 * 60 * 60_000] as const;
const A_DAY = 24 * 60 * 60_000;
const [MOST_SAID, SETTLE] = [30, 150] as const;

export interface Goal { readonly id: number; readonly kind: number; readonly name: string; readonly level: number }
export const KINDS: readonly (readonly [id: number, name: string])[] = [[1, "Phụ bản"], [2, "Hoạt động"], [3, "Hằng ngày"]];
const goal = (id: number, kind: number, name: string, level: number): Goal => ({ id, kind, name, level });
/** The list of the original (xmlWill in GroupRecruitPanel.as), with the names the game gives these places. */
export const GOALS: readonly Goal[] = [
  goal(1, 1, "Mê Huyễn Động (Dễ)", 50), goal(2, 1, "Kho Báu Đại Mạc (Dễ)", 60), goal(3, 1, "Lục Tiên Cảnh (Dễ)", 80),
  goal(4, 1, "Liệt Diễm Thâm Uyên (Dễ)", 90), goal(5, 1, "Liệt Diễm Thâm Uyên (Thường)", 90), goal(6, 1, "Liệt Diễm Thâm Uyên (Khó)", 90),
  goal(7, 1, "Lang Huyệt Động (Dễ)", 100), goal(8, 1, "Lang Huyệt Động (Thường)", 100), goal(9, 1, "Lang Huyệt Động (Khó)", 100),
  goal(10, 1, "Phụ Bản Quỷ Hút Máu (Dễ)", 120), goal(11, 1, "Phụ Bản Quỷ Hút Máu (Thường)", 120), goal(12, 1, "Phụ Bản Quỷ Hút Máu (Khó)", 120),
  goal(13, 2, "Bảo Vệ Chiến Vô Ưu", 30), goal(14, 2, "Ác Linh Hiện Thế", 50),
  goal(15, 3, "Nhiệm vụ treo thưởng", 10), goal(16, 3, "Nhiệm vụ Trừ Ma", 50), goal(17, 3, "Nhiệm vụ Tu Luyện", 50),
];
export const goalOf = (id: number): Goal | undefined => GOALS.find((one) => one.id === id);

export interface Room { readonly id: number; readonly leader: string; readonly leaderName: string; readonly least: number; readonly most: number; readonly goal: number; readonly kind: number; readonly time: number; readonly count: number }
export interface Person { readonly id: string; readonly name: string; readonly level: number; readonly kind: number }
export interface Mine { readonly leader: string; readonly goal: number; readonly time: number; readonly least: number; readonly most: number; readonly members: readonly Person[]; readonly asking: readonly Person[] }

export function roomOf(value: Value): Room {
  const about = dict(value);
  const number = (key: string): number => Number(about[key] ?? 0) || 0;
  return { id: number("roomNo"), leader: String(about.cid), leaderName: String(about.leaderName ?? ""), least: number("minLevel"), most: number("maxLevel"), goal: number("fid"), kind: number("type"), time: number("time"), count: number("memberNum") };
}
const personOf = (value: Value): Person => { const { cid, name, level, classId } = dict(value); return { id: String(cid), name: String(name ?? ""), level: Number(level ?? 0), kind: Number(classId ?? 0) }; };
export function mineOf(value: Value): Mine | undefined {
  const { f, d } = dict(value);
  if (f !== true) return undefined;
  const about = dict(d);
  return { leader: String(about.cid), goal: Number(about.fid), time: Number(about.time), least: Number(about.minLevel), most: Number(about.maxLevel), members: listOf(about.members).map(personOf), asking: listOf(about.applyList).map(personOf) };
}

export interface Wish { readonly least: number; readonly most: number; /** Nothing means every goal. */ readonly kind?: number; readonly goal?: number; readonly until: number }
/** The levels must overlap, and the group must start before the hour one can wait for. */
export const fitting = (rooms: readonly Room[], { least, most, kind, goal: wanted, until }: Wish): readonly Room[] => rooms.filter((room) =>
  least <= room.most && most >= room.least && room.time <= until && (wanted !== undefined ? room.goal === wanted : kind === undefined || room.kind === kind));

/** The next time the clock shows this hour. */
export function nextTime(now: number, hour: number, minute: number): number {
  const then = new Date(now).setHours(hour, minute, 0, 0);
  return then < now ? then + A_DAY : then;
}
export const lastTime = (now: number): Date => new Date(now + LATEST - 60_000);
const two = (count: number): string => String(count).padStart(2, "0");
export const clock = (time: number): string => { const at = new Date(time); return `${two(at.getHours())}:${two(at.getMinutes())}`; };
const told = (time: number): string => { const at = new Date(time); return `${at.getHours()} giờ ${at.getMinutes()} phút`; };
/** Why this hour cannot be chosen, in the words of the original. */
export function whyNotAt(now: number, hour: number, minute: number): string | undefined {
  const wait = nextTime(now, hour, minute) - now;
  return wait < SOONEST || wait > LATEST ? `Thời gian server: ${told(now)}\nThời gian đếm ngược: ${told(now + SOONEST + 59_999)} — ${told(now + LATEST)}!` : undefined;
}
export function whyNotOpen({ goal: id, least, most }: { readonly goal: number; readonly least: number; readonly most: number }, level: number): string | undefined {
  const chosen = goalOf(id);
  if (!chosen) return "Chọn yêu cầu Nhóm cụ thể!";
  if (least < chosen.level) return `Cấp độ tối thiểu bạn thiết lập không phù hợp yêu cầu của Nhóm (${chosen.level} cấp)!`;
  if (most < least) return "Cấp độ cao nhất bạn thiết lập thấp hơn mức tối thiểu!";
  return level < least ? `Cấp độ của bạn thấp hơn yêu cầu của nhóm (${least} cấp)!` : undefined;
}

/** What the server says when it refuses, in the words of the game. */
const REFUSED: Readonly<Record<string, string>> = {
  "not group leader": "Chỉ nhóm trưởng mới làm được việc này.", "already in a group": "Bạn đã ở trong một nhóm.", "group is full": "Nhóm đã đủ người.", "room is full": "Nhóm đã đủ người.",
  "already pending in a room": "Bạn đã xin gia nhập, vui lòng đợi nhóm trưởng đồng ý!", "room not found": "Nhóm này không còn mời nữa.", "room creation cooldown active": "Thời gian cách nhau giữa 2 lần mời phải trên 5 phút!",
  "invalid room configuration": "Thiết lập nhóm không phù hợp.", "room application not found": "Người này không còn xin vào nữa.", "member not found in group": "Người này không còn trong nhóm.",
};
const inWords = (error: unknown): never => { const words = error instanceof Error ? error.message : String(error); throw new Error(REFUSED[words] ?? words); };

/** The game itself speaks without a name, and marks names with the colour of the original. */
export interface Line { readonly id: string; readonly who: string; readonly words: string; readonly time: number }
const marked = (name: string): string => `{#FF9900|${name}}`;
export class Recruit {
  mine: Mine | undefined;
  said: readonly Line[] = [];
  readonly changed = new Set<() => void>();
  /** Something was said while nobody looked. */
  hasNews = false;
  private isWatched = false;
  private waiting = false;

  constructor(private readonly session: Session, private readonly tell: (words: string) => void) {
    const hear = (call: string, act: (value: Value) => void): void => session.listen(call, (value) => { act(value ?? null); this.later(); });
    const nameOf = (id: string): string => [...(this.mine?.members ?? []), ...(this.mine?.asking ?? [])].find((one) => one.id === id)?.name ?? (id === session.me ? String(session.self.name ?? "") : "");
    hear("onApplyListChange", (value) => { const { f, d } = dict(value); if (f === true) tell(`${personOf(d ?? null).name} xin gia nhập nhóm của bạn, hãy mau xử lý!`); });
    hear("onAcceptRoomApply", (id) => { if (String(id) === session.me) { this.said = []; tell("Bạn đã được nhận vào nhóm."); } this.note(`${marked(nameOf(String(id)))} gia nhập nhóm!`); });
    hear("onKickRoomMember", (value) => { const { id, name } = personOf(value); if (id === session.me) this.over("Bạn đã bị khai trừ khỏi nhóm!"); else this.note(`${marked(name)} bị khai trừ khỏi nhóm!`); });
    hear("onMemberLeave", (value) => { const { id, name } = personOf(value); if (id === session.me) this.over("Rời nhóm thành công"); else this.note(`${marked(name)} bỏ lời mời nhóm!`); });
    hear("onSetRoomHost", (id) => { if (String(id) === session.me) tell("Bạn đã trở thành nhóm trưởng!"); this.note(`${marked(nameOf(String(id)))} trở thành nhóm trưởng!`); });
    hear("onSetRoomConfig", (value) => {
      const { fid, time } = dict(value);
      if (fid) this.note(`Đổi yêu cầu nhóm thành: ${goalOf(Number(fid))?.name ?? ""}!`);
      if (time) this.note(`Đổi thời gian hẹn trước thành: ${told(Number(time))}!`);
    });
    session.listen("onRoomSay", (value) => { const [id, name, words] = listOf(value); this.add({ id: String(id), who: String(name), words: String(words) }); });
    session.listen("onGroupDismiss", () => { if (this.mine) this.later(); });
  }
  /** The window with what is said was opened or closed. */
  watch(isOpen: boolean): void { this.isWatched = isOpen; if (isOpen) this.hasNews = false; this.draw(); }
  get leads(): boolean { return this.mine?.leader === this.session.me; }

  async rooms(): Promise<{ readonly rooms: readonly Room[]; readonly blocked: boolean }> {
    const answer = await this.session.ask("getRoomList");
    return { rooms: listOf(answer.d).map(roomOf), blocked: answer.st === true };
  }
  async refresh(): Promise<void> {
    const before = this.mine;
    this.mine = mineOf(await this.session.ask("getMyRoom"));
    if (before && !this.mine && before.time <= Date.now()) this.tell("Thời gian hẹn trước đã hết, nhóm mời giải tán!");
    if (!this.mine) this.said = [];
    this.draw();
  }
  async open(wish: { readonly goal: number; readonly least: number; readonly most: number; readonly hour: number; readonly minute: number }): Promise<void> {
    await this.act("createRoom", { minLevel: wish.least, maxLevel: wish.most, fid: wish.goal, type: goalOf(wish.goal)!.kind, hour: wish.hour, minute: wish.minute });
    await this.refresh();
  }
  async change(news: { readonly goal: number } | { readonly hour: number; readonly minute: number }): Promise<void> {
    const { least, most } = this.mine!;
    const chosen = "goal" in news ? goalOf(news.goal)! : undefined;
    const minLevel = Math.max(least, chosen?.level ?? 0);
    await this.act("setRoomConfig", { minLevel, maxLevel: Math.max(most, minLevel), ...("goal" in news ? { fid: news.goal, type: chosen!.kind } : { time: { hour: news.hour, minute: news.minute } }) });
  }
  apply(room: number): Promise<void> { return this.act("applyToRoom", room); }
  accept(id: string): Promise<void> { return this.act("acceptRoomApply", Number(id)); }
  kick(id: string): Promise<void> { return this.act("kickRoomMember", Number(id)); }
  lead(id: string): Promise<void> { return this.act("setRoomHost", Number(id)); }
  leave(): Promise<void> { return this.act("leaveRoom"); }
  say(words: string): Promise<void> { return this.act("roomChat", words); }

  private act(call: string, ...args: readonly Value[]): Promise<void> { return this.session.askQuiet(call, ...args).catch(inWords); }
  /** Several things are told at once, so the room is read only after the last one. */
  private later(): void {
    if (this.waiting) return;
    this.waiting = true;
    setTimeout(() => { this.waiting = false; this.refresh().catch((error: unknown) => console.warn(error)); }, SETTLE);
  }
  private over(words: string): void { this.mine = undefined; this.said = []; this.tell(words); this.draw(); }
  private note(words: string): void { this.add({ id: "", who: "", words }); }
  private add(line: Omit<Line, "time">): void {
    this.said = [...this.said, { ...line, time: Date.now() }].slice(-MOST_SAID);
    this.hasNews = !this.isWatched;
    this.draw();
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
