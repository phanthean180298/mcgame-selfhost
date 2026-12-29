import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Progress } from "../src/game/quests.ts";
import { Signs } from "../src/game/signs.ts";

const quest = (id: number, npc: number, state = 103): readonly [number, Progress] => [id, { id, npc, state, name: "", npcName: "", steps: [], spot: undefined }];
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("a crowded map is asked without going too fast, and nobody is left out", () => {
  const asked: number[] = [];
  const signs = new Signs((npc) => asked.push(npc));
  const all = Array.from({ length: 20 }, (_, index) => index + 1);
  signs.enter(all);
  expect(asked).toHaveLength(8);
  vi.advanceTimersByTime(1000);
  expect(asked.length).toBeLessThanOrEqual(13);
  vi.advanceTimersByTime(5000);
  expect(asked).toEqual(all);
  expect(vi.getTimerCount()).toBe(0);
});
test("after a quest is handed in its person is asked first, then the others", () => {
  const asked: number[] = [];
  const signs = new Signs((npc) => asked.push(npc));
  signs.enter([1, 2, 288]);
  vi.advanceTimersByTime(5000);
  asked.length = 0;
  signs.changed(new Map([quest(1224, 288, 104)]), new Map());
  expect(asked).toEqual([288, 1, 2]);
});
test("a quest that is done only asks its own person, if that one is here", () => {
  const asked: number[] = [];
  const signs = new Signs((npc) => asked.push(npc));
  signs.enter([1, 288]);
  vi.advanceTimersByTime(5000);
  asked.length = 0;
  signs.changed(new Map([quest(1, 288), quest(2, 99)]), new Map([quest(1, 288, 104), quest(2, 99, 104)]));
  expect(asked).toEqual([288]);
  signs.changed(new Map([quest(1, 288)]), new Map([quest(1, 288)]));
  expect(asked).toEqual([288]);
});
