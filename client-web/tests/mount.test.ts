import { expect, test } from "vitest";
import * as mounts from "../src/game/mount.ts";
import type { MountData } from "../src/game/mount.ts";

const [NOW, HORSE, WOLF] = [1_000_000, 1, 2];
const one = (value: number): readonly number[] => [value, 0, 0, 0, 0, 0];
const data: MountData = {
  levels: [{ exp: 10, whole: one(5) }, { exp: 20, whole: one(9) }],
  ranks: [{ form: HORSE, chance: 40, bottles: 0, most: 1, part: one(1) }, { form: WOLF, chance: 5, bottles: 3, most: 2, part: one(2) }],
  forms: { [HORSE]: { name: "Ngựa", picture: "a", look: "1", gold: 0, whole: one(3), part: one(1) }, [WOLF]: { name: "Sói", picture: "b", look: "2", gold: 9, whole: one(4), part: one(2) } },
  guides: [],
};
const answer = { mountList: [HORSE, WOLF], mountOverdueList: [mounts.FOR_EVER, NOW - 1], useDress: HORSE, exp: 7, addRate: 70, lev: 1, upLv: 0 };

test("reads the forms with their ends and the numbers of the mount", () => {
  const mount = mounts.mountOf(answer);
  expect([mount.level, mount.exp, mount.rank, mount.luck, mount.riding]).toEqual([1, 7, 0, 70, HORSE]);
  expect([...mount.forms]).toEqual([[HORSE, 1], [WOLF, NOW - 1]]);
});
test("a form that is over adds nothing", () => {
  expect(mounts.formNumbers(mounts.mountOf(answer), data, NOW)).toEqual({ whole: one(3), part: one(1) });
  expect(mounts.formNumbers(mounts.mountOf(answer), data, NOW - 10)).toEqual({ whole: one(7), part: one(3) });
});
test("news change only what they carry", () => {
  const mount = mounts.changed(mounts.mountOf(answer), { addExp: 0, upLv: 1, addRate: 0 });
  expect([mount.rank, mount.luck, mount.level, mount.exp]).toEqual([1, 0, 1, 7]);
});
test("a rank needs at least one bottle, and the last rank needs none", () => {
  const mount = mounts.mountOf(answer);
  expect(mounts.riseNeed(mount, data)).toEqual({ item: mounts.BOTTLES.rise, count: 1 });
  expect(mounts.riseNeed({ ...mount, rank: 1 }, data)).toBeUndefined();
  expect([mounts.isFull(mount, data), mounts.chanceOf(mount, data)]).toEqual([true, 100]);
});
