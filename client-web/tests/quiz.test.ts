import { expect, test } from "vitest";
import type { Value } from "../src/net/channel.ts";
import { dict } from "../src/game/battle.ts";
import { FRESH, joinedWith, phaseOf, Quiz } from "../src/game/quiz.ts";

const JOIN = { f: true, apply: false, qnum: 20, sec: 60, rtime: 10_000, wtime: 15_000 };
function played(answers: Readonly<Record<string, Value>>) {
  const news = new Map<string, (...parts: readonly Value[]) => void>();
  const calls: unknown[][] = [];
  const time = { now: 0 };
  const ask = (call: string, ...args: readonly Value[]) => { calls.push([call, ...args]); return Promise.resolve(answers[call] ?? null); };
  const quiz = new Quiz({ ask: async (call, ...args) => dict(await ask(call, ...args)), askNumber: async (call, ...args) => Number(await ask(call, ...args)), listen: (call, listener) => { news.set(call, listener); } }, () => time.now);
  return { quiz, calls, time, hear: (call: string, value: Value) => news.get(call)!(value) };
}

test("the round waits, reads, writes and rests", () => {
  const waiting = joinedWith(JOIN, 0);
  expect(phaseOf(waiting, 500)).toEqual({ phase: "waiting", left: 60 });
  const asked = { ...waiting, asked: { number: 1, id: 7, at: 60_000, gone: [] } };
  expect([60_000, 70_000, 84_999, 85_000].map((now) => phaseOf(asked, now))).toEqual([{ phase: "reading", left: 10 }, { phase: "writing", left: 15 }, { phase: "writing", left: 1 }, { phase: "resting", left: 0 }]);
});
test("an answer goes out only while there is time for it, and once", async () => {
  const { quiz, calls, time, hear } = played({ subQuestionApply: JOIN, subAnswer: 1 });
  expect(await quiz.join()).toBe(true);
  hear("onShowQuestion", { qnum: 0, qid: 7 });
  await quiz.answer("A");
  time.now = 11_000;
  await quiz.answer("B");
  await quiz.answer("C");
  expect(calls).toEqual([["subQuestionApply"], ["subAnswer", "B"]]);
  expect(quiz.state.asked).toMatchObject({ number: 1, picked: "B", result: true });
  expect(quiz.state.notes.at(-1)).toBe("Đã trả lời rồi");
  hear("onQuestionRank", { rank: [{ cid: "5", cName: "An", cl: 1, pnt: 3 }], self: { order: "1", pnt: 1 } });
  expect([quiz.state.points, quiz.state.place, quiz.state.rivals, quiz.state.notes.at(-1)]).toEqual([1, 2, [{ id: 5, name: "An", points: 3 }], "Chúc mừng bạn trả lời đúng"]);
  hear("onShowQuestion", { qnum: 1, qid: 8 });
  expect(quiz.state.asked).toEqual({ number: 2, id: 8, at: 11_000, gone: [] });
});
test("helpers count what the server says", async () => {
  const { quiz, time, hear } = played({ useFDJ: { f: true, d: "C", num: 1 }, useXYX: { f: true, num: 2 }, useXLY: { f: true, a: "D", aR: -1, num: 3 } });
  hear("onShowQuestion", { qnum: 0, qid: 7 });
  time.now = 12_000;
  await quiz.lens();
  await quiz.star();
  await quiz.copy(5);
  expect(quiz.state.used).toEqual({ copy: 3, lens: 1, star: 2 });
  expect(quiz.state.asked).toMatchObject({ gone: ["C"], picked: "D", result: false });
});
test("a closed sign-up, a refused helper and the end", async () => {
  const { quiz, hear } = played({ subQuestionApply: { f: false }, useFDJ: { f: false } });
  expect(await quiz.join()).toBe(false);
  expect(quiz.state).toBe(FRESH);
  hear("onQuestionFinish", null);
  expect(quiz.state).toBe(FRESH);
  hear("onShowQuestion", { qnum: 0, qid: 7 });
  await quiz.lens();
  expect(quiz.state.used.lens).toBe(0);
  hear("onQuestionFinish", null);
  expect([quiz.state.joined, quiz.state.isOver]).toEqual([false, true]);
});
