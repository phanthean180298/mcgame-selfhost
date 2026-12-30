/**
 * Silver and gold that are not bound are locked when a player signs in, as in the original: the first payment asks for the second password, and a
 * press on the coin in the bag locks them again. Things that cannot be undone want the password once. The server knows nothing of these locks.
 */
import { dict } from "./battle.ts";
import { GOLD, SILVER, type Good, type Pay } from "./shop.ts";
import type { SecondWord } from "./secondWord.ts";
import type { Value } from "../net/channel.ts";
import { md5 } from "../net/md5.ts";

export type Coin = "gold" | "money";
export type Need = Coin | "word";
/** What stands over the question for the password. */
export const LOCK_TITLES: Readonly<Record<Need, string>> = { gold: "vàng mở khóa", money: "bạc mở khóa", word: "Mở khóa" };
/** The player did not open the lock. Nobody needs to tell him so. */
export class StillLocked extends Error {}

type Rule = (args: readonly Value[], pay: Pay) => Need | undefined;
const goldWhen = (isPaid: (args: readonly Value[]) => boolean): Rule => (args) => (isPaid(args) ? "gold" : undefined);
const always = (need: Need): Rule => () => need;
const buysMissing = goldWhen((args) => args.at(-1) === "auto");
/** Only when the player pays with gold that is not bound. */
const whenFree: Rule = (_, pay) => (pay.gold === "gold" ? "gold" : undefined);
const restCost: Rule = ([way], pay) => (way === SILVER_REST ? (pay.silver === "money" ? "money" : undefined) : whenFree([], pay));
const BY_GOLD = 1;
/** The first way to take the experience of a rest costs silver, the others gold. */
const SILVER_REST = 1;
/** The third pack of the imprint window costs silver. */
const SILVER_PACK = 3;
/** The calls of the original that look at a lock first, and when. */
const RULES: Readonly<Record<string, Rule>> = {
  autoTaskCompleteByGold: goldWhen(([, isQuestion]) => isQuestion !== true),
  openPetPlaces: goldWhen(([, , , cost, purse]) => Number(cost) > 0 && purse === "gold"),
  openHoleMonsterHeart: always("gold"),
  upgradeMonsterHeartItem: goldWhen((args) => args[4] === true),
  buySendCombine: always("gold"),
  upGuardSid: goldWhen(([, way]) => way === BY_GOLD),
  getNineBossAward: goldWhen(([, way]) => way === BY_GOLD),
  buyTXKCEXP: always("gold"),
  buyMYyanliao: goldWhen(([, pack]) => pack !== SILVER_PACK),
  updateQiLingProp: buysMissing,
  updateChongZhu: buysMissing,
  lookFormula: always("gold"),
  levelUpEMedalByGold: always("gold"),
  contractPet: goldWhen(([, buys]) => buys === true),
  contractPetTen: goldWhen(([, buys]) => buys === true),
  toPetFeatherNextStep: always("gold"),
  buyVipShopItem: whenFree,
  buySystemItemMulti: whenFree,
  activateHeiyaoshiPoint: goldWhen(([way]) => way === 2),
  increaseChallengeTimeByGold: always("gold"),
  exchangeKPByGold: always("gold"),
  addPracticeExp: goldWhen(([, isGold]) => isGold === true),
  getOfflineExp: restCost,
  getPetOfflineExp: restCost,
  contribMoney: ([sums]) => (Number(dict(sums).g) > 0 || Number(dict(sums).s) > 0 ? "word" : undefined),
  transformExp: always("word"),
  transformExpInPanel: always("word"),
  runeResolve: always("word"),
  breakMedal: always("word"),
  resolvePetStone: always("word"),
  resolveMonsterHeart: always("word"),
  fairyGrowUp: ([, way]) => (way === 1 || way === 2 ? "word" : undefined),
};
export const needOf = (call: string, args: readonly Value[], pay: Pay): Need | undefined => RULES[call]?.(args, pay);
/** The free money a thing in a shop takes. */
export const coinsFor = ([, , , prices, unbound]: Good, pay: Pay): readonly Coin[] => prices.flatMap(([kind]): readonly Coin[] => {
  if (kind === SILVER) return unbound === 1 || pay.silver === "money" ? ["money"] : [];
  return kind === GOLD && (unbound === 1 || pay.gold === "gold") ? ["gold"] : [];
});

export class MoneyLock {
  private shut: ReadonlySet<Coin> = new Set<Coin>(["gold", "money"]);
  /** Asks the player for the password. Nothing when he turns away. */
  asks: (title: string) => Promise<string | undefined> = () => Promise.resolve(undefined);
  private readonly verify: (proof: string) => Promise<boolean>;
  private readonly word: SecondWord;
  private readonly changed: () => void;
  constructor(word: SecondWord, verify: (proof: string) => Promise<boolean>, changed: () => void) {
    [this.word, this.verify, this.changed] = [word, verify, changed];
    word.forget();
  }
  isShut(need: Need): boolean { return need === "word" ? this.word.known === "" : this.shut.has(need); }
  close(coin: Coin): void { this.shut = new Set([...this.shut, coin]); this.changed(); }
  /** Asks and opens. Fails when the player turns away or the word is wrong: the server tells him about a wrong one. */
  async open(need: Need): Promise<void> {
    const typed = await this.asks(LOCK_TITLES[need]);
    if (typed === undefined) throw new StillLocked();
    this.word.type(typed);
    if (!(await this.verify(md5(typed)))) throw new StillLocked();
    this.word.taken(md5(typed));
    if (need !== "word") this.shut = new Set([...this.shut].filter((coin) => coin !== need));
    this.changed();
  }
  /** What to wait for before this call may go to the server, if anything. */
  before(call: string, args: readonly Value[], pay: Pay): Promise<void> | undefined {
    const need = needOf(call, args, pay);
    return need && this.isShut(need) ? this.open(need) : undefined;
  }
  /** Before free money is paid in a shop. */
  async pay(coins: readonly Coin[]): Promise<void> { for (const coin of coins) if (this.isShut(coin)) await this.open(coin); }
}
