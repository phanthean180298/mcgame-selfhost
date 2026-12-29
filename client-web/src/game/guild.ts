/** The guild of the player, as the server tells it: the guild itself, its people, those who ask to join, and what each rank may do. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export const LEADER = 1;
const APPLICANT = -1;
export const [NAME_SHORTEST, NAME_LONGEST, FOUNDER_LEVEL, FOUNDER_SILVER] = [2, 10, 50, 1_000_000];
/** A plain name: letters of any language, numbers and single spaces. */
const PLAIN_NAME = /^[\p{L}\p{N}]+(?: [\p{L}\p{N}]+)*$/u;
export const RIGHTS = [
  ["canAdd", "Chiêu", "Chiêu nạp người mới"], ["canQuest", "N.vụ", "Có thể nhận và làm nhiệm vụ bang"], ["canSlot", "Kho", "Quản lý kho bang hội"],
  ["canInfo", "T.báo", "Thay đổi thông báo"], ["canDel", "Trục", "Trục xuất thành viên, quyền này tương đối lớn, thận trọng khi cấp"],
  ["canDuty", "Chức", "Có thể thay đổi chức vụ của các thành viên, quyền này tương đối lớn, thận trọng khi cấp"],
] as const;
export type Right = (typeof RIGHTS)[number][0];
export interface Guild { readonly id: number; readonly name: string; readonly leader: string; readonly master: string; readonly level: number; readonly people: number; readonly most: number; readonly exp: number; readonly money: number; readonly pages: number; readonly notice: string }
export interface Member { readonly id: number; readonly person: string; readonly name: string; readonly rank: number; readonly job: number; readonly level: number; readonly online: boolean; readonly given: number; readonly donated: number }
export interface Rank { readonly rank: number; readonly name: string; readonly rights: ReadonlySet<Right> }

const numbers = (value: Value | undefined): number => Number(value ?? 0) || 0;
export function guildOf(value: Value | undefined): Guild | undefined {
  const about = dict(value);
  if (about.id === undefined) return undefined;
  return {
    id: numbers(about.id), name: String(about.name ?? ""), leader: String(about.ln ?? ""), master: String(about.cid ?? ""), level: numbers(about.level), people: numbers(about.memberNumber), most: numbers(about.memLimit),
    exp: numbers(about.exp), money: numbers(about.money), pages: numbers(about.bagSlotNum), notice: String(about.announcement || about.guildInfo || ""),
  };
}
export const memberOf = (about: Dict): Member => ({
  id: numbers(about.id), person: String(about.cid), name: String(about.name ?? ""), rank: numbers(about.rank), job: numbers(about.class), level: numbers(about.level),
  online: numbers(about.status) > 0, given: numbers(about.normalContrib), donated: numbers(about.donateContrib),
});
export const rankOf = (about: Dict): Rank => ({ rank: numbers(about.rank), name: String(about.name ?? ""), rights: new Set(RIGHTS.map(([right]) => right).filter((right) => numbers(about[right]) > 0)) });
export function nameProblem(name: string): string | undefined {
  if (!PLAIN_NAME.test(name)) return "Chứa ký tự không hợp lệ, vui lòng điền lại!";
  if (name.length < NAME_SHORTEST) return "Tên quá ngắn, vui lòng điền lại!";
  return name.length > NAME_LONGEST ? "Tên quá dài, vui lòng điền lại!" : undefined;
}

/** One of the two ways to look for a guild: its whole number, or a part of its name. Nothing written shows all. */
export type SeekBy = "id" | "name";
export const sought = (all: readonly Guild[], by: SeekBy, words: string): readonly Guild[] =>
  (words === "" ? all : all.filter(({ id, name }) => (by === "id" ? String(id) === words : name.includes(words))));
/** Silver is given by the thousand. */
const SILVER_STEP = 1000;
const GOLD_IN_SILVER = 2000;
const SILVER_A_POINT = 8;
/** What a gift of silver and gold brings the giver, and what it brings the guild. */
export function donation(silver: number, gold: number): { readonly points: number; readonly money: number } {
  const money = silver + gold * GOLD_IN_SILVER;
  return { points: Math.floor(money / SILVER_A_POINT), money };
}
/** Why a gift cannot be given, in the words of the original. */
export function donationProblem(silver: number, gold: number, has: { readonly silver: number; readonly gold: number }): string | undefined {
  if (silver % SILVER_STEP !== 0) return `Số bạc quyên góp phải là bội số của ${SILVER_STEP}`;
  if (has.gold < gold) return "Vàng của bạn không đủ";
  return has.silver < silver ? "Bạc của bạn không đủ" : undefined;
}

/** What a guild takes besides money: materials of the trades, of which the good ones count for more, and its own special material. */
const [PLAIN, RARE] = [new Set([16, 7, 18, 22, 25, 27]), new Set([24, 21, 23, 26, 28])];
const SPECIAL = 2039;
const LEAST_COLOR = 2;
const SHARE = 8;
export interface MaterialGift { readonly points: number; readonly name: string; readonly count: number }
export function materialGift(template: number, color: number, count: number): MaterialGift | string {
  if (template === SPECIAL) return { points: count * 100, name: "Vật liệu bang hội đặc biệt", count };
  if (!PLAIN.has(template) && !RARE.has(template)) return "Chỉ có thể quyên góp nguyên liệu và vật liệu bang hội đặc biệt";
  if (color < LEAST_COLOR) return "Không thể quyên góp nguyên liệu cấp 3 trở xuống";
  const worth = count * color ** 5;
  const isRare = RARE.has(template);
  return { points: Math.floor((worth * (isRare ? 100 : 50)) / SHARE), name: isRare ? "Vật liệu bang hội hiếm" : "Nguyên liệu thường bang hội", count: Math.floor(worth / SHARE) };
}

