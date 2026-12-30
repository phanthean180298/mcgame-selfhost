/** Phan, 30 Dec: on a change of map the old one flashed up at the places of the new one. */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

vi.stubGlobal("addEventListener", () => undefined);
/** A sheet that never comes. */
vi.mock("../src/world/pictures.ts", async (original) => ({ ...(await original<object>()), sheetFile: () => new Promise(() => undefined) }));
const { Scene } = await import("../src/world/scene.ts");
const { Arrival, fetchAgain } = await import("../src/world/arrival.ts");
const { loadSheet } = await import("../src/world/sheet.ts");

const files: { url: string; answer: (value: unknown) => void }[] = [];
function sceneOn(id: number) {
  const scene = new Scene();
  const waits: boolean[] = [];
  scene.onWait = (one) => { waits.push(one); };
  const inside = scene as unknown as { map: object; world: { visible: boolean }; high: { visible: boolean }; showWorld(): void; arena: object | undefined };
  inside.map = { id, name: "", width: 10, height: 10, things: [] };
  return { scene, waits, inside };
}
beforeEach(() => {
  files.length = 0;
  vi.stubGlobal("fetch", (url: string) => new Promise((answer) => { files.push({ url, answer }); }));
});

test("the old map is gone from the moment the change begins, and stays away while the files load", async () => {
  const { scene, waits, inside } = sceneOn(1);
  scene.enter(2, 5, 5);
  expect(inside.world.visible).toBe(false);
  expect(inside.high.visible).toBe(false);
  expect(waits).toEqual([true]);
  expect(files[0]!.url).toBe("/art/maps/2.json");
});
test("a fight that ends while the map loads does not bring the old one back", () => {
  const { scene, inside } = sceneOn(1);
  scene.enter(2, 5, 5);
  scene.closeArena(false);
  expect(inside.world.visible).toBe(false);
  expect(inside.high.visible).toBe(false);
});
test("the loading screen comes for another place on the same map too, and a change of the channel", () => {
  const { scene, waits } = sceneOn(1);
  scene.enter(1, 5, 5);
  expect(waits).toEqual([true]);
});
test("the last round of a fight is not covered: the loading screen comes when the fight closes", () => {
  const { scene, waits, inside } = sceneOn(1);
  inside.arena = { close: () => undefined };
  scene.enter(2, 5, 5);
  expect(waits).toEqual([]);
  expect(inside.world.visible).toBe(true);
  scene.closeArena(false);
  expect(waits).toEqual([true]);
  expect(inside.world.visible).toBe(false);
});

describe("what a new map waits for", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const watched = (arrival: InstanceType<typeof Arrival>) => { const seen = { done: false }; void arrival.done().then(() => { seen.done = true; }); return seen; };

  test("people, NPCs and monsters all have to be told of", async () => {
    const arrival = new Arrival();
    const seen = watched(arrival);
    arrival.came("people");
    arrival.came("npcs");
    await vi.advanceTimersByTimeAsync(500);
    expect(seen.done).toBe(false);
    arrival.came("bosses");
    await vi.advanceTimersByTimeAsync(500);
    expect(seen.done).toBe(true);
  });
  test("a picture on its way is waited for, but not for ever", async () => {
    const arrival = new Arrival();
    void loadSheet("creature/never").catch(() => undefined);
    const seen = watched(arrival);
    for (const list of ["people", "npcs", "bosses"] as const) arrival.came(list);
    await vi.advanceTimersByTimeAsync(5000);
    expect(seen.done).toBe(false);
    await vi.advanceTimersByTimeAsync(5100);
    expect(seen.done).toBe(true);
  });
  test("a picture that hangs since the map before holds nothing up", async () => {
    void loadSheet("creature/stuck").catch(() => undefined);
    const arrival = new Arrival();
    const seen = watched(arrival);
    for (const list of ["people", "npcs", "bosses"] as const) arrival.came(list);
    await vi.advanceTimersByTimeAsync(500);
    expect(seen.done).toBe(true);
  });
  test("a fight that begins opens the map at once", async () => {
    const arrival = new Arrival();
    const seen = watched(arrival);
    arrival.hurry();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen.done).toBe(true);
  });
  test("a file the network drops is asked for again, a file that is not there is not", async () => {
    let asked = 0;
    vi.stubGlobal("fetch", async () => { asked += 1; if (asked === 1) throw new TypeError("Failed to fetch"); return { ok: true, status: 200 }; });
    const answer = fetchAgain("/art/maps/2.json");
    await vi.advanceTimersByTimeAsync(1000);
    expect((await answer).ok).toBe(true);
    expect(asked).toBe(2);
    vi.stubGlobal("fetch", async () => { asked += 1; return { ok: false, status: 404 }; });
    expect((await fetchAgain("/art/maps/9.json")).status).toBe(404);
    expect(asked).toBe(3);
  });
});
