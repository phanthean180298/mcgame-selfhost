/** The calls of the vessels, the runes and the secret treasures, and what the server told last about their bags. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { bookOf, chipsOf, makingOf, runesOf, treasuresOf, vesselsOf, type Making, type Pile, type Recipe, type Runes, type Vessel } from "./deco.ts";
import type { Owned } from "./items.ts";
import type { Session } from "./session.ts";

const [NOTE, SAID] = ["onSystemMidMsgOrNote", "onSystemSay"];
/** The place for raising a rune, as the server counts it. */
export const ANVIL = -1;

export class Decorating {
  runes: Runes = runesOf(null);
  chips: readonly Pile[] = [];
  treasures: readonly Pile[] = [];
  book: ReadonlyMap<number, ReadonlySet<number>> = new Map();
  making: Making = makingOf(null);
  tries = 0;
  bought = 0;
  /** Set by the window. */
  changed: () => void = () => undefined;

  constructor(private readonly session: Session) {
    const keep = (name: string, learn: (value: Value | undefined) => void): void => session.listen(name, (value) => { learn(value); this.changed(); });
    keep("onRuneBagUpdate", (value) => { this.runes = runesOf(value); });
    keep("updateRuneChipBag", (value) => { this.chips = chipsOf(value); });
    keep("updateMysTreBag", (value) => { this.treasures = treasuresOf(value); });
    keep("updateMysTreBook", (value) => { this.book = bookOf(value); });
    keep("updateMysTreMakeData", (value) => { this.making = makingOf(value); });
    keep("updateMysTreMakeTimes", (value) => { this.tries = Number(value ?? 0); });
  }
  get vessels(): readonly Vessel[] { return vesselsOf(this.session.self.decoInfo); }
  vessel(position: number): Vessel | undefined { return this.vessels.find((one) => one.position === position); }

  async loadRunes(): Promise<void> { this.runes = runesOf(await this.session.askValue("getRuneBagData", Number(this.session.self.id))); }
  async loadTreasures(): Promise<void> {
    const { session } = this;
    const [book, making, bag, chips, tries, bought] = await Promise.all(["onGetMysBookData", "onGetMysMakeData", "onGetMysBagData", "onGetChipBagData", "onGetMakeLimitTimes", "onGetMysAddTimes"].map((call) => session.askValue(call)));
    [this.book, this.making, this.treasures, this.chips] = [bookOf(book), makingOf(making), treasuresOf(bag), chipsOf(chips)];
    [this.tries, this.bought] = [Number(dict(tries ?? null).n ?? 0), Number(dict(bought ?? null).n ?? 0)];
  }
  /** What the treasures of a kind give together, by the kind of the number. */
  async given(kind: number): Promise<ReadonlyMap<number, number>> {
    const all = new Map<number, number>();
    for (const one of Object.values(dict(await this.session.askValue("getMysTreBuffByKind", kind))).map(dict)) all.set(Number(one.t), (all.get(Number(one.t)) ?? 0) + Number(one.propVal));
    return all;
  }
  totals(): Promise<Value> { return this.session.askValue("getMysTreBuffSimpleData"); }
  suit([suit, linked, link]: readonly [number, number, number]): Promise<Value> { return this.session.askValue("getDecoSuitProp", suit, linked, link); }

  private async changeVessels(note: string, call: string, ...args: readonly Value[]): Promise<void> {
    const info = await this.session.askUnless(note, call, ...args);
    if (typeof info === "object" && info !== null) this.session.learnVessels(dict(info));
  }
  activate(shape: number, position: number): Promise<void> { return this.changeVessels(SAID, "activeDecoShow", shape, position); }
  wear(shape: number, position: number, on: boolean): Promise<void> { return this.changeVessels(SAID, on ? "equipDecoShow" : "equipOffDecoShow", shape, position); }
  show(position: number, on: boolean): Promise<void> { return this.changeVessels(SAID, on ? "showDecoShow" : "hideDecoShow", position); }
  look(level: number, position: number): Promise<void> { return this.changeVessels(SAID, "changeShowLvl", level, position); }
  strengthen(position: number): Promise<void> { return this.changeVessels(NOTE, "addDecoHoleLevel", position); }
  /** Stops with a note of another name when the money ends. */
  strengthenTen(position: number): Promise<void> { return this.changeVessels("onMidNote", "addDecoHoleLevelTenTimes", position); }
  setRune(at: number, place: number, bag: number, position: number): Promise<void> { return this.changeVessels(NOTE, "runeSet", at, place, bag, position); }
  takeRune(place: number, bag: number, position: number): Promise<void> { return this.changeVessels(NOTE, "runeRemove", place, this.freeAt(bag), bag, position); }
  private freeAt(bag: number): number {
    const taken = new Set(this.runes.bags[bag]?.map(({ at }) => at));
    let at = 0;
    while (taken.has(at)) at += 1;
    return at;
  }

  private async changeRunes(call: string, ...args: readonly Value[]): Promise<void> { await this.session.sendFor("onRuneBagUpdate", NOTE, call, ...args); }
  toAnvil(at: number, bag: number): Promise<void> { return this.changeRunes("runeMove", at, ANVIL, bag); }
  fromAnvil(bag: number): Promise<void> { return this.changeRunes("runeMove", ANVIL, this.freeAt(bag), bag); }
  arrange(bag: number): Promise<void> { return this.changeRunes("arrangeRuneBag", Number(this.session.self.id), bag); }
  async raise(): Promise<void> { this.runes = runesOf(await this.session.askUnless(NOTE, "runeUpLvl")); }
  resolveRunes(piles: readonly Pile[], bag: number): Promise<void> { return this.changeRunes("runeResolve", Object.fromEntries(piles.map(({ at, id }) => [String(at), id])), bag); }
  async exchange(): Promise<void> { await this.session.sendFor("updateRuneChipBag", NOTE, "exchangeRune"); }

  /** Answers with the treasure that was made: the one of which there are more than before. */
  async make(recipe: Recipe, materials: readonly Owned[]): Promise<number | undefined> {
    const count = (id: number, piles: readonly Pile[]): number => piles.filter((pile) => pile.id === id).reduce((sum, pile) => sum + pile.count, 0);
    const before = this.treasures;
    const places = Object.fromEntries(materials.map(({ id }, index) => [String(index + 1), { idx: Number(id) }]));
    const counts = Object.fromEntries(recipe.needs.map(([, count], index) => [String(index + 1), count]));
    await this.session.sendFor("updateMysTreMakeTimes", NOTE, "makeMysTre", recipe.id, places, counts);
    return this.treasures.find(({ id }) => count(id, this.treasures) > count(id, before))?.id;
  }
  async buyTry(): Promise<void> {
    const { n } = dict(await this.session.askUnless(NOTE, "addLimitMakeTimes"));
    [this.tries, this.bought] = [Number(n ?? this.tries), this.bought + 1];
  }
  async breakUp(piles: readonly Pile[]): Promise<void> { await this.session.sendFor("updateMysTreBag", NOTE, "mysTreObjResolve", Object.fromEntries(piles.map(({ at, id, count }) => [String(at), { mid: id, num: count }]))); }
}
