/** "Tự động hoàn thành phụ bản": dungeons that finish by themselves, one after the other. Costs and times are those of the original (GamePredef.TASK). */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";

export interface Level { readonly battles: number; readonly silver: number }
export interface Dungeon { /** The number of the easy level; the harder ones follow. */ readonly id: number; readonly name: string; readonly levels: readonly Level[] }
const level = (battles: number, silver: number): Level => ({ battles, silver });
export const DUNGEONS: readonly Dungeon[] = [
  { id: 1, name: "Mê Huyễn Động", levels: [level(6, 200_000)] }, { id: 2, name: "Kho Báu Đại Mạc", levels: [level(6, 200_000)] }, { id: 3, name: "Lục Tiên Cảnh", levels: [level(6, 200_000)] },
  { id: 4, name: "Liệt Diễm Thâm Uyên", levels: [level(7, 150_000), level(7, 200_000), level(8, 250_000)] }, { id: 7, name: "Lang Huyệt Động", levels: [level(7, 150_000), level(7, 200_000), level(8, 250_000)] },
  { id: 10, name: "Quỷ Hút Máu", levels: [level(7, 150_000), level(7, 200_000), level(8, 200_000)] }, { id: 13, name: "Thế Giới Số", levels: [level(7, 100_000), level(7, 150_000), level(8, 200_000)] }, { id: 16, name: "PB Thám Hiểm", levels: [level(8, 200_000)] }];
export const LEVELS = ["Dễ", "Thường", "Khó"] as const;
export const BOOK = 3630;
const BATTLE_TIME = 180_000;

export type State = "free" | "runs" | "waits" | "done";
export interface Sweeps { readonly free: number; readonly states: ReadonlyMap<number, State>; /** When the running one ends, by the clock here. */ readonly ends: number }
export const lengthOf = ({ battles }: Level): number => battles * BATTLE_TIME;
const levelOf = (id: number): Level | undefined => DUNGEONS.flatMap((one) => one.levels.map((each, index) => [one.id + index, each] as const)).find(([own]) => own === id)?.[1];
export function sweepsOf(answer: Value, now: number): Sweeps {
  const { todayNum, useNum, ct, data } = dict(answer);
  const { data: running, queue, finish } = dict(data ?? null);
  const { id, st } = dict(running ?? null);
  const numbers = (all: Value | undefined): readonly number[] => Object.keys(dict(all ?? null)).map(Number);
  const states = new Map<number, State>([...numbers(finish).map((one) => [one, "done"] as const), ...numbers(queue).map((one) => [one, "waits"] as const), ...(Number(id) > 0 ? [[Number(id), "runs"] as const] : [])]);
  const own = levelOf(Number(id));
  return { free: Math.max(0, Number(todayNum) - Number(useNum)) || 0, states, ends: own ? now + lengthOf(own) - (Number(ct) - Number(st)) : 0 };
}
/** The level of a dungeon that is under way, else none. */
export const busyLevel = ({ id, levels }: Dungeon, { states }: Sweeps): number | undefined => { const at = levels.findIndex((_, index) => states.has(id + index)); return at < 0 ? undefined : at; };
export function clockWords(time: number): string {
  const seconds = Math.max(0, Math.ceil(time / 1000));
  const two = (value: number): string => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`;
}
