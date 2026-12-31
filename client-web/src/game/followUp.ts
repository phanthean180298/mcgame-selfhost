/**
 * Blows that follow at once, such as Trùng Kích Truy Kích after a kill: whoever strikes stays out there, the name shows, and the run goes
 * straight to the next one. Home comes after the last blow (Phan, 31 Dec 2026). The server tells a way home after each of them.
 */
import type { Deed } from "./battle.ts";

type Rounds = readonly (readonly Deed[])[];
const Way = { run: 1, slowRun: 2, turnTo: 10110, home: 10080, turnHome: 10100 } as const;
const STRIKES: ReadonlySet<number> = new Set([3, 7]);
const RUNS: ReadonlySet<number> = new Set([Way.run, Way.slowRun]);
const HOMEWARD: ReadonlySet<number> = new Set([Way.home, Way.turnHome]);

/** Whether the next thing anybody does is that this one runs up to somebody again. Who falls, stands or suffers meanwhile does not count. */
export function runsOn(place: number, later: Rounds): boolean {
  const next = later.flat().find(({ from, to, act, source }) => from !== to && (STRIKES.has(act) || RUNS.has(act) || Boolean(source.near)));
  return next !== undefined && next.from === place && (RUNS.has(next.act) || Boolean(next.source.near));
}
/** The rounds without the ways home that lead only to the next run. */
export const withoutDetours = (rounds: Rounds): Rounds =>
  rounds
    .map((round, index) => round.filter(({ from, act }) => !HOMEWARD.has(act) || !runsOn(from, rounds.slice(index + 1))))
    .filter((round, index) => round.length > 0 || rounds[index]!.length === 0);
