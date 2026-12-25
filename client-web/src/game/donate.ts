/** Donate and coin of the account: coin into gold, gifts for exchanged coin, and the donate shop. Closed until the server says it is open. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";

export interface DonateItem { readonly equipment: boolean; readonly template: number; readonly count: number; readonly bound: boolean }
export interface Milestone { readonly id: number; readonly coin: number; readonly name: string; readonly money: number; readonly gold: number; readonly items: readonly DonateItem[]; readonly claimed: boolean }
export interface DonateGood extends DonateItem { readonly id: number; readonly price: number; readonly limit: number; readonly bought: number; readonly endsAt: number }
export interface DonateState { readonly enabled: boolean; readonly goldPerCoin: number; readonly donate: number; readonly coin: number; readonly exchanged: number; readonly milestones: readonly Milestone[]; readonly goods: readonly DonateGood[] }
export interface DonateLine { readonly asset: string; readonly amount: number; readonly reason: string; readonly date: number }

const EQUIPMENT = 19;
export const CLOSED: DonateState = { enabled: false, goldPerCoin: 0, donate: 0, coin: 0, exchanged: 0, milestones: [], goods: [] };
export const NOT_OPEN = "Tính năng này chưa mở.";
export const REASONS: Readonly<Record<string, string>> = { order: "Cộng từ donate", reverse: "Hủy đơn", exchange: "Đổi vàng", purchase: "Mua đồ" };
export const MOST_AT_ONCE = 99;

const itemOf = (value: Value): DonateItem => { const { itemType, itemId, count, bound } = dict(value); return { equipment: Number(itemType) === EQUIPMENT, template: Number(itemId), count: Number(count), bound: bound === true }; };
export function donateOf(value: Value | undefined): DonateState {
  const { enabled, goldPerCoin, donate, coin, exchanged, milestones, goods } = dict(value);
  if (enabled !== true) return CLOSED;
  return {
    enabled, goldPerCoin: Number(goldPerCoin), donate: Number(donate), coin: Number(coin), exchanged: Number(exchanged),
    milestones: listOf(milestones).map((one) => { const row = dict(one); return { id: Number(row.id), coin: Number(row.coin), name: String(row.name ?? ""), money: Number(row.money) || 0, gold: Number(row.gold) || 0, items: listOf(row.items).map(itemOf), claimed: row.claimed === true }; }),
    goods: listOf(goods).map((one) => { const row = dict(one); return { ...itemOf(one), id: Number(row.id), price: Number(row.price), limit: Number(row.limit) || 0, bought: Number(row.bought) || 0, endsAt: Number(row.endsAt) || 0 }; }),
  };
}
/** How many of a good may still be bought. */
export const leftOf = ({ limit, bought }: DonateGood): number => (limit > 0 ? Math.max(0, limit - bought) : MOST_AT_ONCE);
/** randomUUID is missing on a page without https. */
const newRequest = (): string => [...crypto.getRandomValues(new Uint8Array(16))].map((one) => one.toString(16).padStart(2, "0")).join("");

export class Donates {
  state = CLOSED;
  readonly changed = new Set<() => void>();
  /** A press whose answer was lost keeps its number, so that a second press counts once. */
  private readonly unanswered = new Map<string, string>();
  constructor(private readonly session: Session) {}
  async load(): Promise<DonateState> { this.learn(dict(await this.session.ask("donateState")).state); return this.state; }
  exchange(coin: number): Promise<string> { return this.once(`gg ${coin}`, (request) => this.session.ask("gg", coin, 0, request)); }
  buy({ id, price }: DonateGood, count: number): Promise<string> { return this.once(`buy ${id} ${count} ${price}`, (request) => this.session.ask("donateBuy", id, count, price, request)); }
  async take(milestone: number): Promise<string> { return this.answer(await this.session.ask("donateGift", milestone)); }
  async history(): Promise<readonly DonateLine[]> {
    return listOf(await this.session.ask("donateHistory")).map(dict).map(({ asset, amount, reason, date }) => ({ asset: String(asset), amount: Number(amount), reason: String(reason), date: Number(date) }));
  }
  private async once(deed: string, ask: (request: string) => Promise<Value>): Promise<string> {
    const request = this.unanswered.get(deed) ?? newRequest();
    this.unanswered.set(deed, request);
    const answer = await ask(request);
    this.unanswered.delete(deed);
    return this.answer(answer);
  }
  private answer(value: Value): string {
    const { ok, message, state } = dict(value);
    this.learn(state);
    if (ok !== true) throw new Error(String(message || "Chưa làm được, hãy thử lại sau."));
    return String(message ?? "");
  }
  private learn(state: Value | undefined): void { if (!state) return; this.state = donateOf(state); for (const draw of this.changed) draw(); }
}