/** News after which the guild looks different. */
const NEWS = ["onAddGuildMember", "onDelGuildMember", "onConfirmGuildApply", "onUpdateGuildMember", "onUpdateGuildRank", "onDemise", "onGuildPropertyRefresh", "onUpdateGuildNumProp", "updateGuildInfo", "onDelGuild", "onChangeGuildName", "onConstructionSuccess", "onGuildSkillDeveloped"];
export interface GuildEvents { tell(words: string): void; ask(title: string, words: string, done: () => void, no?: () => void): void }

export class Guilds {
  mine: Guild | undefined;
  members: readonly Member[] = [];
  asking: readonly Member[] = [];
  ranks: readonly Rank[] = [];
  all: readonly Guild[] = [];
  readonly changed = new Set<() => void>();
  constructor(private readonly session: Session, private readonly events: GuildEvents) {
    for (const call of NEWS) session.listen(call, () => { if (this.changed.size > 0) this.load().catch(() => undefined); });
    session.listen("onInviteToGuild", (value) => events.ask("Bang Hội", String(dict(value).inviteInfo ?? ""),
      () => this.act("inviteReturned", { agree: 1 }), () => this.act("inviteReturned", { agree: 0 })));
  }
  /** The player among the members. Someone who only asked to join is not one yet. */
  get me(): Member | undefined { return this.members.find(({ person, rank }) => person === this.session.me && rank !== APPLICANT); }
  get waits(): Member | undefined { return this.me ? undefined : this.members.find(({ person, rank }) => person === this.session.me && rank === APPLICANT); }
  get leads(): boolean { return this.me?.rank === LEADER; }
  may(right: Right): boolean { return this.leads || (this.ranks.find(({ rank }) => rank === this.me?.rank)?.rights.has(right) ?? false); }
  rankName(rank: number): string { return this.ranks.find((one) => one.rank === rank)?.name ?? ""; }

  async load(): Promise<void> {
    const { myGuild, memberList, guildRank, applyList } = await this.session.ask("initViewGuildP");
    this.mine = guildOf(myGuild);
    this.members = listOf(memberList).map(dict).map(memberOf).sort((one, two) => one.rank - two.rank || Number(two.online) - Number(one.online) || two.level - one.level);
    this.asking = listOf(applyList).map(dict).map(memberOf);
    this.ranks = listOf(guildRank).map(dict).map(rankOf).sort((one, two) => one.rank - two.rank);
    this.draw();
  }
  async loadAll(): Promise<void> {
    this.all = Object.values(await this.session.ask("initGuildList")).map(guildOf).filter((one) => one !== undefined).sort((one, two) => two.level - one.level || two.people - one.people);
    this.draw();
  }
  found(name: string): void { this.act("addGuild", { name }); }
  join(guild: number): void { this.act("addGuildMember", { gid: guild }, "Đã gửi lời xin gia nhập bang, vui lòng chờ!"); }
  leave(): void { const own = this.me ?? this.waits; if (own) this.act("quitGuild", own.id); }
  disband(): void { this.act("delGuild"); }
  accept(asking: number): void { this.act("confirmGuildApply", { tableId: asking }); }
  refuse(asking: number): void { this.act("refuseGuildMember", asking); }
  kick(member: number): void { this.act("kickGuildMember", member); }
  giveRank(member: number, rank: number): void { this.act("updateGuildMember", { tableId: member, newData: rank }); }
  handOver(person: string): void { this.act("demiseTo", Number(person)); }
  invite(person: string): void { this.act("inviteToMyGuild", Number(person)); }
  notice(words: string): void { if (this.mine) this.act("updateGuildNotice", [this.mine.id, words]); }
  rename(name: string): void { this.act("changeGuildName", name); }
  donate(silver: number, gold: number): void { this.act("contribMoney", { s: silver, g: gold }); }
  /** The server takes materials only while the owner of the game lets it. */
  donateThing(thing: number, count: number): void { this.session.sendOnly("contribMaterial", { num: count, slotId: thing }); }
  saveRanks(ranks: readonly Rank[]): void {
    this.act("updateGuildRank", Object.fromEntries(ranks.flatMap(({ rank, name, rights }) => [[`name${rank}`, name], ...RIGHTS.map(([right]) => [`${right}${rank}`, Number(rights.has(right))])])), "Đã lưu quyền hạn.");
  }
  private act(call: string, value?: Value, done?: string): void {
    const { notes } = this.session;
    const args = value === undefined ? [] : Array.isArray(value) ? value : [value];
    this.session.askQuiet(call, ...args)
      .then(() => { if (done) this.events.tell(done); return this.changed.size > 0 ? this.load() : undefined; })
      .catch(() => { if (this.session.notes === notes) this.events.tell("Chưa làm được việc này. Bạn hãy xem lại quyền hạn rồi thử lại."); });
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
