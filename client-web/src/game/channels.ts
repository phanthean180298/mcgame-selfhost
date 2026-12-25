/** The channels of the game: which there are, how full they are and which one can be entered. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

const CLOSED = 20;
const MOST = 100;
const Load = { good: 20, plain: 50, busy: 100 } as const;
export type Fullness = "good" | "plain" | "busy" | "full" | "closed" | "auction" | "guild";
export interface Channel { readonly id: number; readonly name: string; readonly fullness: Fullness }
/** Auction and guild channels say what they are instead of how full they are. */
const WORDS: Readonly<Record<Fullness, string>> = { good: " (Tốt)", plain: " (Thường)", busy: " (Đông)", full: " (Đầy)", closed: " (Tắt)", auction: "", guild: "" };

export function channelOf(value: Value): Channel {
  const { id, name, clients, max, status, auction, guild } = dict(value);
  const part = (Number(clients ?? 0) / Math.max(1, Number(max ?? 0))) * MOST;
  const crowd = part >= Load.busy ? "full" : part > Load.plain ? "busy" : part > Load.good ? "plain" : "good";
  const fullness = Number(status) === CLOSED ? "closed" : Number(auction) > 0 ? "auction" : Number(guild) > 0 ? "guild" : crowd;
  const own = fullness === "auction" ? "Kênh đấu giá" : fullness === "guild" ? "Kênh bang hội" : String(name ?? `Kênh ${Number(id) + 1}`).replace(/^Channel\b/, "Kênh");
  return { id: Number(id), name: `${own}${WORDS[fullness]}`, fullness };
}
export const channels = async (session: Session): Promise<readonly Channel[]> => (await session.askList("getLineInfo")).map(channelOf);
/** Whether the way to another channel leads to the town first. */
export const leavesPlace = async (session: Session, map: number): Promise<boolean> => Boolean(await session.askValue("inInstanceMap", map));
