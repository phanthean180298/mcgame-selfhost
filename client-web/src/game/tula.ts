/** "Chiến Trường Tula": two sides with soldiers, towers and a castle on three lanes. */
import { dict, listOf, type Dict } from "./battle.ts";
import type { Value } from "../net/channel.ts";
import type { Kinds, Piece, Spot } from "./field.ts";

export const Side = { alliance: 1, demons: 2 } as const;
export type Role = "soldier" | "tower" | "center" | "ground";
type Places = Readonly<Record<string, readonly Spot[]>>;
export interface TulaData {
  readonly kinds: Kinds;
  /** Places by side, one lane after the other. */
  readonly soldiers: Places; readonly towers: Places; readonly centers: Places; readonly grounds: Places;
  /** Looks of soldiers that fight. */
  readonly fighting: Readonly<Record<string, string>>;
  readonly rules: string;
  readonly pictures: readonly [battle: string, rank: string, gifts: string];
}
export interface Unit extends Piece { readonly role: Role; readonly side: number; readonly lane: number; readonly hp: number; readonly most: number; readonly isDead: boolean; readonly isBusy: boolean; /** Dots in a second. */ readonly pace: number; /** Where the server last saw a soldier. */ readonly seen: Spot | undefined }
export const CASTLE_HP = 100_000_000;
/** How many of a kind one lane has. */
const PER_LANE: Readonly<Record<Role, number>> = { soldier: 5, tower: 2, center: 1, ground: 1 };
const DOTS = 10;
const FACES: Readonly<Record<number, number>> = { 1: 2, 2: 6 };
export const faceOf = (side: number): number => FACES[side] ?? 0;
export const barColor = (side: number): string => (side === Side.demons ? "#00ffff" : "#ff0000");

const placesOf = (data: TulaData, role: Role): Places => ({ soldier: data.soldiers, tower: data.towers, center: data.centers, ground: data.grounds })[role];
export function unitOf(value: Value, role: Role, data: TulaData): Unit | undefined {
  const about = dict(value);
  const [side, lane] = [Number(about.group), Number(about.lineId)];
  const base = placesOf(data, role)[side]?.[(lane - 1) * PER_LANE[role] + Number(about.pIndex)];
  const kind = data.kinds[String(about.npcId)];
  if (!base || !kind) return undefined;
  return {
    id: Number(about.index), kind: Number(about.npcId), name: kind.name, at: [base[0] * DOTS, base[1] * DOTS], sign: 0, role, side, lane, hp: Number(about.hp) || 0, most: Number(about.maxhp) || 0,
    isDead: Boolean(about.isDead), isBusy: Boolean(about.inBattle) || Boolean(about.inAttack), pace: Math.abs(Number(about.speed) || 0) * DOTS,
    seen: about.nx === undefined || about.nx === null ? undefined : [Number(about.nx) * DOTS, Number(about.ny) * DOTS],
  };
}
/** The castle a soldier marches to. */
export function goalOf({ side, lane }: Unit, data: TulaData): Spot {
  const [x, y] = data.centers[side === Side.alliance ? Side.demons : Side.alliance]![lane - 1]!;
  return [x * DOTS, y * DOTS];
}
/** Where a soldier is after all the time it has walked. */
export function marchedOf(value: Value, unit: Unit, now: number, data: TulaData): Spot {
  const about = dict(value);
  const time = (Number(about.moveTime) || 0) + (unit.isBusy ? 0 : Math.max(0, now - (Number(about.startMoveTime) || now)));
  const way = (time / 1000) * unit.pace;
  const [end] = goalOf(unit, data);
  return [unit.side === Side.alliance ? Math.min(unit.at[0] + way, end) : Math.max(unit.at[0] - way, end), unit.at[1]];
}
/** Soldiers lie in one list, buildings in a list for each lane. */
export function unitsIn(state: Dict, role: Role, data: TulaData): readonly (readonly [Unit, Value])[] {
  const name = { soldier: "npcs", tower: "towers", center: "centers", ground: "recover" }[role];
  const all = ["A", "B"].flatMap((side) => listOf(state[`${name}${side}`]));
  return (role === "soldier" ? all : all.flatMap((lane) => listOf(lane))).flatMap((value) => { const unit = unitOf(value, role, data); return unit ? [[unit, value] as const] : []; });
}

export interface Fighter { readonly rank: number; readonly name: string; readonly side: string; readonly score: number; readonly wins: number }
export interface Host { readonly score: number; readonly hp: number; /** Life of the towers of the three lanes in hundredths, the outer one first. */ readonly towers: readonly (readonly [number, number])[]; readonly level: number }
export interface Standing { readonly mine: number; readonly hosts: readonly [Host, Host]; /** The ranks of each line that has a battle. */ readonly ranks: Readonly<Record<number, readonly Fighter[]>> | undefined }
/** The lines of the battle as the server counts them, and the names people know. */
export const TULA_LINES = [[3, "4"], [4, "5"]] as const;
export function standingOf(news: Value): Standing {
  const about = dict(news);
  const [battle, towers, levels] = [dict(about.battle), dict(about.tower), dict(about.npc)];
  const share = (key: string): number => { const { now, max } = dict(towers[key]); return Number(max) > 0 ? Math.floor((Number(now) * 100) / Number(max)) : 0; };
  const host = (side: string): Host => ({ score: Number(battle[`score${side}`]) || 0, hp: Math.max(0, Math.floor(Number(battle[`HP${side}`]) || 0)), towers: [1, 2, 3].map((lane) => [share(`${side}${lane}0`), share(`${side}${lane}1`)] as const), level: Number(levels[`lvl${side}`]) || 0 });
  const ranks = about.rank ? Object.fromEntries(TULA_LINES.map(([line]) => [line, listOf(dict(about.rank)[line]).map((one) => { const { rank, name, group, score, pvp } = dict(one); return { rank: Number(rank) + 1, name: String(name ?? ""), side: String(group ?? ""), score: Number(score) || 0, wins: Number(pvp) || 0 }; })])) : undefined;
  return { mine: Number(about.score) || 0, hosts: [host("A"), host("B")], ranks };
}
/** Attack and defence of soldiers by their level. */
export const POWERS = ["100%", "130%", "160%"];
export const GUARDS = ["100%", "150%", "250%"];
