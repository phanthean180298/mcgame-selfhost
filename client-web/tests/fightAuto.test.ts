import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Fighter, Order, Script } from "../src/game/battle.ts";

const kept = new Map<string, string>();
vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
vi.stubGlobal("window", globalThis);
vi.stubGlobal("fetch", () => Promise.resolve({ ok: true, json: () => Promise.resolve({}) }));
vi.mock("../src/ui/battle.ts", () => ({ askRevive: () => undefined, BattleBar: class { setAuto(): void {} turn(): void {} time(): void {} rest(): void {} remove(): void {} look(): void {} } }));
vi.mock("../src/ui/data.ts", () => ({ potions: () => Promise.resolve({}), number: new Intl.NumberFormat("vi-VN") }));
vi.mock("../src/ui/itemView.ts", () => ({ see: () => Promise.reject(new Error("none")) }));
vi.mock("../src/world/look.ts", () => ({ portraitOf: () => "" }));
const { Fight } = await import("../src/fight.ts");

const fighter = (place: number, kind: Fighter["kind"], id: string): Fighter => ({ place, kind, id, owner: "7", name: id, hp: 10, hpMax: 10, mp: 0, mpMax: 0 }) as Fighter;
const opening = { fighters: [fighter(15, "hero", "7"), fighter(10, "pet", "9"), fighter(5, "creature", "55")], guest: false, sneak: 0 };
const round = (ended = false): Script => ({ rounds: [], ended });
function game() {
  const sent: (readonly Order[])[] = [];
  const session = { me: "7", pet: 9, pets: new Map(), learned: [], petLearned: [], things: new Map(), self: { level: 5 }, order: (orders: readonly Order[]) => { sent.push(orders); return Promise.resolve(); }, endFight: () => Promise.resolve({ won: true, exp: 0, money: 0, things: 0 }) };
  const scene = { aboutOf: () => undefined, closeArena: () => undefined, openArena: ({ fighters }: typeof opening) => ({ standing: fighters.map((about) => ({ about, alive: true })), idle: true, settle: () => undefined, say: () => undefined, mark: () => undefined, run: () => Promise.resolve(), powerOf: () => ({ mp: 0, sp: 0 }), lifeOf: () => 10 }) };
  return { fight: new Fight(session as never, scene as never, {} as never, () => undefined), sent };
}
beforeEach(() => { kept.clear(); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

test("switched on once, automatic fighting goes on through turns, fights and visits", async () => {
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
  expect(game().fight.auto).toBe(true);
  fight.setAuto(false);
  expect(game().fight.auto).toBe(false);
});
test("a run of the automatic player leaves the choice of the player alone", () => {
  const { fight } = game();
  fight.setAuto(true, false);
  expect([fight.auto, game().fight.auto]).toEqual([true, false]);
});
