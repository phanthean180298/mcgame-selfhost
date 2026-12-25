/** "Pha Lê Ma Thuật": sixteen pools of energy. A pool gives more of its stat the fuller it is. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import type { Session } from "./session.ts";

/** One level of a pool: what it holds, the dust for the next level (0 at the last), and its stat when full. */
export type CrystalStep = readonly [holds: number, dust: number, value: number];
export interface PoolData { readonly name: string; readonly picture: string; readonly cost: number; readonly steps: readonly CrystalStep[] }
export interface CrystalData { readonly sky: string; readonly pools: readonly PoolData[]; readonly rules: string }
export interface Pool { readonly isOpen: boolean; readonly level: number; readonly lasting: number; readonly weekly: number }
/** The numbers the server wants for the two kinds of crystal, and where the player's stock stands. */
export const KINDS = { lasting: { number: "1", stock: "magiccystalpre", name: "Pha Lê Vĩnh Hằng" }, weekly: { number: "2", stock: "magiccystallimit", name: "Pha Lê Cực Hạn" } } as const;
export type Kind = keyof typeof KINDS;
export const DUST = "magiccystalrec";
export const PAGE = 4;

export function poolsOf(value: Value, count: number): readonly Pool[] {
  const all = dict(value);
  return Array.from({ length: count }, (_, at) => {
    const { a, lv, l, s } = dict(all[String(at)]);
    return { isOpen: Number(a) === 1, level: Number(lv) || 0, lasting: Number(l) || 0, weekly: Number(s) || 0 };
  });
}
/** Four places behind the comma, cut and not rounded, as the original shows it. */
export function gain(amount: number, { level }: Pool, { steps }: PoolData): string {
  const [holds, , value] = steps[level]!;
  return (Math.floor((amount / holds) * value * 10_000) / 10_000).toFixed(4);
}
export const roomIn = ({ level, lasting, weekly }: Pool, { steps }: PoolData): number => Math.max(0, steps[level]![0] - lasting - weekly);

/** The server answers these with a new `onInitMagicCrystalData`. */
/** This one gets no answer of its own, only the push. */
export const askPools = (session: Session): void => { void session.sendOnly("initMagicCrystalData"); };
export const openPool = (session: Session, at: number): Promise<Value> => session.ask("MagicCrystalActive", at);
export const raisePool = (session: Session, at: number): Promise<Value> => session.ask("MagicCrystalUp", at);
export const fillPool = (session: Session, at: number, amount: number, kind: Kind): Promise<Value> => session.ask("MagicCrystalAddPower", at, amount, KINDS[kind].number);
export const emptyPool = (session: Session, at: number): Promise<Value> => session.ask("MagicCrystalRecovery", at);
