import { beforeEach, expect, test, vi } from "vitest";

const asked: { words: string; done: () => void }[] = [];
vi.mock("../src/ui/ask.ts", () => ({
  askBox: (_ui: unknown, _title: string, words: string, _yes: string, done: () => void) => { asked.push({ words, done }); },
  attempt: async (_session: unknown, tell: (words: string) => void, work: Promise<unknown>, failed: string) => { try { await work; } catch { tell(failed); } },
}));
vi.mock("../src/ui/data.ts", () => ({ roads: async () => ({ ways: { 1: [[10, 2, 0, 0, 0]] }, names: { 2: "Đông Xuất Vân", 7: "Quân Cổ Đạo" }, hunts: {} }) }));
const { farTravel } = await import("../src/ui/farTravel.ts");

const settle = (): Promise<void> => new Promise((done) => { setTimeout(done, 0); });
function world(things: readonly object[], answer: object = { success: true }) {
  const calls: unknown[] = [];
  const scene = {
    mapId: 1, leads: false, follows: false, fighting: false,
    session: { things: new Map(things.map((thing, index) => [index, thing])), pay: { gold: "gold" }, ask: async (...args: unknown[]) => { calls.push(args); return answer; } },
    travel: async (goal: unknown) => { calls.push(["walk", goal]); }, stay: () => { calls.push("stay"); }, aim: (goal: unknown) => { calls.push(["aim", goal]); },
  };
  return { calls, go: farTravel(scene as never, {} as never, (words) => { calls.push(words); }) };
}
const scroll = (template: number, until?: number) => ({ id: template, template, equipment: false, place: 2101, count: 1, ...(until === undefined ? {} : { until }) });
beforeEach(() => { asked.length = 0; });

test("where a road leads the player walks", async () => {
  const { calls, go } = world([scroll(1363, Date.now() + 1e6)]);
  await go({ map: 2 });
  expect(calls).toEqual([["walk", { map: 2 }]]);
});
test("a scroll for a week or a month carries at once and the way goes on there", async () => {
  const { calls, go } = world([scroll(1363, Date.now() + 1e6)]);
  await go({ map: 7 });
  expect(asked).toEqual([]);
  expect(calls).toEqual(["stay", ["aim", { map: 7 }], ["useTransport", 7]]);
});
test("without one the player is asked first", async () => {
  const { calls, go } = world([]);
  await go({ map: 7 });
  expect(calls).toEqual([]);
  expect(asked[0]!.words).toContain("Quân Cổ Đạo");
  asked[0]!.done();
  await settle();
  expect(calls).toContainEqual(["useTransport", 7]);
});
test("a refused journey forgets the goal", async () => {
  const { calls, go } = world([scroll(1515, Date.now() + 1e6)], {});
  await go({ map: 7 });
  expect(calls.at(-1)).toBe("stay");
});
