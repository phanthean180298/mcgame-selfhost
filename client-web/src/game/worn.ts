/** What people wear over their figure: a weapon, wings and something to fly on. */
import type { Value } from "../net/channel.ts";
import { dict, type Dict } from "./battle.ts";

/** For each figure where its wings hang, one place for each direction. */
export type WingPlaces = Readonly<Record<string, readonly (readonly [number, number])[]>>;
export interface WornData {
  /** Maps one can fly over, and those where nobody attacks in the air. */
  readonly skies: readonly number[];
  readonly calm: readonly number[];
  /** Maps whose monsters live in the air: only somebody who flies meets them. */
  readonly wild: readonly number[];
  /** Only the figures of the classes hold a weapon: costumes have hands of their own. */
  readonly figures: readonly string[];
  /** The six pictures of each decoration, two for each look. */
  readonly decorations: Readonly<Record<string, readonly string[]>>;
  /** How much higher the wings hang on each animal. */
  readonly heights: Readonly<Record<string, number>>;
  readonly wings: { readonly stand: WingPlaces; readonly run: WingPlaces; readonly rideStand: WingPlaces; readonly rideRun: WingPlaces };
}
/** Places of decorations on a figure. */
export const Decoration = { crown: 1, light: 2, prints: 3, ring: 4 } as const;
export interface Shown { readonly position: number; readonly show: number; readonly look: number }
/** What is shown of the four vessels: hidden ones and empty ones are left out. */
export const decorationsOf = (value: Value | undefined): readonly Shown[] => Object.values(dict(value ?? null)).map(dict).filter(({ did, isShow }) => Number(did ?? 0) > 0 && Number(isShow ?? 0) > 0)
  .map(({ position, did, showLvl }) => ({ position: Number(position), show: Number(did), look: Math.max(1, Number(showLvl ?? 1)) }));
/** Each look has two pictures: the light its front and its back, the ring one on foot and one for riders. */
export function decorationLook({ decorations }: WornData, all: readonly Shown[], position: number, isSecond = false): string | undefined {
  const one = all.find((shown) => shown.position === position);
  return (one && decorations[one.show]?.[2 * (one.look - 1) + (isSecond ? 1 : 0)]) || undefined;
}
export type Part = "weapon" | "wings" | "flyer" | "flyerFront";
/** The rim of a weapon is a colour: that of its element or, at the highest star, violet. */
export interface Gear { readonly weapon?: string; readonly wings?: string; readonly flyer?: string; readonly flyerFront?: string; readonly glow?: string }
export type GearChange = { readonly [part in keyof Gear]?: string | undefined };
const ELEMENTS = ["#ffffff", "#000000", "#ff9900", "#ffff00", "#66ffff", "#ff0000"] as const;
const TOP_STAR = 10;
const TOP_GLOW = "#9900ff";
export function glowOf({ ee, ef, star }: Dict): string | undefined {
  if (ef === true || Number(ef) > 0) return ELEMENTS[Number(ee ?? 0) - 1];
  return Number(star) === TOP_STAR ? TOP_GLOW : undefined;
}
const NAMES = { weapon: "wp", wings: "wingResCode", flyer: "flyerResCode", flyerFront: "flyerFrontResCode" } as const;

export function gearOf(value: Value): Gear {
  const about = dict(value);
  const glow = glowOf(about);
  return Object.fromEntries([...(glow ? [["glow", glow]] : []), ...Object.entries(NAMES).flatMap(([part, name]) => (Number(about[name] ?? 0) > 0 ? [[part, String(about[name])]] : []))]);
}
/** The change of a push that puts something on or takes it off. */
export const gearChange = (part: "weapon" | "wings" | "flyer", value: Value, on: boolean): GearChange => {
  const about = dict(value);
  const { resCode, wavCode } = about;
  const code = on && Number(resCode ?? 0) > 0 ? String(resCode) : undefined;
  if (part === "weapon") return { weapon: code, glow: code && glowOf(about) };
  return part === "flyer" ? { flyer: code, flyerFront: on && Number(wavCode ?? 0) > 0 ? String(wavCode) : undefined } : { [part]: code };
};
export function wingSpot({ wings }: WornData, figure: string, dir: number, runs: boolean, rides: boolean): readonly [number, number] {
  const spots = [wings.stand, ...(rides ? [runs ? wings.rideRun : wings.rideStand] : runs ? [wings.run] : [])].map((table) => table[figure]?.[dir] ?? [0, 0] as const);
  return [spots.reduce((sum, [x]) => sum + x, 0), spots.reduce((sum, [, y]) => sum + y, 0)];
}
/** Seen from behind and from the side of the back, wings lie before the figure. */
export const areWingsBehind = (dir: number): boolean => dir === 0 || dir === 1 || dir === 7;
