/** Phan, 31 Dec 2026: skills of the close kind stood still until their first picture had ended, and only then ran. */
import { expect, test, vi } from "vitest";
import { Arena } from "../src/world/arena.ts";
import { ARCHER } from "../src/game/archerSkills.ts";
import { HEALER, HEALER_AWAKENED } from "../src/game/healerSkills.ts";
import { HUNTER, HUNTER_AWAKENED } from "../src/game/hunterSkills.ts";
import { KNIGHT, KNIGHT_AWAKENED } from "../src/game/knightSkills.ts";
import { MONSTER } from "../src/game/monsterSkills.ts";
import { MUSICIAN, MUSICIAN_AWAKENED } from "../src/game/musicianSkills.ts";
import { WARRIOR, WARRIOR_AWAKENED } from "../src/game/warriorSkills.ts";
import { effectOf } from "../src/game/effects.ts";

vi.mock("../src/world/sheet.ts", async (real) => ({ ...(await real<object>()), loadSheet: () => new Promise(() => undefined) }));

const TURN = 10110;
/** The one who strikes, with pictures and movements that never come to an end. */
function field(place: number) {
  const never = (): Promise<void> => new Promise(() => undefined);
  const view = { fighter: { place }, x: 0, y: 0, hp: 1, alive: true, dir: 0, tell: vi.fn(), stand: vi.fn(), play: vi.fn(never), show: vi.fn(never) };
  const other = { fighter: { place: 20 - place }, x: 300, y: 200, hp: 1, alive: true, tell: vi.fn() };
  const arena = Object.assign(Object.create(Arena.prototype) as object, { open: true, kinds: {}, opening: { guest: false }, fighters: new Map<number, unknown>([[place, view], [20 - place, other]]), casting: new Map(), blows: new Map(), chances: new Map(), say: () => undefined, field: { addChild: () => undefined }, wide: [] });
  return { view, arena: arena as unknown as { deed: (deed: object, round: readonly object[], spread: boolean) => Promise<void> } };
}
const plain = [KNIGHT, WARRIOR, HUNTER, HEALER, MUSICIAN].flatMap(Object.keys).concat([...ARCHER.shots, ...ARCHER.help].map(([name]) => name), Object.keys(MONSTER));
const awakened = [KNIGHT_AWAKENED, WARRIOR_AWAKENED, HUNTER_AWAKENED, HEALER_AWAKENED, MUSICIAN_AWAKENED].flatMap(Object.keys).map((name) => (name === "nộ lôi chiến" ? " Nộ Lôi Chiến" : `${name}!`)).concat(ARCHER.awakened.map(([name]) => `${name}!`));
const names = [...new Set([...plain, ...awakened])];
/** Only the skills of the Marksman ask for an element. */
const elementOf = (name: string): number => [0, 1, 2, 3, 4, 5, 6].find((element) => effectOf({}, name, element)) ?? 0;
test.each(names)("%s: the run starts at once, whatever the pictures do", async (name) => {
  const element = elementOf(name);
  expect(effectOf({}, name, element)).toBeDefined();
  for (const place of [15, 5]) {
    const { view, arena } = field(place);
    const turn = { from: place, to: 20 - place, act: TURN, delay: 0, source: { skill: name, element }, target: {}, arrivals: [], words: "" };
    const first = await Promise.race([arena.deed(turn, [turn], false).then(() => "runs"), new Promise((done) => { setTimeout(() => done("stands"), 30); })]);
    expect(first).toBe("runs");
    expect(view.play).not.toHaveBeenCalled();
  }
});
