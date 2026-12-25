/** Some quests let one choose one gift. Without a choice of the player the first one that can be worn or used is taken. */
import type { ItemRow, QuestRow, Thing } from "../ui/data.ts";

export const NO_CHOICE = -1;
export interface Taker { readonly job: number; readonly level: number }
/** The original shows only so many gifts. */
export const SHOWN = 6;

/** Gives the number the server knows the gift by. */
export async function giftFor(row: QuestRow | undefined, { job, level }: Taker, rowOf: (gift: Thing) => Promise<ItemRow | undefined>): Promise<number> {
  const gifts = row?.[8]?.choose ? row[7].slice(0, SHOWN) : [];
  if (gifts.length === 0) return NO_CHOICE;
  const rows = await Promise.all(gifts.map(rowOf));
  const forJob = (index: number): boolean => { const jobs = rows[index]?.[5] ?? []; return jobs.length === 0 || jobs.includes(job); };
  const best = [gifts.findIndex((_, index) => forJob(index) && (rows[index]?.[3] ?? 0) <= level), gifts.findIndex((_, index) => forJob(index)), 0].find((index) => index >= 0)!;
  return gifts[best]![6] ?? NO_CHOICE;
}
