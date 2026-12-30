/** The pet arenas: teams of the same group ranked against each other. The server ranks from nought, windows from one. The second arena, for ordinary pets, has the same calls with "Wild" behind them. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import { listFor, NO_ORDERS, ordersOf, type Orders } from "./petOrders.ts";
import { idOf, looksOf, type Pet } from "./pets.ts";
import type { Session } from "./session.ts";

/** Which of the two arenas: its name, what stands behind its calls, and its points and shop. */
export interface ArenaKind { readonly title: string; readonly calls: "" | "Wild"; readonly points: string; readonly coin: string; readonly shop: number }
export const PET_ARENA: ArenaKind = { title: "Đấu pet", calls: "", points: "paPnt", coin: "điểm đấu pet", shop: 98 };
export const WILD_ARENA: ArenaKind = { title: "Hoang Thú Tranh Hùng", calls: "Wild", points: "wildPnt", coin: "điểm Hoang Thú", shop: 136 };

export interface Rival { readonly id: number; readonly rank: number; readonly team: string; readonly owner: string; readonly rate: string }
export interface Own { readonly rank: number; readonly today: number; readonly most: number; readonly readyAt: number; readonly combo: number; readonly lastRank: number; readonly group: number }
/** A line of the log. "id" is the other player, whose name stands between the words. A note of the window names nobody. */
export interface Report { readonly id: number; readonly before: string; readonly name: string; readonly words: string }
const NOBODY: Own = { rank: 0, today: 0, most: 20, readyAt: 0, combo: 0, lastRank: -1, group: 0 };
export const [LEAST_LEVEL, FREE_FIGHTS, MOST_FIGHTS] = [35, 20, 30];
const [WAIT, SECONDS_FOR_GOLD, GOLD_A_FIGHT, LOG_LENGTH, WON, PERCENT, SECOND] = [600, 30, 5, 30, 1, 100, 1000];
export const priceOfFight = (most: number): number => (most - FREE_FIGHTS + 1) * GOLD_A_FIGHT;
export const priceOfWait = (seconds: number): number => Math.ceil(seconds / SECONDS_FOR_GOLD);
export const rowsIn = (all: Value | undefined): readonly Dict[] => listOf(all).map((row) => dict(row));

/** Points for a rank, for each group. */
const AWARDS = [40, 60, 80, 100, 120, 140];
const GROWS = 1.02;
const awardAt = (group: number, step: number): number => Math.round((AWARDS[group] ?? AWARDS[0]!) * GROWS ** step);
/** The four chests: ranks from and to, and the steps of their points. */
export const CHESTS = [[3256, 200, 101, 0, 99], [3257, 100, 51, 100, 149], [3258, 50, 11, 150, 189], [3259, 10, 1, 190, 199]] as const;
export const chestWords = (group: number, [, last, first, from, to]: (typeof CHESTS)[number], coin = PET_ARENA.coin): string => `Phần thưởng ${last}: ${coin} từ ${awardAt(group, from)}~${awardAt(group, to)}, xếp hạng từ ${first} đến ${last} thì sẽ được nhận thưởng này`;

/** From left to right in the window. Only as many as the level allows are open. */
export const PLACES = [8, 6, 5, 7, 9] as const;
export type Place = (typeof PLACES)[number];
const GROUP_LEVELS = [35, 75, 95, 115];
export const placesAt = (level: number): readonly Place[] => { const open = Math.max(2, GROUP_LEVELS.filter((least) => level >= least).length + 1); return PLACES.filter((place) => place < 5 + open); };
const GROUPS_FROM = [75, 95, 115, 135, 155];
/** The group of a level, from nought. */
export const groupAt = (level: number): number => GROUPS_FROM.filter((least) => level >= least).length;
/** A pet of a team and what it does by itself. Without orders it acts by chance. */
export interface Member { readonly pet: number; readonly orders: Orders }
export type Team = ReadonlyMap<Place, Member>;
export const memberOf = (pet: Pet): Member => ({ pet: idOf(pet), orders: NO_ORDERS });
export const teamOf = (value: Value | undefined): Team => {
  const all = dict(value);
  return new Map(PLACES.map((place) => { const { pid, cmdList } = dict(all[place]); return [place, { pet: Number(pid) || 0, orders: ordersOf(cmdList) }] as const; }).filter(([, { pet }]) => pet > 0));
};
export const teamFor = (team: Team): Record<string, Value> => Object.fromEntries([...team].map(([place, { pet, orders }]) => [String(place), { pid: pet, pos: place, cmdList: listFor(orders) }]));
/** A kind of pet stands in a team only once. */
export const clashes = (team: Team, pets: ReadonlyMap<number, Pet>, place: Place, pet: Pet): boolean =>
  [...team].some(([other, { pet: id }]) => other !== place && (id === idOf(pet) || looksOf(pets.get(id) ?? {}).id === looksOf(pet).id));

