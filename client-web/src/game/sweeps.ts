/** "Tự động hoàn thành phụ bản": dungeons that finish by themselves, one after the other. Costs and times are those of the original (GamePredef.TASK). */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export interface Level { readonly battles: number; readonly silver: number }
export interface Dungeon { /** The number of the easy level; the harder ones follow. */ readonly id: number; readonly name: string; /** The thing every run takes, and the daily quest that gives three of them. */ readonly entry: number; readonly opens: number; readonly levels: readonly Level[] }
const level = (battles: number, silver: number): Level => ({ battles, silver });
export const DUNGEONS: readonly Dungeon[] = [
  { id: 1, name: "Mê Huyễn Động", entry: 3018, opens: 5239, levels: [level(6, 200_000)] }, { id: 2, name: "Kho Báu Đại Mạc", entry: 293, opens: 1464, levels: [level(6, 200_000)] }, { id: 3, name: "Lục Tiên Cảnh", entry: 1973, opens: 3812, levels: [level(6, 200_000)] },
  { id: 4, name: "Liệt Diễm Thâm Uyên", entry: 2845, opens: 5003, levels: [level(7, 150_000), level(7, 200_000), level(8, 250_000)] }, { id: 7, name: "Lang Huyệt Động", entry: 2016, opens: 3985, levels: [level(7, 150_000), level(7, 200_000), level(8, 250_000)] },
  { id: 10, name: "Quỷ Hút Máu", entry: 3444, opens: 5453, levels: [level(7, 150_000), level(7, 200_000), level(8, 200_000)] }, { id: 13, name: "Thế Giới Số", entry: 5973, opens: 50332, levels: [level(7, 100_000), level(7, 150_000), level(8, 200_000)] }, { id: 16, name: "PB Thám Hiểm", entry: 6104, opens: 50378, levels: [level(8, 200_000)] }];
export const LEVELS = ["Dễ", "Thường", "Khó"] as const;
export const BOOK = 3630;
/** As the server counts them (autotask/dungeons.go). */
export const RUNS_A_DAY = 3;
const BATTLE_TIME = 180_000;

export type State = "free" | "runs" | "waits" | "done";
export interface Sweeps { readonly free: number; readonly states: ReadonlyMap<number, State>; /** When the running one ends, by the clock here. */ readonly ends: number; /** How often each dungeon was started today, by its easy level, and how often it may be. */ readonly runs: ReadonlyMap<number, number>; readonly most: number }
export const lengthOf = ({ battles }: Level): number => battles * BATTLE_TIME;
/** The dungeon and the level behind a number. */
export function dungeonOf(id: number): { readonly dungeon: Dungeon; readonly level: Level } | undefined {
  const dungeon = DUNGEONS.find((one) => id >= one.id && id < one.id + one.levels.length);
  return dungeon && { dungeon, level: dungeon.levels[id - dungeon.id]! };
}
/** The server has no reward for it. */
export const CLOSED = 16;
export function sweepsOf(answer: Value, now: number): Sweeps {
  const { todayNum, useNum, ct, data, runs, runsMax } = dict(answer);
  const { data: running, queue, finish } = dict(data ?? null);
  const { id, st } = dict(running ?? null);
  const numbers = (all: Value | undefined): readonly number[] => Object.keys(dict(all ?? null)).map(Number);
  const states = new Map<number, State>([...numbers(finish).map((one) => [one, "done"] as const), ...numbers(queue).map((one) => [one, "waits"] as const), ...(Number(id) > 0 ? [[Number(id), "runs"] as const] : [])]);
  const own = dungeonOf(Number(id))?.level;
  return { free: Math.max(0, Number(todayNum) - Number(useNum)) || 0, states, ends: own ? now + lengthOf(own) - (Number(ct) - Number(st)) : 0,
    runs: new Map(Object.entries(dict(runs ?? null)).map(([group, count]) => [Number(group), Number(count)])), most: Number(runsMax ?? RUNS_A_DAY) };
}
/** The level of a dungeon that is under way, else none. */
export const busyLevel = ({ id, levels }: Dungeon, { states }: Sweeps): number | undefined => { const at = levels.findIndex((_, index) => states.has(id + index)); return at < 0 ? undefined : at; };
export function clockWords(time: number): string {
  const seconds = Math.max(0, Math.ceil(time / 1000));
  const two = (value: number): string => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}
