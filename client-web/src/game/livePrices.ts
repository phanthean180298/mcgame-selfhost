/** What the server asks for goods right now. The prices packed with the pictures can be older than a change of the owner. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Session } from "./session.ts";
import type { Good, Price } from "./shop.ts";

const [MOST, LONGEST, KEPT] = [500, 2500, 60_000];
/** Undefined prices: nobody can buy it now. */
type Known = { readonly at: number; readonly prices: readonly Price[] | undefined };

export function pricesIn(answer: Value): ReadonlyMap<number, readonly Price[] | undefined> {
  const { goods, closed } = dict(answer);
  const open = Object.entries(dict(goods ?? null)).map(([id, prices]) => [Number(id), listOf(prices).map((price) => { const [kind, amount] = listOf(price); return [Number(kind), Number(amount)] as const; })] as const);
  return new Map<number, readonly Price[] | undefined>([...open, ...listOf(closed ?? null).map((id) => [Number(id), undefined] as const)]);
}

export class LivePrices {
  private known: ReadonlyMap<number, Known> = new Map();
  /** When the server last gave no answer: it is left alone for a while. */
  private silentAt = -Infinity;
  constructor(private readonly session: Pick<Session, "ask">, private readonly now: () => number = Date.now) {}

  forget(): void { this.known = new Map(); }
  /** The goods that are on sale, with the price of this moment. Without an answer they stay as they were packed. */
  async of(goods: readonly Good[]): Promise<readonly Good[]> {
    const oldest = this.now() - KEPT;
    const unknown = goods.map(([id]) => id).filter((id) => (this.known.get(id)?.at ?? -Infinity) < oldest);
    if (this.silentAt < oldest) for (let from = 0; from < unknown.length; from += MOST) if (!(await this.learn(unknown.slice(from, from + MOST)))) break;
    return goods.flatMap((good): readonly Good[] => {
      const live = this.known.get(good[0]);
      if (!live) return [good];
      if (!live.prices) return [];
      const [id, equipment, template, , ...rest] = good;
      return [[id, equipment, template, live.prices, ...rest]];
    });
  }
  /** The price the server told, to send back with the purchase: it refuses when that is no longer true. */
  shown(id: number): readonly Price[] | undefined { return this.known.get(id)?.prices; }

  private async learn(ids: readonly number[]): Promise<boolean> {
    const late = new Promise<undefined>((done) => { setTimeout(done, LONGEST, undefined); });
    const answer = await Promise.race([this.session.ask("shopPrices", ids).catch(() => undefined), late]);
    const news = answer ? pricesIn(answer) : new Map();
    const at = this.now();
    if (news.size === 0) { this.silentAt = at; return false; }
    this.known = new Map([...this.known, ...[...news].map(([id, prices]) => [id, { at, prices }] as const)]);
    return true;
  }
}
