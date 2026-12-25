/** What an NPC offers, cleaned up from the server's messages. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

export const QuestState = { open: 102, taken: 103, done: 104 } as const;
export interface QuestLine { readonly id: number; readonly name: string; readonly state: number }
export interface Talk { readonly npc: number; readonly name: string; readonly type: number; readonly quests: readonly QuestLine[] }
export interface Choice { readonly label: string; readonly func: string }
export interface Menu { readonly npc: number; readonly name: string; readonly words: string; readonly choices: readonly Choice[] }

/** The server's texts carry old markup. Only the words are kept. */
export const plain = (value: Value | undefined): string => String(value ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();

/** Quests to hand in come first, then new ones, then those still open. */
const ORDER: readonly number[] = [QuestState.done, QuestState.open, QuestState.taken];
export function talkOf(value: Value): Talk {
  const { npcId, npcName, npcType, npcQuest } = dict(value);
  const quests = Object.values(dict(dict(npcQuest).list)).map(dict)
    .map(({ id, name, state }) => ({ id: Number(id), name: plain(name), state: Number(state) }))
    .filter(({ state }) => ORDER.includes(state))
    .sort((one, two) => ORDER.indexOf(one.state) - ORDER.indexOf(two.state) || one.id - two.id);
  return { npc: Number(npcId), name: plain(npcName), type: Number(npcType ?? 0), quests };
}
export function menuOf([npc, name, words, choices]: readonly Value[]): Menu {
  return { npc: Number(npc), name: plain(name), words: plain(words), choices: listOf(choices).map(dict).map(({ label, func }) => ({ label: plain(label), func: String(func ?? "") })) };
}
