/** The group of up to five players: who is in it, who asks to join, and what the server tells about it. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";
import { isOn } from "./options.ts";
import type { Session } from "./session.ts";

export interface Member { readonly id: string; readonly name: string; readonly level: number; readonly kind: number; readonly map: number; readonly away: boolean; readonly face: string }
export interface Asking { readonly id: string; readonly name: string; readonly level: number; readonly kind: number }

/** A list of the original: every link names a player and holds the next one. The leader comes first. */
export function namesIn(list: Value | undefined): readonly string[] {
  const names: string[] = [];
  for (let link = dict(dict(list).head); link.obj !== undefined; link = dict(link.next)) names.push(String(link.obj));
  return names;
}
export function membersOf(answer: Dict): readonly Member[] {
  const all = dict(answer.groupCharactorList);
  const away = new Set(Object.values(dict(answer.groupAKFCidList)).map(String));
  return namesIn(answer.mList).filter((id) => all[id]).map((id) => {
    const { name, level, classId, posMapId, iconCode } = dict(all[id]);
    return { id, name: String(name), level: Number(level ?? 0), kind: Number(classId ?? 0), map: Number(posMapId ?? 0), away: away.has(id), face: String(iconCode ?? "") };
  });
}
/** After somebody left the server tells only the numbers of those who stay. */
export const staying = (members: readonly Member[], list: Value | undefined): readonly Member[] => namesIn(list).flatMap((id) => members.find((one) => one.id === id) ?? []);

export type Choice = "lead" | "kick" | "back" | "aside" | "leave";
/** What a press on the head of a member offers, as in the original (GroupInfoCanvas). Who follows gets the same on every head. */
export function choicesOn(id: string, members: readonly Member[], me: string): readonly Choice[] {
  const [one, mine] = [members.find((other) => other.id === id), members.find((other) => other.id === me)];
  if (!one || !mine) return [];
  if (members[0] !== mine) return [mine.away ? "back" : "aside", "leave"];
  if (one === mine) return ["leave"];
  return one.away ? ["kick"] : ["lead", "kick"];
}

/** Why an invitation did not go out, by the number the server gives. */
const FAILED: readonly ((name: string) => string)[] = [
  () => "Khoảng cách quá xa không thể mời nhóm.", (name) => `${name} đã ở trong nhóm.`, (name) => `${name} đã gia nhập nhóm khác.`, () => "Nhóm đã đầy.",
  () => "Chỉ có thể lập nhóm với người chơi cùng đội.", () => "Người chơi này đã có đội, không thể lập nhóm.",
];
const IN_OTHER_GROUP = 2;

export interface PartyEvents {
  tell(words: string): void;
  ask(title: string, words: string, done: () => void, no?: () => void): void;
  /** Who walks behind whom, the leader first. */
  line(ids: readonly string[]): void;
  scatter(ids: readonly string[]): void;
  /** Everybody in the group, the leader first. Nobody when there is none. */
  company(ids: readonly string[]): void;
}

export class Party {
  members: readonly Member[] = [];
  asking: readonly Asking[] = [];
  readonly changed = new Set<() => void>();

  constructor(private readonly session: Session, private readonly events: PartyEvents) {
    const hear = (call: string, act: (about: Dict) => void): void => session.listen(call, (value) => act(dict(value)));
    hear("onGroupInviteSent", ({ name }) => events.tell(`Bạn đã gửi cho ${String(name)} lời mời gia nhập nhóm.`));
    /** Who allows no invitations says no without being asked. */
    hear("onGroupInvited", ({ pid, name }) => !isOn(session.settings.ag, true) ? this.refuse(String(pid)) : events.ask("Lời mời nhóm", `${String(name)} gửi cho bạn lời mời gia nhập nhóm.`, () => this.act(session.ask("groupJoin", Number(pid)), "Không thể gia nhập nhóm."), () => this.refuse(String(pid))));
    hear("onGroupInviteFailed", (about) => this.failed(about));
    hear("onGroupDeny", ({ name }) => events.tell(`${String(name)} từ chối lời mời gia nhập nhóm của bạn.`));
    hear("onGroupRequestDeny", ({ name }) => events.tell(`${String(name)} từ chối cho bạn vào nhóm.`));
    hear("onGroupRequest", (about) => {
      const one = { id: String(about.id), name: String(about.name), level: Number(about.level ?? 0), kind: Number(about.classId ?? 0) };
      this.asking = [...this.asking.filter(({ id }) => id !== one.id), one];
      events.tell(`${one.name} yêu cầu gia nhập nhóm. Mở bảng Nhóm để trả lời.`);
      this.draw();
    });
    hear("onGroupJoined", (about) => this.joined(membersOf(about)));
    hear("onGroupLeave", ({ sid, name, mList }) => {
      const id = String(sid);
      events.scatter([id]);
      if (id === session.me) { this.end("Bạn đã rời nhóm."); return; }
      events.tell(`${String(name)} đã rời nhóm.`);
      this.keep(staying(this.members, mList));
    });
    hear("onGroupDismiss", () => this.end("Nhóm đã giải tán."));
    hear("onGroupGiveLeader", ({ oName, nName }) => events.tell(`${String(oName)} nhường chức nhóm trưởng cho ${String(nName)}.`));
    for (const [call, away] of [["setCharactorAfk", true], ["unSetCharactorAfk", false]] as const) hear(call, ({ cid }) => this.keep(this.members.map((one) => (one.id === String(cid) ? { ...one, away } : one))));
  }

