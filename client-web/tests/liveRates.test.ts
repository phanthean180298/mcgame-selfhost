import { afterEach, expect, test, vi } from "vitest";
import * as awaken from "../src/game/awaken.ts";
import { rateOf } from "../src/game/hearts.ts";
import { forgetRates, learnRates } from "../src/game/liveRates.ts";
import { chanceOf, type Mount, type MountData } from "../src/game/mount.ts";
import * as train from "../src/game/petTraining.ts";
import { growRate, mixRate, starRate } from "../src/game/workshop.ts";

const rows = (...values: readonly number[]): number[][] => values.map((value) => [value]);
const tell = async (answer: unknown): Promise<number> => { const draw = vi.fn(); await learnRates({ ask: async () => answer } as never, draw); return draw.mock.calls.length; };
const mount = { rank: 1, luck: 3 } as Mount;
const ranks = { ranks: [{ chance: 50 }, { chance: 40 }] } as unknown as MountData;
const shown = (): readonly unknown[] => [starRate(0, 5, false), starRate(0, 5, true), growRate(3), mixRate(4, 5), rateOf(0, 2), rateOf(0, 5), rateOf(0, 1), train.starOdds(1), train.fusionOdds(3, 3), train.seniorOdds(2, 4), train.seniorOdds(3, 4), awaken.chanceOf(1, { rate: 90 } as awaken.Step), chanceOf(mount, ranks)];
const PACKED = [100, 100, 60, 30, 25, 100, 0, 100, 31, 50, 30, 90, 43];

afterEach(forgetRates);

test("the windows show the chances of the server and are drawn again", async () => {
  expect(shown()).toEqual(PACKED);
  expect(await tell({ rate_star: [[11, 12]], rate_compose: rows(25, 7), rate_heart: [[1, 2, 3, 4]], rate_pet_star: [[1, 2], [3, 4]], rate_pet_fusion: rows(1, 2, 3, 4), rate_pet_senior_blue: rows(5), rate_pet_senior_purple: rows(6), rate_awaken: rows(8, 9), rate_mount: [[1, 1], [20, 1]] })).toBe(1);
  expect(shown()).toEqual([11, 12, 75, 35, 1, 4, 0, 3, 5, 5, 6, 9, 23]);
  expect([train.starOdds(12), train.fusionOdds(4, 9), train.seniorOdds(2, 11), rateOf(5, 5), growRate(5)]).toEqual([undefined, undefined, undefined, 0, 100]);
});
test("without an answer, or with one that cannot be a chance, the packed ones stay", async () => {
  for (const answer of [{}, { rate_star: "x", rate_compose: rows(-1), rate_mount: [[]], rate_heart: [[101]] }]) expect(await tell(answer)).toBe(0);
  const draw = vi.fn();
  await learnRates({ ask: async () => { throw new Error("no such call"); } } as never, draw);
  expect(draw).not.toHaveBeenCalled();
  expect(shown()).toEqual(PACKED);
});
