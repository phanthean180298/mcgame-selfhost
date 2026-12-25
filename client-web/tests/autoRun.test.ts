import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AutoData } from "../src/game/auto.ts";
import { Step, type Progress } from "../src/game/quests.ts";
import { QuestState } from "../src/game/talk.ts";

const [HOME, FIELD, GIVER, QUEST, CREATURE, NOTE] = [1, 2, 10, 100, 55, 300];
const data: AutoData = {
  quests: { [QUEST]: [2, 1, 0, 0, [], 0, [], [], GIVER, GIVER], [NOTE]: [9, 1, 0, 0, [], 0, [], [], -1, GIVER] }, foes: {}, drops: {}, rides: {}, people: { [GIVER]: [HOME, 400, 400, "A"] }, loops: {}, rounds: {}, bosses: {}, prey: { [QUEST]: [CREATURE] }, needs: { [NOTE]: [[Step.kill, CREATURE, 2]] }, sellers: {}, handbook: { rest: 1000, bosses: [[900, 5, 2, "Gà"], [901, 4, 0, "Rồng"]] }, flights: [],
};
vi.mock("../src/ui/data.ts", () => ({
  autoData: () => Promise.resolve(data), questRow: () => Promise.resolve(["Diệt nấm"]),
  roads: () => Promise.resolve({ ways: { [HOME]: [[0, FIELD, 0, 0, 0]], [FIELD]: [[0, HOME, 0, 0, 0]] }, names: { [FIELD]: "Bãi nấm" }, hunts: { [CREATURE]: [FIELD] } }),
}));
const { Auto } = await import("../src/auto.ts");