function reportOf(value: Value | undefined): Report {
  const { guest, result, roll, rank, pnt, h_cid: hostId, h_name: host, g_cid: guestId, g_name: other } = dict(value);
  const isWon = Number(result) === WON;
  const points = Number(roll) || 0;
  if (guest) return { id: Number(hostId), before: "", name: String(host ?? ""), words: `${points ? ` đã ${isWon ? "đạt đến" : "trượt"} ${points} điểm,` : ""} khiêu chiến ${isWon ? `thành công${rank === undefined ? "" : `. Bạn đã đạt được hạng ${Number(rank) + 1}`}` : "thất bại, bảo vệ thành công danh hiệu"}` };
  return { id: Number(guestId), before: points ? `Bạn đạt ${points} điểm, khiêu chiến ` : "Khiêu chiến ", name: String(other ?? ""), words: ` ${isWon ? "thành công" : "thất bại"}, nhận ${Number(pnt) || 0} điểm` };
}
export class PetArena {
  own = NOBODY;
  hasEntered = false;
  rivals: readonly Rival[] = [];
  log: readonly Report[] = [];
  /** On when an own fight is shown right after it, as the box in the window says. Forgotten when the game is left, as in the original. */
  isShown = false;
  readonly changed = new Set<() => void>();
  /** The pets the server lets in, once it has told them. The pet arena takes every kind and tells none. */
  fits: ReadonlySet<number> | undefined;
  constructor(private readonly session: Session, private readonly kind: ArenaKind = PET_ARENA) {
    session.listen(this.call("onGetEnemies"), (all) => { this.keep(all); this.draw(); });
    session.listen(this.call("onPetArenaFight"), (value) => {
      const news = dict(value);
      this.keepReport(reportOf(value));
      if (!news.guest) this.own = { ...this.own, today: Number(news.today ?? this.own.today), combo: Number(news.maxCombo ?? this.own.combo), readyAt: this.readyAt(news.cd ?? this.own.readyAt) };
      if (news.enemy) this.keep(news.enemy);
      this.draw();
      if (this.isShown && !news.guest && news.bid) session.sendOnly("replayPetFight", news.bid);
    });
    session.listen(this.call("addArenaNum"), (value) => { this.own = { ...this.own, most: Number(dict(value).max ?? this.own.most) }; this.draw(); });
  }
  call(name: string): string { return name + this.kind.calls; }
  /** The original tells in its log, not in a notice, why a button does nothing. */
  note(words: string): void { this.keepReport({ id: 0, before: "", name: "", words }); this.draw(); }
  waitLeft(now = Date.now()): number { return Math.max(0, Math.min(WAIT, Math.floor((this.own.readyAt - now) / SECOND))); }
  /** Asks again only when the window opens, as the original does. */
  async load(): Promise<void> { await this.session.ask(this.call("getPetArenaData"), false); }
  fight(rival: Rival): void { this.session.sendOnly(this.call("petArenaFight"), rival.id, [rival.rank - 1]); }
  buyFight(): void { this.session.sendOnly(this.call("addPetFightNum"), this.own.most); }
  async endWait(): Promise<void> {
    if ((await this.session.askNumber(this.call("clearArenaCD"))) !== 1) return;
    this.own = { ...this.own, readyAt: 0 };
    this.draw();
  }
  takeAward(): void { this.session.sendOnly(this.call("getPetRankAward")); }
  async enter(name: string, team: Team): Promise<void> { await this.session.ask(this.call("petArenaTicket"), name, teamFor(team)); }
  async team(): Promise<Team> {
    const { conf1, pets } = await this.session.askFor(this.call("onGetPetConf"), this.call("getPetArenaConf"));
    if (this.kind.calls) this.fits = new Set(listOf(pets).map(Number));
    return teamOf(conf1);
  }
  private keepReport(report: Report): void { this.log = [...this.log, report].slice(-LOG_LENGTH); }
  private readyAt(value: Value | undefined): number { const at = Number(value) || 0; return at > 0 ? Math.min(at, Date.now() + WAIT * SECOND) : 0; }
  private keep(all: Value | undefined): void {
    const rows = rowsIn(all);
    this.hasEntered = rows.length > 0;
    this.rivals = rows.map(({ cid, rank, tName, name, win, total }) => ({ id: Number(cid), rank: Number(rank) + 1, team: String(tName ?? ""), owner: String(name ?? ""), rate: Number(total) > 0 ? `${Math.ceil((PERCENT * Number(win)) / Number(total))}%` : "0" })).sort((one, two) => one.rank - two.rank);
    const mine = rows.find(({ cid }) => String(cid) === this.session.me);
    if (mine) this.own = { rank: Number(mine.rank) + 1, today: Number(mine.today) || 0, most: Number(mine.max) || FREE_FIGHTS, readyAt: this.readyAt(mine.cd), combo: Number(mine.maxCombo) || 0, lastRank: Number(mine.lrank ?? -1), group: Number(mine.rid) || 0 };
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
