/** Lines of the chat box, and which channel shows them. */
import { codesIn } from "./chatLinks.ts";
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { plain } from "./talk.ts";
import { number as amount } from "./numbers.ts";

export type Room = "local" | "world" | "guild" | "team" | "whisper" | "system" | "personal" | "event";
export interface Line { readonly room: Room; readonly who: string; readonly words: string; /** The other person of a whisper. */ readonly person?: string; /** What was got, named after the words in the colour of its quality. */ readonly thing?: { readonly name: string; readonly color: number; readonly count: number } }
/** The numbers of the channels one can write in. */
export const ROOMS = { local: 0, world: 1, guild: 2, team: 3 } as const;
export type OpenRoom = keyof typeof ROOMS;
/** The notes of the server and the channel each is written in, as in CallBack.as of the original. Those without a channel only show for a moment. */
export const NOTES: Readonly<Record<string, Room | undefined>> = { onSystemSay: "system", onBlueMsg: "personal", onRedMsg: "event", onSystemMidMsgOrNote: "event", onYellowMsg: "system", onMidNote: undefined, a: undefined };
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
  return { room, who: String(name ?? ""), words: plain(codesIn(String(msg ?? ""))) };
}
export function whisperOf(value: Value, me: string): Line {
  const { text, sourceId, sourceName, targetId, targetName } = dict(value);
  const isMine = String(sourceId) === me;
  return { room: "whisper", who: isMine ? `Bạn nói với ${String(targetName ?? "")}` : `${String(sourceName ?? "")} nói với bạn`, person: String((isMine ? targetId : sourceId) ?? ""), words: plain(codesIn(String(text ?? ""))) };
}
/** Things that come into the bag stand among the personal notes. */
export function gotOf(value: Value | undefined): Line | undefined {
  const { n, q, c } = dict(value);
  return n ? { room: "personal", who: "", words: "Nhận: ", thing: { name: plain(n), color: Number(c ?? 0), count: Math.max(1, Number(q) || 1) } } : undefined;
}
const COINS: Readonly<Record<string, string>> = { money: "Bạc", gold: "Vàng", moneyBind: "Ngân phiếu", goldBind: "Kim phiếu" };
const personal = (words: string): Line => ({ room: "personal", who: "", words });
/** Money and experience that come or go are only told in the chat, with the words of the original. */
export const coinsOf = (key: string, change: number): Line | undefined => (COINS[key] && change ? personal(`${change > 0 ? "Nhận" : "Mất"}: ${amount.format(Math.abs(change))} ${COINS[key]}`) : undefined);
export const expOf = (change: number): Line | undefined => (change ? personal(`${change > 0 ? "Nhận" : "Mất"} ${amount.format(Math.abs(change))} điểm kinh nghiệm`) : undefined);
/** All words of a line, for places that show no colours. */
export const wordsIn = ({ words, thing }: Line): string => (thing ? `${words}${thing.name}${thing.count > 1 ? ` x${thing.count}` : ""}` : words);
export const keep = (all: readonly Line[], line: Line): readonly Line[] => (line.words ? [...all, line].slice(-KEPT) : all);
/** "/w name words" goes to one person. The server finds where the name ends. */
export const whisperIn = (words: string): string | undefined => /^\/w\s+(\S.*\s\S.*)$/s.exec(words)?.[1];
