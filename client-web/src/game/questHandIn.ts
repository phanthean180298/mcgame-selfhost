/** What follows once a quest was taken: some are done at that moment, and the same person takes them back. */
import type { QuestRow } from "../ui/data.ts";
import { Step, type Progress } from "./quests.ts";
import { EQUIPMENT } from "./questWords.ts";
import { QuestState } from "./talk.ts";

/** "ask" shows the quest once more: the player has a gift to choose, or a pet or equipment to give away. */
export type AfterTaking = "nothing" | "ask" | "hand in";
/** Quests of the classes name no person: the head who gave one takes it back. */
const OWN_HEAD = -1;
export const endsAt = (quest: Progress | undefined, npc: number): boolean => quest !== undefined && (quest.npc === npc || quest.npc === OWN_HEAD);

export function afterTaking(quest: Progress | undefined, row: QuestRow, npc: number): AfterTaking {
  if (!quest || !endsAt(quest, npc) || quest.state !== QuestState.done) return "nothing";
  const givesDear = quest.steps.some(({ kind }) => kind === Step.pet) || row[6].some(([, , , , , table]) => table === EQUIPMENT);
  return givesDear || row[8]?.choose ? "ask" : "hand in";
}
