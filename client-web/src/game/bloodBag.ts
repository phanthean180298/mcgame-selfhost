/** The reserves of life and mana that fill up after every fight: how much is left, what more costs, and the calls. */
import type { Dict } from "./battle.ts";
import type { Session } from "./session.ts";

export const MOST = 10_000_000;
/** One gold buys this many points. */
const FOR_ONE_GOLD = 5000;
/** The numbers the server knows the four reserves by. */
export const Reserve = { heroLife: 1, heroMana: 2, petLife: 3, petMana: 4 } as const;
export type ReserveKind = (typeof Reserve)[keyof typeof Reserve];
export const NAMES: Readonly<Record<ReserveKind, string>> = { 1: "HP nhân vật", 2: "MP nhân vật", 3: "HP pet", 4: "MP pet" };

/** The server writes them as "|life|mana|life of the pet|mana of the pet". */
export const reserveOf = (self: Dict, kind: ReserveKind): number => Number(String(self.ep ?? "").split("|")[kind] ?? 0) || 0;
export const hasReserve = (self: Dict): boolean => Object.values(Reserve).some((kind) => reserveOf(self, kind) > 0);
export const priceOf = (points: number): number => Math.ceil(points / FOR_ONE_GOLD);
export const buyReserve = (session: Session, kind: ReserveKind, points: number): Promise<void> => session.askQuiet("buyBloodBag", { bt: kind, bn: points });
