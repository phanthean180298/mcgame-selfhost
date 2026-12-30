import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { AutoData } from "../src/game/auto.ts";
import { Step, type Progress } from "../src/game/quests.ts";
import { QuestState } from "../src/game/talk.ts";

const [HOME, FIELD, GIVER, QUEST, CREATURE, NOTE, SWAP] = [1, 2, 10, 100, 55, 300, 400];
const data: AutoData = {
  quests: { [QUEST]: [2, 1, 0, 0, [], 0, [], [], GIVER, GIVER], [NOTE]: [9, 1, 0, 0, [], 0, [], [], -1, GIVER], [SWAP]: [6, 1, 0, 0, [], 0, [], [], GIVER, GIVER] }, foes: {}, drops: {}, rides: {}, people: { [GIVER]: [HOME, 400, 400, "A"] }, loops: {}, rounds: {}, bosses: {}, exchanges: { [SWAP]: [22, 3, 6] }, prey: { [QUEST]: [CREATURE] }, needs: { [NOTE]: [[Step.kill, CREATURE, 2]] }, sellers: {}, handbook: { bosses: [[900, 5, 0, "Gà"], [901, 4, 1, "Rồng"]] }, flights: [],
};
vi.mock("../src/ui/data.ts", () => ({
  autoData: () => Promise.resolve(data), questRow: () => Promise.resolve(["Diệt nấm"]),
  roads: () => Promise.resolve({ ways: { [HOME]: [[0, FIELD, 0, 0, 0]], [FIELD]: [[0, HOME, 0, 0, 0]] }, names: { [FIELD]: "Bãi nấm" }, hunts: { [CREATURE]: [FIELD] } }),
}));
const { Auto } = await import("../src/auto.ts");

/** A small world: walking takes no time, and every walk in the field meets a monster. */
function world(over: Readonly<Record<string, unknown>> = {}) {
  const calls: string[] = [];
  const scene = { mapId: HOME, flying: false, fightsAloft: (_map: number): boolean => false, changeFlight: (): void => { calls.push("fly"); }, stand: () => { calls.push("stand"); }, overview: { me: [0, 0], width: 1000, height: 1000 }, travel: ({ map, at }: { map: number; at?: readonly [number, number] }) => {
    if (map !== scene.mapId) scene.mapId = map;
    else if (at) { scene.overview = { ...scene.overview, me: [...at] }; if (map === FIELD) meet(); }
    return Promise.resolve();
  } };
  const fight = {
    auto: false, keepsAuto: false, fighting: false, wanted: undefined as number | undefined, setAuto: (on: boolean): void => { fight.auto = on; },
    askRevive: (): void => { calls.push("ask revive"); },
    goSafe: (): Promise<void> => { calls.push("safe"); session.self = { ...session.self, currentHp: 60 }; return Promise.resolve(); },
  };
  const session = {
    self: { level: 5, currentHp: 100, finalHp: 100, silver: 0 } as Record<string, number>, pay: { silver: "silver" }, quests: new Map<number, Progress>(), done: new Set<number>(), loops: new Map(), things: new Map(), pets: new Map(), pet: 0,
    loadQuests: () => Promise.resolve(),
    get isDown(): boolean { return session.self.currentHp! <= 0; },
    healFull: () => { calls.push("heal"); session.self = { ...session.self, currentHp: 100 }; return Promise.resolve(); },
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
  return { auto, calls, fight, session, keep, scene };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });
const settings = { programs: ["main"], heal: 0.5, rides: false, buys: false, dungeons: [], banner: -1 } as const;

