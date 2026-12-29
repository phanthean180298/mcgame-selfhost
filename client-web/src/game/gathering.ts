/** What the map yields: pools, herbs, materials for gloves and planted fields. Numbers and words are those of the original. */
import { dict } from "./battle.ts";
import { Places, type Owned, type Things } from "./items.ts";
import type { Value } from "../net/channel.ts";

/** Kinds of NPC, as in the table of the original. */
export const Kind = { pool: 21, plant: 22, herb: 23, material: 24 } as const;
export interface GatherData {
  /** The kind of every NPC that yields something. */
  readonly spots: Readonly<Record<string, number>>;
  /** How many seconds a pair of gloves needs, and the level it wants. */
  readonly gloves: Readonly<Record<string, readonly [seconds: number, level: number]>>;
  readonly rules: readonly [unlimited: string, others: string];
}
const QUERIES: Readonly<Record<number, string>> = { [Kind.pool]: "queryFishPool", [Kind.plant]: "queryPlant", [Kind.herb]: "queryHerb", [Kind.material]: "queryGather" };
/** The call that tells about an NPC, if it yields something. A crop stands on the map under a number of its own and names its kind beside it. */
export const queryFor = ({ spots }: GatherData, npc: string): string | undefined => QUERIES[spots[npc] ?? 0];

/** The same data with the seconds and levels the server names, which the admin page can change. */
export function withTools(data: GatherData, tools: Value | undefined): GatherData {
  const named = Object.entries(dict(tools)).filter((entry): entry is [string, Value[]] => Array.isArray(entry[1]) && entry[1].length === 2);
  return { ...data, gloves: { ...data.gloves, ...Object.fromEntries(named.map(([id, [seconds, level]]) => [id, [Number(seconds), Number(level)] as const])) } };
}

const RIPE = 3;
const [SECOND, MINUTE] = [1000, 60_000];
const timeWords = (left: number): string => (left >= MINUTE ? `${Math.floor(left / MINUTE)} phút` : `${Math.floor(left / SECOND)} giây`);
/** The lines of the tip. Nothing when the server knows nothing about it. */
export function spotWords(call: string, value: Value | undefined): readonly string[] {
  const { name, level, remain, total, ownerName, state, timeLeft } = dict(value);
  if (name === undefined || name === null) return [];
  if (call !== QUERIES[Kind.plant]) return [String(name), ...(call === QUERIES[Kind.material] ? [] : [`Cấp: ${Number(level)}`]), `Còn: ${Number(remain)}`];
  const until = Number(state) === RIPE ? "Cách thời gian héo úa: " : "Cách thời gian thu hoạch: ";
  return [`{#8BC9FE|${String(name)}} của ${String(ownerName ?? "")}`, `Cấp: ${Number(level)}`, `Sản lượng: ${Number(remain)} / ${Number(total)}`, `${until}${timeWords(Number(timeLeft))}`];
}

export const isGlove = ({ gloves }: GatherData, { equipment, template }: Pick<Owned, "equipment" | "template">): boolean => equipment && template in gloves;
/** The gloves the character wears. */
export const wornGlove = (data: GatherData, things: Things): Owned | undefined =>
  [...things.values()].find((one) => one.place >= Places.worn[0] && one.place <= Places.worn[1] && isGlove(data, one));

const REFUSALS: Readonly<Record<string, string>> = {
  e: "Nhắc nhở: Thu thập giới hạn!", ed: "Nhắc nhở: Khoảng cách quá xa!", eg: "Nhắc nhở: Không có găng tay!", em: "Nhắc nhở: MP không đủ!",
  eb: "Nhắc nhở: Túi đầy!", ea: "Nhắc nhở: Sức sống không đủ!", ee: "Nhắc nhở: Độ bền găng tay không đủ!", el: "Nhắc nhở: Cấp độ không đủ, không thể dùng găng!",
};
export type Outcome = { readonly kind: "got"; readonly left?: number } | { readonly kind: "failed" } | { readonly kind: "refused"; readonly words: string };
/** A number is what the place still holds. All other answers are short words. */
export function outcomeOf(value: Value | undefined): Outcome {
  if (typeof value === "number") return { kind: "got", left: value };
  if (value === "s") return { kind: "got" };
  if (value === "f") return { kind: "failed" };
  return { kind: "refused", words: REFUSALS[String(value)] ?? REFUSALS.e! };
}
/** Whether the medicine is due: the mana stands below the chosen share. */
export const isThirsty = (now: number, most: number, share: number): boolean => most > 0 && (now / most) * 100 < share;

/** The signs over the head of somebody who gathers. */
export type Work = "product" | "fishing" | "reaping" | "herb";
const WORKS: Readonly<Record<number, Work>> = { 13: "product", 26: "fishing", 27: "reaping", 28: "herb" };
export const workOf = (state: Value | undefined): Work | undefined => WORKS[Number(state)];
