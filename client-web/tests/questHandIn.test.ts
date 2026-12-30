import { expect, test } from "vitest";
import { afterTaking } from "../src/game/questHandIn.ts";
import { EQUIPMENT } from "../src/game/questWords.ts";
import { Step, type Progress } from "../src/game/quests.ts";
import { QuestState } from "../src/game/talk.ts";
import type { QuestRow, Thing } from "../src/ui/data.ts";

const NPC = 1166;
const quest = (change: Partial<Progress> = {}): Progress => ({ id: 5001, name: "Tên", state: QuestState.done, npc: NPC, npcName: "Reck", steps: [], spot: undefined, ...change });
const row = (needs: readonly Thing[] = [], choose = false): QuestRow => ["Tên", "", "", "", 0, 0, needs, [], { type: 2, kind: "", color: 0, pays: 1, ...(choose ? { choose: true as const } : {}) }];

test("a quest that is done once taken is handed in at once", () => {
  expect(afterTaking(quest(), row(), NPC)).toBe("hand in");
  expect(afterTaking(quest({ npc: -1 }), row(), NPC)).toBe("hand in");
  expect(afterTaking(quest({ steps: [{ kind: Step.collect, target: 3, done: 5, need: 5 }] }), row([["Đá", 5, "", 1, 3, 29]]), NPC)).toBe("hand in");
});
test("unfinished quests and those for somebody else stay", () => {
  expect(afterTaking(undefined, row(), NPC)).toBe("nothing");
  expect(afterTaking(quest({ state: QuestState.taken }), row(), NPC)).toBe("nothing");
  expect(afterTaking(quest({ npc: 9 }), row(), NPC)).toBe("nothing");
});
test("the player decides about a gift, a pet and equipment", () => {
  expect(afterTaking(quest(), row([], true), NPC)).toBe("ask");
  expect(afterTaking(quest({ steps: [{ kind: Step.pet, target: 3, done: 1, need: 1 }] }), row(), NPC)).toBe("ask");
  expect(afterTaking(quest(), row([["Kiếm", 1, "", 1, 3, EQUIPMENT]]), NPC)).toBe("ask");
});