test("a quest is taken, fought for and handed in, then the run ends", async () => {
  const { auto, calls, fight } = world();
  auto.start(settings);
  expect(fight.auto).toBe(true);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toEqual(["take", "fight", "fight", "finish", "stand"]);
  expect([auto.state, fight.auto]).toEqual(["off", true]);
  expect(auto.words).toContain("Đã làm hết");
});
test("the player's own step holds the run, and it goes on when asked", async () => {
  const { auto, calls } = world();
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(400);
  auto.hold("Đã tạm dừng.");
  await vi.advanceTimersByTimeAsync(60_000);
  expect([auto.state, calls]).toEqual(["held", ["stand"]]);
  auto.resume();
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toContain("finish");
});
test("little life is filled for free and the run goes on", async () => {
  const { auto, calls } = world({ self: { level: 5, currentHp: 10, finalHp: 100 } });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toEqual(["heal", "take", "fight", "fight", "finish", "stand"]);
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
  expect(calls).toEqual(["board", "take 1", "fight", "fight", "finish", "board", "stand"]);
  expect(auto.state).toBe("off");
});
test("everything on the board is taken at once, and a banner hangs up a new board until the server refuses", async () => {
  const [BANNER, PLACE] = [1331, 2101];
  let hung = 0;
  const { auto, calls, session } = world({
    things: new Map([[PLACE, { id: PLACE, place: PLACE, template: BANNER, equipment: false, count: 9 }]]),
    boardQuests: () => { calls.push("board"); return Promise.resolve(session.done.has(NOTE) ? [] : [NOTE]); },
    refreshBoard: (banner: number) => { calls.push(`banner ${banner}`); hung += 1; if (hung > 1) return Promise.reject(new Error("Hết lượt.")); session.done.delete(NOTE); return Promise.resolve(); },
  });
  auto.start({ ...settings, programs: ["board"], banner: 2 });
  await vi.advanceTimersByTimeAsync(400_000);
  expect(calls.filter((call) => /board|banner|take/.test(call))).toEqual(["board", "take 0", "board", "banner 2", "board", "take 0", "board", "banner 2"]);
  expect(auto.state).toBe("off");
});
test("a dungeon is opened with the thing of its quest, waited for and collected", async () => {
  const [ENTRY, OPENS, PLACE] = [293, 1464, 2101];
  Object.assign(data.quests, { [OPENS]: [6, 1, 0, 0, [], 0, [], [], GIVER, GIVER] });
  let state: Record<string, unknown> = { queue: {}, finish: {} };
  const runs: Record<string, number> = {};
  const answer = (): object => ({ todayNum: 5, useNum: 0, ct: Date.now(), runs: { ...runs }, runsMax: 3, data: state });
  const { auto, calls, session } = world({
    self: { level: 60, currentHp: 100, finalHp: 100, money: 10_000_000 },
    takeQuest: (id: number) => { calls.push("take"); session.quests.set(id, { id, state: QuestState.done, npc: GIVER, steps: [] } as unknown as Progress); return Promise.resolve(); },
    finishQuest: (id: number) => { calls.push("finish"); session.quests.delete(id); session.done.add(id); session.things.set(PLACE, { id: PLACE, place: PLACE, template: ENTRY, equipment: false, count: 3 }); return Promise.resolve(); },
    ask: () => { if ("data" in state && Date.now() > (state.until as number)) state = { queue: {}, finish: { 2: 7 } }; return Promise.resolve(answer()); },
    sendFor: (_news: string, _note: string, call: string, id: number) => {
      calls.push(`${call} ${id}`);
      if (call === "autoTaskStart") { runs[id] = (runs[id] ?? 0) + 1; state = { data: { id, st: Date.now() }, queue: {}, finish: {}, until: Date.now() + 18 * 60_000 }; } else state = { queue: {}, finish: {} };
      return Promise.resolve(answer());
    },
  });
  auto.start({ ...settings, programs: ["dungeons"], dungeons: [2] });
  await vi.advanceTimersByTimeAsync(3 * 3_600_000);
  const run = ["autoTaskStart 2", "autoTaskGetAward 2"];
  expect(calls).toEqual(["take", "finish", ...run, ...run, ...run, "stand"]);
  expect(auto.log.join(" ")).toContain("đã đủ 3 lần hôm nay");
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
  const { auto, fight } = world({ handbook: () => Promise.resolve({ used, total: 16, each: 2, fought: { 900: { n: used } } }), fightHandbook: (id: number) => {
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
  const { auto } = world({ handbook: () => Promise.resolve({ used: 0, total: 16, each: 2, fought: {} }), fightHandbook: () => { asked += 1; return Promise.reject(new Error("Không được.")); } });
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

const NEVER = new Promise<never>(() => undefined);
test("a server that says nothing after a good order costs no time and no quest", async () => {
  const { auto, calls, keep } = world({ takeQuest: (id: number) => { calls.push("take"); setTimeout(() => keep(id, QuestState.taken, 0), 100); return NEVER; } });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(5000);
  expect(calls.slice(0, 2)).toEqual(["take", "fight"]);
  auto.stop();
});
test("hunting ends once the server counts the quest as done, though nobody told", async () => {
  let [kills, was] = [0, false];
  const { auto, calls, fight, session, keep } = world({ loadQuests: () => { if (session.quests.has(QUEST)) keep(QUEST, kills >= 2 ? QuestState.done : QuestState.taken, Math.min(kills, 2)); return Promise.resolve(); } });
  Object.defineProperty(fight, "fighting", { get: () => was, set: (on: boolean) => { if (was && !on) kills += 1; was = on; } });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toEqual(["take", "fight", "fight", "finish", "stand"]);
});
test("a thing that comes after its quest does not end the run", async () => {
  let looks = 0;
  const { auto, calls, session } = world({ takeQuest: (id: number) => {
    session.quests.set(id, { id, state: QuestState.taken, npc: GIVER, steps: [{ kind: Step.collect, target: 1, done: 0, need: 1 }] } as unknown as Progress);
    return NEVER;
  }, loadQuests: () => {
    const quest = session.quests.get(QUEST);
    if (quest && (looks += 1) >= 2) session.quests.set(QUEST, { ...quest, state: QuestState.done });
    return Promise.resolve();
  } });
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls).toContain("finish");
});
test("an answer that came too late is no failure when the quest was handed in all the same", async () => {
  let tries = 0;
  const { auto, session } = world({ finishQuest: (id: number) => { tries += 1; session.quests.delete(id); session.done.add(id); return NEVER; } });
  session.quests.set(QUEST, { id: QUEST, state: QuestState.done, npc: GIVER, steps: [] } as unknown as Progress);
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(60_000);
  expect([tries, auto.words]).toEqual([1, "Đã làm hết việc tự làm được. Nhiệm vụ còn lại cần tự tay làm."]);
});
test("after a defeat the run goes on from the safe place, but not for ever", async () => {
  const { auto, calls, fight, session } = world();
  let was = false;
  Object.defineProperty(fight, "fighting", { get: () => was, set: (on: boolean) => { if (was && !on) session.self = { ...session.self, currentHp: 0 }; was = on; } });
  session.loadQuests = () => { const quest = session.quests.get(QUEST); if (quest) session.quests.set(QUEST, { ...quest, state: QuestState.taken, steps: quest.steps.map((step) => ({ ...step, done: 0 })) }); return Promise.resolve(); };
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(300_000);
  expect(calls.filter((one) => one === "safe")).toHaveLength(5);
  expect([auto.state, auto.words]).toEqual(["off", "Thua 5 trận mà chưa trả thêm được nhiệm vụ nào, tự động đã dừng."]);
  expect(calls).not.toContain("ask revive");
});
test("a player who chose automatic fighting keeps it after the stop", async () => {
  const { auto, fight } = world();
  fight.keepsAuto = true;
  auto.start(settings);
  auto.stop();
  expect(fight.auto).toBe(true);
});
test("monsters of the air are hunted in flight", async () => {
  const { auto, calls, scene } = world();
  scene.fightsAloft = (map) => map === FIELD;
  scene.changeFlight = () => { calls.push("fly"); scene.flying = !scene.flying; };
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls.filter((call) => call !== "stand")).toEqual(["take", "fly", "fight", "fight", "finish"]);
});
test("somebody who cannot fly leaves the quest out", async () => {
  const { auto, calls, scene } = world();
  scene.fightsAloft = (map) => map === FIELD;
  auto.start(settings);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(calls).not.toContain("fight");
  expect(auto.log.some((line) => line.includes("chỉ gặp khi bay"))).toBe(true);
});

test("a material of the bag is handed to the guild while the points last", async () => {
  const pile = { id: 1, equipment: false, template: 22, color: 3, place: 2101, count: 2 };
  let points = 6;
  const { auto, calls, session } = world({ things: new Map([[1, pile]]), ask: () => Promise.resolve({ act: points }) });
  session.takeQuest = (id: number) => { calls.push("take"); session.quests.set(id, { id, state: QuestState.done, npc: GIVER, steps: [] } as unknown as Progress); return Promise.resolve(); };
  session.finishQuest = (id: number) => { calls.push("finish"); points -= 6; session.quests.delete(id); return Promise.resolve(); };
  auto.start({ ...settings, programs: ["exchange"] });
  await vi.advanceTimersByTimeAsync(120_000);
  expect(calls).toEqual(["take", "finish", "stand"]);
  expect(auto.state).toBe("off");
});

/** Tiêu Diêu Phù in the first place of the bag. */
const scrolls = (template: number, until?: number) => new Map([[1, { id: 1, equipment: false, template, color: 0, place: 2101, count: 5, ...(until === undefined ? {} : { until }) }]]);
async function wayOf(things: ReadonlyMap<number, unknown>, rides = true): Promise<{ readonly flights: number; readonly log: string }> {
  const all = data as { flights: readonly number[] };
  all.flights = [HOME, FIELD];
  let flights = 0;
  const made = world({ things, fly: (map: number) => { flights += 1; made.scene.mapId = map; return Promise.resolve({ success: true }); } });
  made.auto.start({ ...settings, rides });
  await vi.advanceTimersByTimeAsync(120_000);
  all.flights = [];
  expect(made.calls).toContain("finish");
  return { flights, log: made.auto.log.join("\n") };
}
test("with a scroll in the bag nobody walks to the next map", async () => {
  const { flights, log } = await wayOf(scrolls(1036));
  expect(flights).toBe(2);
  expect(log).toContain("Dùng Tiêu Diêu Phù đến Bãi nấm");
  expect(log).not.toContain("đi bộ");
});
test("a scroll with an end date and one for groups count too, an old one does not", async () => {
  expect((await wayOf(scrolls(1515, Date.now() + 3_600_000))).flights).toBe(2);
  expect((await wayOf(scrolls(2947))).flights).toBe(2);
  expect((await wayOf(scrolls(1515, Date.now() - 1))).flights).toBe(0);
});
test("a leader takes the whole group along, a player alone does not", async () => {
  const table = data as { flights: readonly number[] };
  for (const leads of [true, false]) {
    table.flights = [HOME, FIELD];
    const asked: boolean[] = [];
    const made = world({ things: scrolls(1036), fly: (map: number, group: boolean) => { asked.push(group); made.scene.mapId = map; return Promise.resolve({ success: true }); } });
    Object.assign(made.scene, { leads });
    made.auto.start({ ...settings, rides: true });
    await vi.advanceTimersByTimeAsync(120_000);
    table.flights = [];
    expect(asked).toEqual([leads, leads]);
  }
});
test("without a scroll the log says why it walks, and gold is never spent", async () => {
  const { flights, log } = await wayOf(new Map());
  expect(flights).toBe(0);
  expect(log).toContain("Trong túi không có Tiêu Diêu Phù, đi bộ đến Bãi nấm");
  expect((await wayOf(scrolls(1036), false)).flights).toBe(0);
});
test("the medicine of the assistant is only given during a run", () => {
  const { auto, fight } = world();
  const about = fight as typeof fight & { assistant?: unknown };
  auto.start(settings);
  expect(about.assistant).toEqual({ heal: 0.5 });
  auto.hold("Tạm dừng.");
  expect(about.assistant).toBeUndefined();
  auto.resume();
  expect(about.assistant).toEqual({ heal: 0.5 });
  auto.stop();
  expect(about.assistant).toBeUndefined();
});
