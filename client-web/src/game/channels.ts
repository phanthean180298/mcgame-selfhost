/** The channels of the game: which there are, how full they are and which one can be entered. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

const CLOSED = 20;
const MOST = 100;
const Load = { good: 20, plain: 50, busy: 100 } as const;
export type Fullness = "good" | "plain" | "busy" | "full" | "closed" | "auction" | "guild";
/** How many people are there, whatever the channel is for. The original paints the button after it. */
export type Crowd = Exclude<Fullness, "auction" | "guild">;
export interface Channel { readonly id: number; readonly name: string; readonly fullness: Fullness; readonly crowd: Crowd }
const WORDS: Readonly<Record<Crowd, string>> = { good: " (Tốt)", plain: " (Thường)", busy: " (Đông)", full: " (Đầy)", closed: " (Tắt)" };

export function channelOf(value: Value): Channel {
  const { id, name, clients, max, status, auction, guild } = dict(value);
  const part = (Number(clients ?? 0) / Math.max(1, Number(max ?? 0))) * MOST;
  const people = part >= Load.busy ? "full" : part > Load.plain ? "busy" : part > Load.good ? "plain" : "good";
  const crowd = Number(status) === CLOSED ? "closed" : people;
  const fullness = crowd === "closed" ? crowd : Number(auction) > 0 ? "auction" : Number(guild) > 0 ? "guild" : crowd;
  const own = fullness === "auction" ? "Kênh đấu giá" : fullness === "guild" ? "Kênh bang hội" : String(name ?? `Kênh ${Number(id) + 1}`).replace(/^Channel\b/, "Kênh");
  return { id: Number(id), name: `${own}${WORDS[crowd]}`, fullness, crowd };
}
export const channels = async (session: Session): Promise<readonly Channel[]> => (await session.askList("getLineInfo")).map(channelOf);
/** Whether the way to another channel leads to the town first. */
export const leavesPlace = async (session: Session, map: number): Promise<boolean> => Boolean(await session.askValue("inInstanceMap", map));
