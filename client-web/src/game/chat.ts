/** Lines of the chat box, and which channel shows them. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { plain } from "./talk.ts";

export type Room = "local" | "world" | "guild" | "team" | "whisper" | "system" | "personal" | "event";
export interface Line { readonly room: Room; readonly who: string; readonly words: string }
/** The numbers of the channels one can write in. */
export const ROOMS = { local: 0, world: 1, guild: 2, team: 3 } as const;
export type OpenRoom = keyof typeof ROOMS;
const KEPT = 200;
/** The faces of the original in the order of its picture. They are typed as words, so players of both clients see them. */
export const FACES: readonly string[] = [
  "/smile", "/laugh", "/sigh", "/shy", "/mess", "/excite", "/depress", "/cry", "/anger", "/distress", "/devil", "/daze",
  "/face", "/tear", "/shock", "/icy", "/shit", "/pig", "/no", "/yes", "/heart", "/bnhh", "/xfmm",
];
export const faceIn = (words: string): string | undefined => words.match(/\/[a-z]+/g)?.find((code) => FACES.includes(code));

export function saidOf(value: Value): Line {
  const { name, channelId, msg } = dict(value);
  const room = (Object.entries(ROOMS).find(([, number]) => number === Number(channelId))?.[0] ?? "world") as Room;
  return { room, who: String(name ?? ""), words: plain(msg) };
}
export function whisperOf(value: Value, me: string): Line {
  const { text, sourceId, sourceName, targetName } = dict(value);
  return { room: "whisper", who: String(sourceId) === me ? `Bạn nói với ${String(targetName ?? "")}` : `${String(sourceName ?? "")} nói với bạn`, words: plain(text) };
}
export const keep = (all: readonly Line[], line: Line): readonly Line[] => (line.words ? [...all, line].slice(-KEPT) : all);
/** "/w name words" goes to one person. The server finds where the name ends. */
export const whisperIn = (words: string): string | undefined => /^\/w\s+(\S.*\s\S.*)$/s.exec(words)?.[1];
