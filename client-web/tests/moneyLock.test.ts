import { expect, test } from "vitest";
import { coinsFor, MoneyLock, needOf, StillLocked } from "../src/game/moneyLock.ts";
import { SecondWord } from "../src/game/secondWord.ts";
import { md5 } from "../src/net/md5.ts";
import type { Good, Pay } from "../src/game/shop.ts";

const bound: Pay = { silver: "moneyBind", gold: "goldBind" };
const free: Pay = { silver: "money", gold: "gold" };
const RIGHT = "654321";
function lockWith(answers: readonly (string | undefined)[]): { lock: MoneyLock; word: SecondWord; titles: string[]; draws: () => number } {
  const word = new SecondWord();
  const titles: string[] = [];
  let [turn, draws] = [0, 0];
  const lock = new MoneyLock(word, (proof) => Promise.resolve(proof === md5(RIGHT)), () => { draws += 1; });
  lock.asks = (title) => { titles.push(title); turn += 1; return Promise.resolve(answers[turn - 1]); };
  return { lock, word, titles, draws: () => draws };
}

test("the page keeps the second password only after the server has taken it", () => {
  const word = new SecondWord();
  word.type(RIGHT);
  expect(word.known).toBe("");
  word.taken(md5(RIGHT));
  expect(word.known).toBe(RIGHT);
  word.type("111111");
  word.taken(md5(RIGHT));
  expect(word.known).toBe(RIGHT);
  word.taken(md5("a new password"));
  expect(word.known).toBe("");
});
test("a wrong password is forgotten when the server says so, other notes change nothing", () => {
  const word = new SecondWord();
  word.type(RIGHT);
  word.taken(md5(RIGHT));
  word.hear("Bạn nhận được 5 bạc.");
  expect(word.known).toBe(RIGHT);
  word.hear("Mật khẩu bảo vệ không đúng! Mật khẩu gồm 6 số, nếu bạn chưa đổi thì là 123456.");
  expect(word.known).toBe("");
});
test("calls need the lock of the money they take", () => {
  expect(needOf("autoTaskCompleteByGold", [7, true], bound)).toBeUndefined();
  expect(needOf("autoTaskCompleteByGold", [7], bound)).toBe("gold");
  expect(needOf("upGuardSid", [0, 2], bound)).toBeUndefined();
  expect(needOf("upGuardSid", [0, 1], bound)).toBe("gold");
  expect(needOf("buyMYyanliao", ["9", 3], bound)).toBeUndefined();
  expect(needOf("updateQiLingProp", [3, "auto"], bound)).toBe("gold");
  expect(needOf("updateQiLingProp", [3, ""], bound)).toBeUndefined();
  expect(needOf("getOfflineExp", [1, 5], free)).toBe("money");
  expect(needOf("getOfflineExp", [1, 5], bound)).toBeUndefined();
  expect(needOf("getOfflineExp", [2, 5], free)).toBe("gold");
  expect(needOf("getOfflineExp", [2, 5], bound)).toBeUndefined();
  expect(needOf("contribMoney", [{ s: 0, g: 0 }], bound)).toBeUndefined();
  expect(needOf("contribMoney", [{ s: 1000, g: 0 }], bound)).toBe("word");
  expect(needOf("bagSort", [], free)).toBeUndefined();
});
test("a thing of a shop needs the locks of the free money it takes", () => {
  const good = (prices: Good[3], unbound: number): Good => [1, 0, 1, prices, unbound, 0, []];
  expect(coinsFor(good([[-1, 5]], 0), bound)).toEqual([]);
  expect(coinsFor(good([[-1, 5], [-2, 1]], 0), free)).toEqual(["money", "gold"]);
  expect(coinsFor(good([[-2, 1]], 1), bound)).toEqual(["gold"]);
  expect(coinsFor(good([[7, 1]], 1), free)).toEqual([]);
});
test("the lock opens with the right password and stays open until it is shut", async () => {
  const { lock, word, titles, draws } = lockWith([RIGHT, RIGHT]);
  expect(lock.isShut("gold")).toBe(true);
  await lock.before("lookFormula", [1], bound);
  expect([lock.isShut("gold"), lock.isShut("money"), word.known, titles, draws()]).toEqual([false, true, RIGHT, ["vàng mở khóa"], 1]);
  expect(lock.before("lookFormula", [1], bound)).toBeUndefined();
  expect(lock.before("transformExp", [1, false], bound)).toBeUndefined();
  lock.close("gold");
  expect(lock.isShut("gold")).toBe(true);
  await lock.pay(["gold"]);
  expect(titles).toHaveLength(2);
});
test("without the right password nothing opens", async () => {
  const { lock, word } = lockWith([undefined, "000000"]);
  await expect(lock.pay(["money"])).rejects.toBeInstanceOf(StillLocked);
  await expect(lock.pay(["money"])).rejects.toBeInstanceOf(StillLocked);
  expect([lock.isShut("money"), word.known]).toEqual([true, ""]);
});
