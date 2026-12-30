/** A trade with another player. Each side locks an offer once, and the second confirmation carries the trade out on the server. */
import { md5 } from "../net/md5.ts";
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { ownedOf, type Owned } from "./items.ts";
import { idOf, petOf, type Pet } from "./pets.ts";
import { isOn } from "./options.ts";
import type { Session } from "./session.ts";

export const SIDE_PLACES = 5;
const EMPTY = -1;
export type Stage = "open" | "locked" | "confirmed";
export interface Offer { readonly things: readonly (Owned | undefined)[]; readonly pets: readonly (Pet | undefined)[]; readonly money: number; readonly gold: number }
export interface TradeEvents { tell(words: string): void; opened(): void; closed(): void }

const none = <Kind>(): readonly (Kind | undefined)[] => Array.from({ length: SIDE_PLACES }, () => undefined);
export const NOTHING: Offer = { things: none(), pets: none(), money: 0, gold: 0 };
/** What the other side has locked. */
export function offerOf(value: Value | undefined): Offer {
  const { money, gold, itemList, pets, petIds } = dict(value);
  const [items, all] = [dict(itemList), dict(pets)];
  const ids = Object.values(Array.isArray(petIds) ? petIds : dict(petIds)).map(Number);
  return {
    money: Number(money) || 0, gold: Number(gold) || 0,
    things: Array.from({ length: SIDE_PLACES }, (_, index) => (items[String(index + 1)] ? ownedOf(items[String(index + 1)]!) : undefined)),
    pets: Array.from({ length: SIDE_PLACES }, (_, index) => { const about = all[String(ids[index])]; return about ? petOf(about) : undefined; }),
  };
}
const firstFree = (all: readonly unknown[]): number => all.findIndex((one) => one === undefined);
const put = <Kind>(all: readonly (Kind | undefined)[], place: number, one: Kind | undefined): readonly (Kind | undefined)[] => all.map((old, index) => (index === place ? one : old));

export class Trade {
  other: { readonly id: number; readonly name: string } | undefined;
  mine: Offer = NOTHING;
  theirs: Offer = NOTHING;
  stage: Stage = "open";
  theirStage: Stage = "open";
  readonly changed = new Set<() => void>();
  constructor(private readonly session: Session, private readonly events: TradeEvents) {
    session.listen("onRequestTrade", (id, name) => { if (isOn(session.settings.at, true)) this.start(Number(id), String(name)); else session.sendOnly("stopTrade"); });
    session.listen("onTargetLock", (offer) => { if (this.other) { this.theirs = offerOf(offer); this.theirStage = "locked"; this.draw(); } });
    session.listen("onTargetConfirm", () => { if (this.other) { this.theirStage = "confirmed"; this.draw(); } });
    session.listen("onTradeSuccess", () => this.end("Giao dịch thành công!"));
    session.listen("onTradeFail", (words) => this.end(typeof words === "string" && words ? words : "Giao dịch thất bại!"));
    session.listen("onStopTrade", () => this.end("Giao dịch đã bị hủy."));
  }
  async ask(id: string, name: string): Promise<void> {
    if (this.other) return this.events.tell("Bạn đang giao dịch với người khác.");
    const { flag, info } = dict(await this.session.ask("newTrade", Number(id)));
    if (flag === true) this.start(Number(id), name);
    else this.events.tell(String(info ?? "Chưa giao dịch được."));
  }
  stop(): void {
    if (!this.other) return;
    this.session.sendOnly("stopTrade");
    this.end();
  }
  addThing(thing: Owned): void {
    if (this.stage !== "open" || this.mine.things.some((one) => one?.id === thing.id)) return;
    if (thing.bound) return this.events.tell("Vật phẩm đã khóa không thể giao dịch.");
    const place = firstFree(this.mine.things);
    if (place < 0) return this.events.tell(`Mỗi lần chỉ giao dịch được ${SIDE_PLACES} vật phẩm.`);
    this.offer({ things: put(this.mine.things, place, thing) });
  }
  addPet(pet: Pet, place = firstFree(this.mine.pets)): void {
    if (this.stage !== "open" || place < 0 || this.mine.pets.some((one) => one && idOf(one) === idOf(pet))) return;
    this.offer({ pets: put(this.mine.pets, place, pet) });
  }
  removeThing(place: number): void { this.offer({ things: put(this.mine.things, place, undefined) }); }
  removePet(place: number): void { this.offer({ pets: put(this.mine.pets, place, undefined) }); }
  /** The typed money stands in its field already, so nothing is drawn again. */
  pay(coins: Partial<Pick<Offer, "money" | "gold">>): void { if (this.stage === "open") this.mine = { ...this.mine, ...coins }; }
  async lock(): Promise<void> {
    const { things, pets, money, gold } = this.mine;
    const petIds = pets.map((pet) => (pet ? idOf(pet) : EMPTY));
    const items = Object.fromEntries(things.flatMap((one, index) => (one ? [[String(index + 1), one.id]] : [])));
    const { flag, info } = dict(await this.session.ask("tradeLock", { money, gold, petIds, petId: petIds[0]!, items }));
    if (flag !== true) return this.events.tell(String(info ?? "Chưa khóa được."));
    if (!this.other) return;
    this.stage = "locked";
    this.draw();
  }
  /** A plain call, so that the words of the server about a wrong code or a refusal are shown. */
  async confirm(second: string): Promise<void> {
    const { flag, info } = dict(await this.session.askPlain("tradeConfirm", md5(second)));
    if (flag !== true) { if (typeof info === "string" && this.other) this.events.tell(info); return; }
    if (!this.other) return;
    this.stage = "confirmed";
    this.draw();
  }
  private offer(news: Partial<Offer>): void { if (this.stage !== "open") return; this.mine = { ...this.mine, ...news }; this.draw(); }
  private start(id: number, name: string): void {
    this.other = { id, name };
    [this.mine, this.theirs, this.stage, this.theirStage] = [NOTHING, NOTHING, "open", "open"];
    this.events.opened();
  }
  /** The server tells the end to both sides, also to the one that stopped it. */
  private end(words?: string): void {
    if (!this.other) return;
    this.other = undefined;
    this.events.closed();
    if (words) this.events.tell(words);
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
