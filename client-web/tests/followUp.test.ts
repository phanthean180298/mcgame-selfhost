/** Phan, 31 Dec 2026: the monkey ran home after its kill and only then up to the next one. */
import { expect, test, vi } from "vitest";
import type { Deed } from "../src/game/battle.ts";
import { runsOn, withoutDetours } from "../src/game/followUp.ts";
import { Arena } from "../src/world/arena.ts";

const [MONKEY, FIRST, BOSS, OTHER] = [15, 1, 0, 3];
const [RUN, STRIKE, HURT, HOME, TURN_HOME, TURN, FALL] = [1, 3, 5, 10080, 10100, 10110, 10120];
const deed = (from: number, to: number, act: number, more: Partial<Deed> = {}): Deed => ({ from, to, act, delay: 0, source: {}, target: {}, arrivals: [], words: "", ...more });
/** As the server tells one blow of the close kind. */
const blow = (from: number, to: number, skill: string): Deed[][] => [
  [deed(from, to, TURN, { source: { skill } })], [deed(from, to, RUN)],
  [deed(from, to, STRIKE, { target: { hHp: -5 } }), deed(to, from, HURT)], [deed(to, to, FALL)],
  [deed(from, from, HOME)], [deed(from, from, TURN_HOME)],
];
const acts = (rounds: readonly (readonly Deed[])[]): number[] => rounds.flat().filter(({ from }) => from === MONKEY).map(({ act }) => act);

test("the monkey goes home only after its last blow", () => {
  const rounds = withoutDetours([...blow(MONKEY, FIRST, "Bách Biến Trùng Kích"), ...blow(MONKEY, BOSS, "Trùng Kích Truy Kích"), ...blow(MONKEY, OTHER, "Trùng Kích Truy Kích")]);
  expect(acts(rounds)).toEqual([TURN, RUN, STRIKE, TURN, RUN, STRIKE, TURN, RUN, STRIKE, HOME, TURN_HOME]);
  expect(rounds.every((round) => round.length > 0)).toBe(true);
});
test("everybody goes home when somebody else is next, or the next skill is thrown from afar", () => {
  const other = [...blow(MONKEY, FIRST, "Bách Biến Trùng Kích"), ...blow(BOSS, MONKEY, "Đánh"), ...blow(MONKEY, OTHER, "Đánh")];
  expect(withoutDetours(other)).toEqual(other);
  const afar = [...blow(MONKEY, FIRST, "Đánh"), [deed(MONKEY, BOSS, 7, { source: { skill: "Hỏa Cầu" } })]];
  expect(withoutDetours(afar)).toEqual(afar);
});
test("a close skill on several leads on to the next run as well", () => {
  expect(runsOn(MONKEY, blow(MONKEY, BOSS, "Đánh"))).toBe(true);
  expect(runsOn(MONKEY, [[deed(MONKEY, BOSS, STRIKE, { source: { skill: "Xung Kích", near: true } })]])).toBe(true);
  expect(runsOn(MONKEY, blow(BOSS, MONKEY, "Đánh"))).toBe(false);
  expect(runsOn(MONKEY, [])).toBe(false);
});
test("on the field the name is told, and the run starts beside the fallen one", async () => {
  const told: string[] = [];
  const runs: { from: number[]; to: number[] }[] = [];
  const at = (place: number, x: number, y: number) => {
    const view = { fighter: { place }, home: [x, y], x, y, hp: 1, alive: true, dir: 0, destroyed: false, tell: (source: { skill?: string }) => { if (source.skill) told.push(source.skill); }, stand: vi.fn(), play: async () => undefined, show: async () => undefined, destroy: vi.fn(), fade: async () => undefined, layDown: vi.fn(),
      runTo: async (toX: number, toY: number) => { runs.push({ from: [view.x, view.y], to: [toX, toY] }); [view.x, view.y] = [toX, toY]; } };
    return [place, view] as const;
  };
  const fighters = new Map<number, unknown>([at(MONKEY, 602, 370), at(FIRST, 282, 187), at(BOSS, 225, 245), at(OTHER, 347, 133)]);
  const arena = Object.assign(Object.create(Arena.prototype) as object, { open: true, waiting: 0, queue: Promise.resolve(), kinds: {}, opening: { guest: false }, fighters, casting: new Map(), blows: new Map(), chances: new Map(), say: () => undefined, vanish: async () => undefined, field: { addChild: () => undefined }, wide: [] }) as unknown as Arena;
  await arena.run({ rounds: [...blow(MONKEY, FIRST, "Bách Biến Trùng Kích"), ...blow(MONKEY, BOSS, "Trùng Kích Truy Kích"), ...blow(MONKEY, OTHER, "Trùng Kích Truy Kích")], ended: false });
  expect(told).toEqual(["Bách Biến Trùng Kích", "Trùng Kích Truy Kích", "Trùng Kích Truy Kích"]);
  expect(runs).toHaveLength(4);
  expect(runs.slice(1).map(({ from }) => from)).toEqual(runs.slice(0, 3).map(({ to }) => to));
  expect(runs.at(-1)!.to).toEqual([602, 370]);
});
