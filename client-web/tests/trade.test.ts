import { expect, test } from "vitest";
import type { Owned } from "../src/game/items.ts";
import type { Session } from "../src/game/session.ts";
import { offerOf, Trade } from "../src/game/trade.ts";
import type { Value } from "../src/net/channel.ts";

const thing = (id: number, bound = false): Owned => ({ id, bound }) as Owned;
function table(answers: Record<string, Value>): { trade: Trade; hear: (call: string, ...parts: Value[]) => void; asked: [string, ...Value[]][]; sent: string[]; told: string[]; log: string[] } {
  const heard = new Map<string, (...parts: Value[]) => void>();
  const [asked, sent, told, log]: [[string, ...Value[]][], string[], string[], string[]] = [[], [], [], []];
  const session = {
    settings: {}, listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), sendOnly: (call: string) => sent.push(call),
    ask: (call: string, ...parts: Value[]) => { asked.push([call, ...parts]); return Promise.resolve(answers[call] ?? null); },
    askPlain: (call: string, ...parts: Value[]) => { asked.push([call, ...parts]); return Promise.resolve(answers[call] ?? null); },
  } as unknown as Session;
  return { trade: new Trade(session, { tell: (words) => told.push(words), opened: () => log.push("opened"), closed: () => log.push("closed") }), hear: (call, ...parts) => heard.get(call)!(...parts), asked, sent, told, log };
}
test("offers free things once each and never a locked one", () => {
  const { trade, hear, told } = table({});
  hear("onRequestTrade", 5, "An");
  for (const one of [thing(1), thing(1), thing(2, true), thing(3)]) trade.addThing(one);
  expect(trade.mine.things.map((one) => one?.id)).toEqual([1, 3, undefined, undefined, undefined]);
  expect(told).toHaveLength(1);
});
test("locks what lies there, and nothing can be changed afterwards", async () => {
  const { trade, asked } = table({ newTrade: { flag: true }, tradeLock: { flag: true } });
  await trade.ask("5", "An");
  trade.addThing(thing(7));
  trade.pay({ money: 30 });
  await trade.lock();
  trade.removeThing(0);
  trade.pay({ money: 0 });
  expect(asked[1]).toEqual(["tradeLock", { money: 30, gold: 0, petIds: [-1, -1, -1, -1, -1], petId: -1, items: { "1": 7 } }]);
  expect([trade.stage, trade.mine.things[0]?.id, trade.mine.money]).toEqual(["locked", 7, 30]);
});
test("tells why a trade was refused and stays shut", async () => {
  const { trade, told, log } = table({ newTrade: { flag: false, info: "Đối phương không online." } });
  await trade.ask("5", "An");
  expect([told, log, trade.other]).toEqual([["Đối phương không online."], [], undefined]);
});
test("shows the words of the server when the confirmation is refused, and stays open", async () => {
  const { trade, hear, told } = table({ tradeConfirm: { success: false, flag: false, info: "Mã bảo vệ không đúng." } });
  hear("onRequestTrade", 5, "An");
  await trade.confirm("1234");
  expect([told, trade.stage, trade.other?.id]).toEqual([["Mã bảo vệ không đúng."], "open", 5]);
});
test("closes once when it ends, and tells the server when one leaves", () => {
  const { trade, hear, sent, log } = table({});
  hear("onRequestTrade", 5, "An");
  trade.stop();
  hear("onStopTrade");
  hear("onRequestTrade", 5, "An");
  hear("onTradeSuccess");
  expect([sent, log]).toEqual([["stopTrade"], ["opened", "closed", "opened", "closed"]]);
});
test("reads the offer of the other side", () => {
  const offer = offerOf({ money: 5, gold: 1, itemList: { "2": { id: 9, type: 29, itemId: 724, stackNum: 3 } }, petIds: [-1, 40, -1, -1, -1], pets: { "40": { id: 40, level: 3 } } });
  expect([offer.money, offer.things[0], offer.things[1]?.count, offer.pets[0], offer.pets[1]?.level]).toEqual([5, undefined, 3, undefined, 3]);
});
