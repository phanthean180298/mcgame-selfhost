import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Fighter, Order, Script } from "../src/game/battle.ts";
import type { Face } from "../src/ui/targetList.ts";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
vi.stubGlobal("window", globalThis);
vi.stubGlobal("fetch", () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
vi.mock("../src/ui/battle.ts", () => ({ askRevive: () => undefined, BattleBar: class { setAuto(): void {} turn(): void {} time(): void {} rest(): void {} remove(): void {} look(): void {} ask(): void {} } }));
const targets = { faces: undefined as readonly Face[] | undefined };
vi.mock("../src/ui/targetList.ts", () => ({ TargetList: class { show(faces: readonly Face[]): void { targets.faces = faces; } hide(): void { targets.faces = undefined; } remove(): void { targets.faces = undefined; } } }));
vi.mock("../src/ui/data.ts", () => ({ potions: () => Promise.resolve({}), number: new Intl.NumberFormat("vi-VN") }));
vi.mock("../src/ui/itemView.ts", () => ({ see: () => Promise.reject(new Error("none")) }));
vi.mock("../src/world/look.ts", () => ({ portraitOf: () => "" }));
const { Fight } = await import("../src/fight.ts");

const fighter = (place: number, kind: Fighter["kind"], id: string): Fighter => ({ place, kind, id, owner: "7", name: id, hp: 10, hpMax: 10, mp: 0, mpMax: 0 }) as Fighter;
const opening = { fighters: [fighter(15, "hero", "7"), fighter(10, "pet", "9"), fighter(5, "creature", "55")], guest: false, sneak: 0 };
const window = { serveFight: () => undefined, leaveFight: () => undefined };
const windows = { bag: window, skills: window, pets: window };
const round = (ended = false): Script => ({ rounds: [], ended });
function game() {
  const sent: (readonly Order[])[] = [];
  const session = { me: "7", pet: 9, pets: new Map(), learned: [], petLearned: [], fightSettings: () => ({}), things: new Map(), self: { level: 5 }, order: (orders: readonly Order[]) => { sent.push(orders); return Promise.resolve(); }, endFight: () => Promise.resolve({ won: true, exp: 0, money: 0, things: 0 }) };
  const scene = { aboutOf: () => undefined, closeArena: () => undefined, openArena: ({ fighters }: typeof opening) => ({ standing: fighters.map((about) => ({ about, alive: true })), report: fighters.map((about) => ({ about, hp: about.hp, mp: 0, sp: 0, states: [] })), idle: true, settle: () => undefined, say: () => undefined, mark: () => undefined, lookAway: () => undefined, run: () => Promise.resolve(), powerOf: () => ({ mp: 0, sp: 0 }), lifeOf: () => 10 }) };
  return { fight: new Fight(session as never, scene as never, { classList: { add: () => undefined, remove: () => undefined } } as never, () => undefined, windows), sent, session };
}
beforeEach(() => { kept.clear(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("switched on once, automatic fighting goes on through turns and fights, and is forgotten when the game is left", async () => {
  const { fight, sent } = game();
  fight.start(opening);
  fight.setAuto(true);
  await vi.advanceTimersByTimeAsync(1000);
  expect(sent.length).toBe(1);
  fight.script(round());
  await vi.advanceTimersByTimeAsync(1000);
  expect(sent.length).toBe(2);
  fight.script(round(true));
  await vi.advanceTimersByTimeAsync(1000);
  fight.start(opening);
  await vi.advanceTimersByTimeAsync(1000);
  expect([sent.length, sent[2]?.length]).toEqual([3, 2]);
  expect([fight.auto, game().fight.auto]).toEqual([true, false]);
});
test("a run of the automatic player leaves the choice of the player alone", () => {
  const { fight } = game();
  fight.setAuto(true, false);
  expect([fight.auto, fight.keepsAuto]).toEqual([true, false]);
  fight.setAuto(true);
  expect(fight.keepsAuto).toBe(true);
});
test("an automatic fight ends after 150 rounds, but not while the assistant runs or the character fights on the spot", async () => {
  const play = async (change: (all: ReturnType<typeof game>) => void, rounds: number): Promise<readonly [boolean, number]> => {
    const all = game();
    change(all);
    all.fight.start(opening);
    all.fight.setAuto(true);
    for (let round_ = 0; round_ < rounds; round_ += 1) { await vi.advanceTimersByTimeAsync(2000); all.fight.script(round()); }
    return [all.fight.auto, all.sent.length];
  };
  expect(await play(() => undefined, 149)).toEqual([true, 149]);
  expect((await play(() => undefined, 151))[0]).toBe(false);
  expect(await play(({ fight }) => { fight.assistant = { heal: 0 }; }, 160)).toEqual([true, 160]);
  expect(await play(({ session }) => { Object.assign(session, { fightsWhileStill: true }); }, 160)).toEqual([true, 160]);
});
test("the skill window chooses for the turn, is refused what is missing, and gives the plain blow back when closed", async () => {
  const { fight, sent } = game();
  let choice: { why(id: number): string | undefined; pick(id: number): void; away(): void } | undefined;
  let shut = 0;
  const skills = { serveFight: (one: never) => { choice = one; }, leaveFight: () => { shut += 1; } };
  Object.assign(fight as object, { windows: { ...windows, skills }, words: { skills: { 3: ["Tự hồi", "", 1, 1, 0, 0, 5], 4: ["Lửa", "", 1, 1, 50, 0, 5] }, states: {}, effects: {} } });
  Object.assign((fight as unknown as { session: object }).session, { learned: [{ id: 3, level: 1 }, { id: 4, level: 1 }] });
  fight.start(opening);
  (fight as unknown as { command(name: string): void }).command("skill");
  expect([choice!.why(3), choice!.why(4), choice!.why(9)]).toEqual([undefined, "Không đủ mana.", "Kỹ năng này không dùng được trong trận."]);
  const before = shut;
  choice!.pick(3);
  expect(shut).toBeGreaterThan(before);
  expect(sent.length).toBe(0);
  (fight as unknown as { command(name: string): void }).command("defend");
  expect(sent[0]?.map(({ id }) => id)).toEqual([3, -1]);
});

test("the target list stands while an order is awaited, pale for whom the order may not go to, and is away otherwise", async () => {
  const { fight, sent } = game();
  const inner = fight as unknown as { command(name: string): void; pick(place: number): void };
  const may = (): Readonly<Record<number, boolean>> => Object.fromEntries((targets.faces ?? []).map((face) => [face.place, face.may]));
  fight.start(opening);
  expect(may()).toEqual({ 5: true, 10: false, 15: false });
  inner.command("skill");
  expect(targets.faces).toBeUndefined();
  inner.command("catch");
  expect(may()[5]).toBe(true);
  fight.start(opening);
  inner.pick(5);
  expect(may()).toEqual({ 5: true, 10: false, 15: false });
  inner.pick(5);
  expect([sent.length, targets.faces]).toEqual([1, undefined]);
});
