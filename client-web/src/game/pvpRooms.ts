/** "Chiến Trường Dũng Sĩ": rooms of up to three, matched against another room of the same size. The server tells every change to all who look at the list. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export const [LEAST_LEVEL, SEATS, CODE_LENGTH] = [50, 3, 6];
const WAITING = 2;
export interface Guest { readonly id: string; readonly name: string; readonly level: number; readonly ready: boolean }
export interface Room { readonly id: number; readonly leader: string; readonly code: string; readonly min: number; readonly max: number; readonly guests: readonly (Guest | undefined)[] }
export interface Report { readonly won: boolean; readonly points: number; readonly at: Date }
export interface Rank { readonly name: string; readonly points: number }
export interface RoomEvents { tell(words: string): void; ask(title: string, words: string, done: () => void, undone: () => void): void }

export function roomOf(value: Value | undefined): Room | undefined {
  const about = dict(value);
  const id = Number(about.id);
  if (!(id > 0)) return undefined;
  const { min, max } = dict(dict(about.limit).lev);
  const seats = dict(about.memberList);
  return {
    id, leader: String(about.leaderId ?? ""), code: String(about.pass ?? ""), min: Number(min) || 0, max: Number(max) || 0,
    guests: Array.from({ length: SEATS }, (_, index) => {
      const one = dict(seats[String(index + 1)]);
      return one.cid === undefined ? undefined : { id: String(one.cid), name: String(one.name ?? ""), level: Number(one.level) || 0, ready: one.state === true };
    }),
  };
}
export const roomsOf = (all: Value | undefined): ReadonlyMap<number, Room> =>
  new Map(Object.values(dict(all)).map(roomOf).filter((room) => room !== undefined).sort((one, two) => one.id - two.id).map((room) => [room.id, room]));
/** The people of last week's ranks, the best first. */
export const ranksOf = (all: Value | undefined): readonly Rank[] =>
  Object.values(dict(all)).map(dict).filter((one) => one.name !== undefined).sort((one, two) => Number(one.rank) - Number(two.rank)).map(({ name, pnt }) => ({ name: String(name), points: Number(pnt) || 0 }));
export const crowdOf = ({ guests }: Room): number => guests.filter(Boolean).length;

export class PvpRooms {
  all: ReadonlyMap<number, Room> = new Map();
  /** Since when the own room waits for another one. */
  waitsSince: number | undefined;
  points = 0;
  rank = 0;
  reports: readonly Report[] = [];
  /** Last week's ranks, asked for once. */
  best: readonly Rank[] | undefined;
  readonly changed = new Set<() => void>();

  constructor(private readonly session: Session, private readonly events: RoomEvents) {
    const keep = (value: Value | undefined): void => { const room = roomOf(value); if (room) this.keep(new Map([...this.all, [room.id, room]])); };
    for (const call of ["onCreatePVPRoom", "onAddRoomMember", "onEnterPVPRoom"]) session.listen(call, keep);
    session.listen("onDelGroupMember", (room, id) => { if (roomOf(room)) keep(room); else this.keep(new Map([...this.all].filter(([one]) => one !== Number(id)))); });
    session.listen("onUpdatePVPGroupLimit", (id, limit) => this.change(Number(id), (room) => ({ ...room, min: Number(dict(limit).min), max: Number(dict(limit).max) })));
    session.listen("onReadyOrCancel", (value) => { const { cid, state } = dict(value); this.settle(String(cid), state === true); });
    session.listen("onPushPVPQueue", (state) => { this.waitsSince = Number(state) === WAITING ? Date.now() : undefined; this.draw(); });
    session.listen("onRefreshPVPPoint", (value) => this.report(dict(value)));
    session.listen("onRefreshPVPListRank", (rank) => { this.rank = Number(rank) + 1; this.draw(); });
    session.listen("onPVPKickByLeader", (list) => { this.waitsSince = undefined; this.keep(roomsOf(list)); events.tell("Bạn đã bị mời ra khỏi phòng."); });
    session.listen("inviteByLeader", (value) => {
      const { cid, index, name } = dict(value);
      const answer = (yes: number) => (): void => session.sendOnly("sureInvite", cid!, index!, yes);
      events.ask("Chiến Trường Dũng Sĩ", `${String(name)} của phòng ${String(index)} mời bạn gia nhập, đồng ý không?`, answer(1), answer(-1));
    });
  }
  get own(): Room | undefined { return [...this.all.values()].find(({ guests }) => guests.some((one) => one?.id === this.session.me)); }
  get leads(): boolean { return this.own?.leader === this.session.me; }

  async load(): Promise<void> {
    this.keep(roomsOf(await this.session.ask("initPVPRoom")));
    this.best ??= ranksOf(await this.session.ask("getLastPVPRank"));
    this.draw();
  }
  async create(): Promise<void> { this.enter(await this.session.ask("createPVPRoom")); }
  async join(room: Room, code: string): Promise<void> { this.enter(await this.session.ask("addPVPGroup", room.id, Number(room.leader), ...(code ? [Number(code)] : []))); }
  async leave(): Promise<void> { this.waitsSince = undefined; this.keep(roomsOf(await this.session.ask("leftPVPGroup"))); }
  /** Looks no longer at the list, which also leaves a room. */
  away(): void { this.session.sendOnly("leavePVPRoom"); this.all = new Map(); this.waitsSince = undefined; }
  invite(): void { this.session.sendOnly("quickInvite"); }
  kick(id: string): void { this.session.sendOnly("PVPKickByLeader", Number(id)); }
  limit(min: number, max: number): void { this.session.sendOnly("updatePVPGroupLimit", min, max); }
  shut(code: string): void { this.session.sendOnly("updatePVPGroupPass", code); }
  /** The leader starts the search, the others tell that they are ready. */
  ready(): void {
    const { own } = this;
    if (!own) return;
    if (!this.leads && this.waitsSince) return this.events.tell("Đang sắp xếp thi đấu, không thể rời phòng!");
    if (this.leads && !this.waitsSince && own.guests.some((one) => one && one.id !== own.leader && !one.ready)) return this.events.tell("Chưa chuẩn bị, không thể thi đấu!");
    this.session.sendOnly("readyOrStartPVP");
  }

  private enter(value: Value): void { const room = roomOf(value); if (room) this.keep(new Map([...this.all, [room.id, room]])); }
  private change(id: number, edit: (room: Room) => Room): void { const room = this.all.get(id); if (room) this.keep(new Map([...this.all, [id, edit(room)]])); }
  private settle(id: string, ready: boolean): void {
    const { own } = this;
    if (own) this.change(own.id, (room) => ({ ...room, guests: room.guests.map((one) => (one?.id === id ? { ...one, ready } : one)) }));
  }
  private report({ score, oldScore, isWinner }: Dict): void {
    this.points = Number(score) || 0;
    this.reports = [{ won: isWinner === true, points: this.points - (Number(oldScore) || 0), at: new Date() }, ...this.reports];
    this.draw();
  }
  private keep(all: ReadonlyMap<number, Room>): void { this.all = all; this.draw(); }
  private draw(): void { for (const draw of this.changed) draw(); }
}