  get inGroup(): boolean { return this.members.length > 0; }
  get leads(): boolean { return this.members[0]?.id === this.session.me; }
  get mine(): Member | undefined { return this.members.find(({ id }) => id === this.session.me); }

  invite(id: string): void { this.act(this.session.ask("groupInvite", Number(id)), "Chưa mời được người này."); }
  /** Asks the leader of a group to be let in. */
  askIn(leader: string): void { this.act(this.session.ask("groupRequest", Number(leader)).then(() => this.events.tell("Đã gửi lời xin vào nhóm.")), "Chưa gửi được lời xin."); }
  leave(): void { this.act(this.session.ask("groupLeave"), "Chưa rời được nhóm."); }
  kick(id: string): void { this.act(this.session.ask("groupKick", Number(id)), "Chưa trục xuất được người này."); }
  lead(id: string): void { this.act(this.session.ask("groupGiveLeader", Number(id)), "Đổi nhóm trưởng thất bại."); }
  stepAside(): void { this.act(this.session.ask("groupAFK"), "Chưa tạm rời nhóm được."); }
  /** Without a book only somebody near the leader can come back. */
  comeBack(isNear: boolean): void { this.act(isNear ? this.session.ask("unGroupAFK", true) : this.session.ask("unGroupAFK"), "Chưa về nhóm được."); }
  accept(id: string): void {
    this.forget(id);
    this.act(this.session.ask("groupAdd", Number(id)), "Thêm thành viên thất bại.");
  }
  reject(id: string): void {
    this.forget(id);
    this.refuse(id);
  }
  forgetAll(): void { this.asking = []; this.draw(); }

  private forget(id: string): void { this.asking = this.asking.filter((one) => one.id !== id); this.draw(); }
  private refuse(id: string): void { this.act(this.session.ask("groupReqDeny", Number(id)), "Chưa gửi được lời từ chối."); }
  private act(asked: Promise<unknown>, failed: string): void {
    const { notes } = this.session;
    asked.catch(() => { if (this.session.notes === notes) this.events.tell(failed); });
  }
  private failed({ type, pid, name }: Dict): void {
    const words = (FAILED[Number(type)] ?? (() => "Chưa mời được người này."))(String(name));
    if (Number(type) !== IN_OTHER_GROUP || this.inGroup) return this.events.tell(words);
    this.events.ask("Xin vào nhóm", `${words} Bạn có muốn xin vào nhóm đó?`, () => this.askIn(String(pid)));
  }
  private joined(members: readonly Member[]): void {
    const before = new Set(this.members.map(({ id }) => id));
    const mine = members.find(({ id }) => id === this.session.me);
    if (!mine) return;
    if (before.size > 0) for (const { id, name } of members) if (!before.has(id)) this.events.tell(`${name} đã gia nhập nhóm.`);
    if (before.size === 0) this.events.tell("Gia nhập nhóm thành công.");
    this.asking = this.asking.filter(({ id }) => !members.some((one) => one.id === id));
    this.keep(members);
    /** Somebody on another map cannot walk behind the leader, and would be stuck. */
    if (before.size === 0 && !mine.away && mine.map !== members[0]!.map) this.stepAside();
  }
  private keep(members: readonly Member[]): void {
    this.members = members;
    this.events.scatter(members.map(({ id }) => id));
    this.events.line(members.filter(({ away }) => !away).map(({ id }) => id));
    this.events.company(members.map(({ id }) => id));
    this.draw();
  }
  private end(words: string): void {
    const ids = this.members.map(({ id }) => id);
    this.events.tell(words);
    this.events.scatter(ids);
    [this.members, this.asking] = [[], []];
    this.events.company([]);
    this.draw();
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