/** A small world: walking takes no time, and every walk in the field meets a monster. */
function world(over: Readonly<Record<string, unknown>> = {}) {
  const calls: string[] = [];
  const scene = { mapId: HOME, overview: { me: [0, 0], width: 1000, height: 1000 }, travel: ({ map, at }: { map: number; at?: readonly [number, number] }) => {
    if (map !== scene.mapId) scene.mapId = map;
    else if (at) { scene.overview = { ...scene.overview, me: [...at] }; if (map === FIELD) meet(); }
    return Promise.resolve();
  } };
  const fight: { auto: boolean; fighting: boolean; wanted?: number; setAuto(on: boolean): void } = { auto: false, fighting: false, setAuto: (on: boolean) => { fight.auto = on; } };
  const session = {
    self: { level: 5, currentHp: 100, finalHp: 100, silver: 0 } as Record<string, number>, pay: { silver: "silver" }, quests: new Map<number, Progress>(), done: new Set<number>(), loops: new Map(), things: new Map(), pets: new Map(), pet: 0,
    loadQuests: () => Promise.resolve(),
    refill: () => Promise.reject(new Error("Trong túi không có thuốc hồi HP.")),
    takeQuest: (id: number) => { calls.push("take"); keep(id, QuestState.taken, 0); return Promise.resolve(); },
    finishQuest: (id: number) => { calls.push("finish"); session.quests.delete(id); session.done.add(id); return Promise.resolve(); },
    boardQuests: () => { calls.push("board"); return Promise.resolve(session.done.has(NOTE) ? [] : [999, NOTE]); },
    takeFromBoard: (place: number) => { calls.push(`take ${place}`); keep(NOTE, QuestState.taken, 0); return Promise.resolve(); },
    ...over,
  };
  const keep = (id: number, state: number, done: number): void => { session.quests.set(id, { id, state, npc: GIVER, steps: [{ kind: Step.kill, target: CREATURE, done, need: 2 }] } as unknown as Progress); };
  const meet = (): void => {
    calls.push("fight");
    fight.fighting = true;
    setTimeout(() => { fight.fighting = false; const id = [...session.quests.keys()][0]!; const done = (session.quests.get(id)?.steps[0]?.done ?? 0) + 1; keep(id, done >= 2 ? QuestState.done : QuestState.taken, done); }, 2000);
  };
  const auto = new Auto(session as never, scene as never, fight as never, () => undefined);
  return { auto, calls, fight, session, keep };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const settings = { programs: ["main"], heal: 0.5, rides: false, buys: false, skills: { hero: [], pet: [] } } as const;

test("a quest is taken, fought for and handed in, then the run ends", async () => {
  const { auto, calls, fight } = world();
  auto.start(settings);
  expect(fight.auto).toBe(true);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toEqual(["take", "fight", "fight", "finish"]);
  expect([auto.state, fight.auto]).toEqual(["off", true]);
  expect(auto.words).toContain("Đã làm hết");
});
test("the player's own step holds the run, and it goes on when asked", async () => {
  const { auto, calls } = world();
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(400);
  auto.hold("Đã tạm dừng.");
  await vi.advanceTimersByTimeAsync(60_000);
  expect([auto.state, calls]).toEqual(["held", []]);
  auto.resume();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls.at(-1)).toBe("finish");
});
test("little life and no medicine ends the run", async () => {
  const { auto, calls } = world({ self: { level: 5, currentHp: 10, finalHp: 100 } });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(10_000);
  expect([auto.state, auto.words, calls]).toEqual(["off", "HP thấp và không còn thuốc, tự động đã dừng.", []]);
});
test("a quest the giver refuses is left out after three tries", async () => {
  const take = vi.fn(() => Promise.reject(new Error("Chưa nhận được.")));
  const { auto } = world({ takeQuest: take });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(take).toHaveBeenCalledTimes(3);
  expect(auto.words).toContain("Bỏ qua 1");
});
test("a quest from the board is chosen, played and handed in, and an empty board ends the run", async () => {
  const { auto, calls } = world();
  auto.start({ ...settings, programs: ["board"] });
  await vi.advanceTimersByTimeAsync(240_000);
  expect(calls).toEqual(["board", "take 1", "fight", "fight", "finish", "board", "board", "board", "board"]);
  expect(auto.state).toBe("off");
});
test("the server hears about a hunt for a pet, and that it is over", async () => {
  const [hunts, wanted]: [number[], (number | undefined)[]] = [[], []];
  const { auto, session, fight } = world({ huntFor: (quest: number) => { hunts.push(quest); if (quest > 0) wanted.push(fight.wanted); return Promise.resolve(); }, self: { level: 5, currentHp: 100, finalHp: 100, petMaxNum: 5 } });
  session.quests.set(QUEST, { id: QUEST, state: QuestState.taken, npc: GIVER, steps: [{ kind: Step.pet, target: CREATURE, done: 0, need: 1 }] } as unknown as Progress);
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(6000);
  auto.stop();
  expect([hunts, wanted, fight.wanted]).toEqual([[QUEST, 0], [CREATURE], undefined]);
});
test("a pet from before the run is never handed in", async () => {
  const mine = { id: 7, creatureData: { id: CREATURE } };
  const { auto, calls, session } = world({ pets: new Map([[7, mine]]) });
  session.quests.set(QUEST, { id: QUEST, state: QuestState.done, npc: GIVER, steps: [{ kind: Step.pet, target: CREATURE, done: 1, need: 1 }] } as unknown as Progress);
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls).not.toContain("finish");
  expect(auto.words).toContain("Bỏ qua 1");
});
test("the bosses of the handbook are fought until no try is left", async () => {
  let used = 0;
  const { auto, fight } = world({ handbook: () => Promise.resolve({ used, total: 16, now: 1, each: { 900: { n: used } } }), fightHandbook: (id: number) => {
    expect(id).toBe(900);
    used += 1;
    fight.fighting = true;
    setTimeout(() => { fight.fighting = false; }, 2000);
    return Promise.resolve();
  } });
  auto.start({ ...settings, programs: ["handbook"] });
  await vi.advanceTimersByTimeAsync(60_000);
  expect([used, auto.state]).toEqual([2, "off"]);
});
test("a boss that cannot be fought is left out instead of asked for ever", async () => {
  let asked = 0;
  const { auto } = world({ handbook: () => Promise.resolve({ used: 0, total: 16, now: 1, each: {} }), fightHandbook: () => { asked += 1; return Promise.reject(new Error("Không được.")); } });
  auto.start({ ...settings, programs: ["strong", "handbook"] });
  await vi.advanceTimersByTimeAsync(60_000);
  expect([asked, auto.state]).toEqual([2, "off"]);
});
test("after a click of the player the run waits, then goes on by itself", async () => {
  const { auto } = world();
  auto.start(settings);
  auto.stepAside();
  expect(auto.state).toBe("held");
  await vi.advanceTimersByTimeAsync(6000);
  auto.touched();
  await vi.advanceTimersByTimeAsync(6000);
  expect(auto.state).toBe("held");
  await vi.advanceTimersByTimeAsync(4100);
  expect(auto.state).toBe("running");
  auto.hold("Đã tạm dừng.");
  auto.touched();
  await vi.advanceTimersByTimeAsync(20_000);
  expect(auto.state).toBe("held");
  auto.stop();
});
test("automatic fighting outlives a pause, and only the player's stop ends it", async () => {
  const { auto, fight } = world();
  auto.start(settings);
  auto.stepAside();
  expect(fight.auto).toBe(true);
  auto.stop();
  expect(fight.auto).toBe(false);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(auto.state).toBe("off");
});
