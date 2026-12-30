/** Phan, 30 Dec: on a change of map the old one flashed up at the places of the new one. */
import { beforeEach, expect, test, vi } from "vitest";

vi.stubGlobal("addEventListener", () => undefined);
const { Scene } = await import("../src/world/scene.ts");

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
test("another place on the same map keeps the map on the screen", () => {
  const { scene, inside } = sceneOn(1);
  scene.enter(1, 5, 5);
  expect(inside.world.visible).toBe(true);
});
test("back on the map that is still drawn it shows again", () => {
  const { scene, inside } = sceneOn(1);
  scene.enter(2, 5, 5);
  scene.enter(1, 5, 5);
  expect(inside.world.visible).toBe(true);
});
