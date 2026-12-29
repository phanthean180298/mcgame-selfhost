/** The page "Viết thư" in the places of the original (MailManagerPanel): name, subject, words, a place for one thing or one pet, and the silver and gold that are given and asked for. */
import { numberOf } from "../game/hero.ts";
import { LONGEST_SUBJECT, LONGEST_TEXT } from "../game/mail.ts";
import type { Coins, Parcel } from "../game/parcel.ts";
import { isLocked } from "../game/petTraining.ts";
import type { Session } from "../game/session.ts";
import { takesDrops, takesPets } from "./carry.ts";
import { make } from "./dom.ts";
import { box, line, press } from "./exact.ts";
import { slot } from "./frame.ts";
import { hint } from "./hover.ts";
import { explain, see } from "./itemView.ts";
import { at } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const CYAN = "#1deefb";
const HOW = "Kéo vật phẩm hoặc pet từ túi đồ vào ô này để gửi kèm, nhấp đôi để lấy ra.";
type Side = "gives" | "asks";
type Coin = keyof Coins;
const NONE: Coins = { money: 0, gold: 0 };
const SIDES = [["gives", "Tặng", [86, 273, 55, 22], 69], ["asks", "Thu phí", [175, 272, 71, 22], 157]] as const;
const COINS = [["money", "Bạc", 299], ["gold", "Vàng", 321]] as const;
export interface Draft { readonly to: string; readonly subject: string; readonly text: string; readonly parcel: Parcel }

export class MailWriting {
  readonly view = make("div");
  private parcel: Parcel = {};
  private readonly parts = make("div");
  private readonly receiver = Object.assign(make("input"), { ariaLabel: "Người nhận", maxLength: 30, autocomplete: "off" });
  private readonly subject = Object.assign(make("input"), { ariaLabel: "Tiêu đề", maxLength: LONGEST_SUBJECT, autocomplete: "off" });
  private readonly text = Object.assign(make("textarea"), { ariaLabel: "Nội dung", maxLength: LONGEST_TEXT });
  constructor(private readonly session: Session, private readonly tell: (words: string) => void, private readonly openBag: () => void, send: (draft: Draft) => void) {
    this.view.append(at(make("div", "well"), 15, 80, 250, 300), line("Người nhận", [25, 91, 56, 18]), at(this.receiver, 84, 90, 168, 19), line("Tiêu đề", [25, 116, 56, 18]), at(this.subject, 84, 116, 168, 19),
      at(this.text, 27, 143, 227, 125), line("Kèm", [25, 276, 38, 18]), this.parts, press("Gửi", [204, 345, 48.4, 23], "plain", () => send(this.draft)));
    this.draw();
  }
  private get draft(): Draft {
    const [to, subject, text] = [this.receiver, this.subject, this.text].map(({ value }) => value.trim()) as [string, string, string];
    return { to, subject, text, parcel: this.parcel };
  }
  /** Begins a mail to this player. */
  to(name: string): void { this.receiver.value = name; }
  focus(): void { this.subject.focus(); }
  clear(): void {
    for (const field of [this.receiver, this.subject, this.text]) field.value = "";
    this.put({});
  }
  private put(parcel: Parcel): void { this.parcel = parcel; this.draw(); }
  private fill(news: Pick<Parcel, "thing" | "pet">): void { const { gives, asks } = this.parcel; this.put({ ...(gives ? { gives } : {}), ...(asks ? { asks } : {}), ...news }); }
  private draw(): void { this.parts.replaceChildren(this.place(), ...SIDES.flatMap(([side, words, spot, left]) => this.side(side, words, spot, left))); }

  private place(): HTMLElement {
    const { thing, pet } = this.parcel;
    const hold = at(make("div"), 28, 300, 34, 34);
    const show = (one: HTMLElement): void => { one.addEventListener("dblclick", () => this.fill({})); hold.replaceChildren(one); };
    hold.append(hint(slot(undefined, () => { this.openBag(); this.tell(HOW); }), HOW));
    if (thing) see(thing).then((seen) => show(hint(slot(seen.item, () => undefined), () => explain(seen)))).catch((error: unknown) => console.warn("The thing of a mail could not be shown.", error));
    if (pet) show(hint(slot(petItem(pet), () => undefined), () => petTip(pet)));
    takesDrops(hold, (from) => {
      const own = [...this.session.things.values()].find(({ place }) => place === from);
      if (!own) return;
      if (own.bound) return this.tell("Vật phẩm đã khóa không thể gửi qua thư.");
      this.fill({ thing: own });
    });
    takesPets(hold, (id) => {
      const own = this.session.pets.get(id);
      if (!own) return;
      if (isLocked(own)) return this.tell("Không thể gửi bưu kiện pet đã khóa!");
      this.fill({ pet: own });
    });
    return hold;
  }
  /** The numbers can be typed only while the box is ticked. */
  private side(side: Side, words: string, spot: readonly [number, number, number, number], left: number): readonly HTMLElement[] {
    const coins = this.parcel[side];
    const tick = box(words, spot, coins !== undefined, () => { const { [side]: _, ...rest } = this.parcel; this.put(coins ? rest : { ...rest, [side]: NONE }); }, undefined, CYAN);
    tick.classList.add("bold");
    return [tick, ...COINS.flatMap(([coin, name, top]) => [at(make("i", `cash ${coin}`), left, top, 16, 16), this.amount(side, coin, `${words}: ${name}`, [left + 17, top - 1])])];
  }
  private amount(side: Side, coin: Coin, name: string, [left, top]: readonly [number, number]): HTMLInputElement {
    const coins = this.parcel[side];
    const input = Object.assign(make("input", "payment"), { type: "text", inputMode: "numeric", maxLength: 10, autocomplete: "off", ariaLabel: name, value: String(coins?.[coin] ?? 0), disabled: coins === undefined });
    const read = (): number => Math.min(this.most(side, coin), Math.max(0, Math.floor(Number(input.value) || 0)));
    input.addEventListener("focus", () => input.select());
    input.addEventListener("input", () => { this.parcel = { ...this.parcel, [side]: { ...(this.parcel[side] ?? NONE), [coin]: read() } }; });
    input.addEventListener("change", () => { input.value = String(read()); });
    return at(input, left, top, 68, 18);
  }
  /** Nobody gives more than he has. What can be asked for ends where a mail can hold no more. */
  private most(side: Side, coin: Coin): number { return Math.min(MOST, side === "gives" ? numberOf(this.session.self, coin) : MOST); }
}
const MOST = 2_000_000_000;
