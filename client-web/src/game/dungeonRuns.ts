/** What the automatic player does next for the dungeons that finish by themselves: collect the reward, start again, or fetch the thing that opens one. It only plans, as auto.ts does. */
import { mayTake, type AutoData, type Job, type Situation } from "./auto.ts";
import { numberOf } from "./hero.ts";
import { BOOK, dungeonOf, type Dungeon, type Level, type Sweeps } from "./sweeps.ts";
import { QuestState } from "./talk.ts";

export interface DungeonPlan { /** Numbers of the chosen levels, in the order of the window. */ readonly chosen: readonly number[]; readonly sweeps: Sweeps | undefined }
/** Stands for one dungeon among the things that are closed for this run. */
export const closedKey = (id: number): number => -100 - id;

/** Why a dungeon cannot be started now. The thing that opens it is a matter of its own. */
function lackOf(own: Dungeon, level: Level, sweeps: Sweeps, now: Situation): string | undefined {
  if ((sweeps.runs.get(own.id) ?? 0) >= sweeps.most) return `đã đủ ${sweeps.most} lần hôm nay`;
  if (sweeps.free < 1 && now.carries(BOOK) < 1) return "hết lượt miễn phí và không có Sách Tự Động Hoàn Thành Phụ Bản";
  return numberOf(now.self, "money") < level.silver ? `không đủ ${level.silver.toLocaleString("vi-VN")} bạc` : undefined;
}
function jobFor(id: number, sweeps: Sweeps, now: Situation, data: AutoData): Job | undefined {
  const found = dungeonOf(id);
  if (!found || now.closed.has(closedKey(id))) return undefined;
  const { dungeon, level } = found;
  if (sweeps.states.get(id) === "done") return { act: "claim", quest: closedKey(id), sweep: id, map: now.map };
  if (dungeon.levels.some((_, index) => sweeps.states.has(dungeon.id + index)) || lackOf(dungeon, level, sweeps, now)) return undefined;
  if (now.carries(dungeon.entry) > 0) return { act: "sweep", quest: closedKey(id), sweep: id, map: now.map };
  const rule = data.quests[dungeon.opens];
  if (!rule || now.skipped.has(dungeon.opens)) return undefined;
  const taken = now.quests.find((quest) => quest.id === dungeon.opens);
  const npc = taken ? rule[9] : rule[8];
  const map = data.people[npc]?.[0];
  if (map === undefined || !now.reach.has(map)) return undefined;
  if (taken) return taken.state === QuestState.done ? { act: "finish", quest: dungeon.opens, npc, map } : undefined;
  return !now.done.has(dungeon.opens) && mayTake(rule, now.self, now.done, now.countOf) ? { act: "take", quest: dungeon.opens, npc, map } : undefined;
}
export function dungeonJob(now: Situation, data: AutoData): Job | undefined {
  const { chosen, sweeps } = now.dungeons;
  if (!sweeps) return undefined;
  const jobs = chosen.flatMap((id) => jobFor(id, sweeps, now, data) ?? []);
  return jobs.find(({ act }) => act === "claim") ?? jobs[0];
}
/** Whether a chosen dungeon is still under way, so that the run has something to wait for. */
export const isUnderWay = ({ chosen, sweeps }: DungeonPlan, closed: ReadonlySet<number>): boolean =>
  chosen.some((id) => !closed.has(closedKey(id)) && ["runs", "waits"].includes(sweeps?.states.get(id) ?? "free"));
/** Said at the end, so that the player knows why a chosen dungeon was left out. */
export function dungeonNotes(now: Situation): readonly string[] {
  const { chosen, sweeps } = now.dungeons;
  if (!sweeps) return [];
  return chosen.flatMap((id) => {
    const found = dungeonOf(id);
    if (!found || sweeps.states.has(id)) return [];
    return [`${found.dungeon.name}: ${lackOf(found.dungeon, found.level, sweeps, now) ?? "chưa có vật phẩm vào phụ bản (chưa đủ cấp, hoặc hôm nay đã nhận rồi)"}.`];
  });
}
