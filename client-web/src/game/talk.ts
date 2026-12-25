/** What an NPC offers, cleaned up from the server's messages. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";

/** "later" is a quest one may read about, but not take yet. */
export const QuestState = { later: 101, open: 102, taken: 103, done: 104 } as const;
export interface QuestLine { readonly id: number; readonly name: string; readonly state: number }
export interface Talk { readonly npc: number; readonly name: string; readonly type: number; readonly quests: readonly QuestLine[]; readonly loops: readonly number[] }
export interface Choice { readonly label: string; readonly func: string }
export interface Menu { readonly npc: number; readonly name: string; readonly words: string; readonly choices: readonly Choice[] }

/** The server's texts carry old markup. Only the words are kept. */
export const plain = (value: Value | undefined): string => String(value ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim();

/** In the order of the original: quests to hand in, those still open, new ones, later ones. Rounds stand above all of them. */
const STATES: ReadonlySet<number> = new Set(Object.values(QuestState));
export function talkOf(value: Value): Talk {
  const { npcId, npcName, npcType, npcQuest, loopInfo } = dict(value);
  const quests = Object.values(dict(dict(npcQuest).list)).map(dict)
    .map(({ id, name, state }) => ({ id: Number(id), name: plain(name), state: Number(state) }))
    .filter(({ state }) => STATES.has(state))
    .sort((one, two) => two.state - one.state || one.id - two.id);
  const { flag, d } = dict(loopInfo);
  const loops = flag ? Object.entries(dict(d)).filter(([, one]) => dict(one).canTake).map(([id]) => Number(id)).sort((one, two) => one - two) : [];
  return { npc: Number(npcId), name: plain(npcName), type: Number(npcType ?? 0), quests, loops };
}
export function menuOf([npc, name, words, choices]: readonly Value[]): Menu {
  return { npc: Number(npc), name: plain(name), words: plain(words), choices: listOf(choices).map(dict).map(({ label, func }) => ({ label: plain(label), func: String(func ?? "") })) };
}
