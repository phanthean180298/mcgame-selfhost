import { describe, expect, test, vi } from "vitest";
import { RefusedError } from "../src/net/connection.ts";
import { cameraFor, toMap } from "../src/world/camera.ts";
import { scatter } from "../src/world/scatter.ts";
import { World } from "../src/world/world.ts";
import { entered, HERO } from "./fakeServer.ts";

function visit(over = {}) {
  let now = 0;
  const moves: { at: number; x: number; y: number }[] = [];
  const port = {
    move: vi.fn(async (point: { x: number; y: number }): Promise<unknown> => moves.push({ at: now, ...point })),
    useGate: vi.fn(async (): Promise<unknown> => ({})),
    goSafe: vi.fn(async (): Promise<unknown> => ({})),
    onRefused: vi.fn(),
  };
  const world = new World(entered(over), port, () => now);
  const run = async (ms: number) => {
    for (const end = now + ms; now < end; now += 20) {
      world.tick();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { world, port, moves, run };
}

describe("walking", () => {
  test("sends points at least 600 ms apart, within the speed limit, ending on the exact target", async () => {
    const { world, moves, run } = visit();
    world.walkTo({ x: 1400.4, y: 500 });
    await run(5000);
    expect(moves.at(-1)).toMatchObject({ x: 1400, y: 500 });
    const path = [{ at: 0, x: 500, y: 500 }, ...moves];
    path.slice(1).forEach((move, index) => {
      const before = path[index]!;
      expect(move.at - before.at).toBeGreaterThanOrEqual(600);
      expect(Math.hypot(move.x - before.x, move.y - before.y)).toBeLessThanOrEqual(((move.at - before.at) / 1000) * 400 + 100);
    });
  });

  test("stays quiet while standing", async () => {
    const { moves, run } = visit();
    await run(3000);
    expect(moves).toHaveLength(0);
  });

  test("never leaves the map", async () => {
    const { world, run } = visit();
    world.walkTo({ x: -500, y: 9999 });
    await run(8000);
    expect(world.me.at).toEqual({ x: 0, y: 1499 });
  });

  test("goes back to the last accepted point after a refusal", async () => {
    const { world, port, run } = visit();
    port.move.mockRejectedValueOnce(new RefusedError("world.move", "in_battle"));
    world.walkTo({ x: 900, y: 500 });
    await run(640);
    expect(world.me.at).toEqual({ x: 500, y: 500 });
    expect(port.onRefused).toHaveBeenCalledWith("in_battle");
  });

  test("keeps going after too_fast without troubling the player", async () => {
    const { world, port, run } = visit();
    port.move.mockRejectedValueOnce(new RefusedError("world.move", "too_fast"));
    world.walkTo({ x: 900, y: 500 });
    await run(4000);
    expect(world.me.at).toEqual({ x: 900, y: 500 });
    expect(port.onRefused).not.toHaveBeenCalled();
  });

  test("does not run ahead of a server that has stopped answering", async () => {
    const { world, port, run } = visit();
    port.move.mockReturnValue(new Promise(() => undefined));
    world.walkTo({ x: 1900, y: 500 });
    await run(8000);
    expect(world.me.at.x).toBeLessThan(1120);
  });
});

describe("gates", () => {
  test("walks up to the gate, then passes it once", async () => {
    const { world, port, moves, run } = visit();
    world.passGate("g1");
    await run(4000);
    expect(port.useGate).toHaveBeenCalledTimes(1);
    expect(port.useGate).toHaveBeenCalledWith("g1");
    expect(Math.abs(1000 - moves.at(-1)!.x)).toBeLessThanOrEqual(180);
  });

  test("offers only a gate in reach", async () => {
    const { world, run } = visit();
    expect(world.gateInReach).toBeUndefined();
    world.walkTo({ x: 950, y: 500 });
    await run(3000);
    expect(world.gateInReach?.id).toBe("g1");
  });

  test("tries again after too_fast, and gives up on any other refusal", async () => {
    const { world, port, run } = visit();
    port.useGate.mockRejectedValueOnce(new RefusedError("world.use_gate", "too_fast"));
    port.useGate.mockRejectedValueOnce(new RefusedError("world.use_gate", "switched_off"));
    world.passGate("g1");
    await run(8000);
    expect(port.useGate).toHaveBeenCalledTimes(2);
    expect(port.onRefused).toHaveBeenCalledWith("switched_off");
  });
});

describe("standing still for the server", () => {
  test("nobody walks during a battle, and the first move after it waits its turn", async () => {
    const { world, moves, run } = visit();
    world.walkTo({ x: 1500, y: 500 });
    await run(700);
    world.hold();
    const { length } = moves;
    world.walkTo({ x: 100, y: 100 });
    await run(2000);
    expect(moves).toHaveLength(length);
    world.release();
    world.walkTo({ x: 100, y: 100 });
    await run(500);
    expect(moves).toHaveLength(length);
    await run(500);
    expect(moves).toHaveLength(length + 1);
  });

  test("going to safety is asked once, and the new place is taken from the server", async () => {
    const { world, port, moves, run } = visit();
    await Promise.all([world.goSafe(), world.goSafe()]);
    expect(port.goSafe).toHaveBeenCalledTimes(1);
    world.handle({ event: "world.actor_moved", data: { actorId: HERO.id, x: 50, y: 60, instant: true } });
    await run(1000);
    expect(world.me.at).toEqual({ x: 50, y: 60 });
    expect(moves).toHaveLength(0);
  });
});

describe("other people", () => {
  const move = (actorId: string, instant: boolean) =>
    ({ event: "world.actor_moved", data: { actorId, x: 900, y: 600, instant } }) as const;
  const teo = (world: World) => world.everyone.find((track) => track.actor.id === "2");

  test("walk smoothly, or appear at once when the move is instant", async () => {
    const { world, run } = visit();
    world.handle(move("2", false));
    await run(300);
    expect(teo(world)!.at.x).toBeGreaterThan(600);
    expect(teo(world)!.at.x).toBeLessThan(900);
    await run(900);
    expect(teo(world)!.at.x).toBe(900);
    const next = visit().world;
    next.handle(move("2", true));
    expect(teo(next)!.at.x).toBe(900);
  });

  test("come, are replaced, and go; unknown ids are ignored", () => {
    const { world } = visit();
    const actor = { ...HERO, id: "2", name: "Tí", body: "male" as const, x: 1, y: 1 };
    world.handle({ event: "world.actor_joined", data: { actor } });
    expect(world.otherCount).toBe(1);
    expect(teo(world)!.actor.name).toBe("Tí");
    world.handle(move("404", false));
    world.handle({ event: "world.actor_left", data: { actorId: "404" } });
    world.handle({ event: "world.actor_left", data: { actorId: "2" } });
    expect(world.otherCount).toBe(0);
  });

  test("a leader takes my character along without my client reporting it", async () => {
    const { world, moves, run } = visit();
    world.handle(move(HERO.id, false));
    await run(1500);
    expect(world.me.at).toEqual({ x: 900, y: 600 });
    expect(moves).toHaveLength(0);
  });
});

describe("camera and ground", () => {
  const screen = { width: 844, height: 390 };
  test("shows no more than a margin past the edge, and turns screen points back into map points", () => {
    const camera = cameraFor({ x: 0, y: 0 }, screen, { width: 5000, height: 5000 });
    expect(camera.offset.x).toBeCloseTo(40 * camera.scale);
    expect(camera.offset.y).toBeCloseTo(170 * camera.scale);
    const middle = cameraFor({ x: 2500, y: 2500 }, screen, { width: 5000, height: 5000 });
    expect(toMap({ x: 422, y: 195 }, middle)).toEqual({ x: expect.closeTo(2500), y: expect.closeTo(2500) });
  });
  test("centres a map smaller than the screen", () =>
    expect(cameraFor({ x: 0, y: 0 }, screen, { width: 100, height: 100 }).offset.x).toBeGreaterThan(300));
  test("the same map always gets the same ground, in bounds and capped", () => {
    const map = { width: 20000, height: 20000 };
    const items = scatter(7, map);
    expect(items).toEqual(scatter(7, map));
    expect(items.length).toBeLessThanOrEqual(500);
    expect(items.every(({ x, y }) => x >= 0 && y >= 0 && x <= map.width && y <= map.height)).toBe(true);
  });
});
