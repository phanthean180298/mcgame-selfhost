import { afterEach, describe, expect, it, vi } from "vitest";
import type { Fighter } from "../src/game/battle.ts";

vi.stubGlobal("document", { createElement: () => ({ getContext: () => null, style: {} }), baseURI: "http://localhost/" });
vi.stubGlobal("navigator", { userAgent: "" });
const { FighterView } = await import("../src/world/fighter.ts");
const { FALLEN, STAND } = await import("../src/world/actor.ts");

const one = (kind: Fighter["kind"]): InstanceType<typeof FighterView> => new FighterView({ id: "1", place: 10, kind, name: "A", look: "", hp: 100, mp: 1, sp: 1, hpMax: 100, mpMax: 1, spMax: 1, level: 1 } as unknown as Fighter, [100, 100], 5, () => undefined, true);
const pose = (view: object): number => (view as { action: number }).action;
const say = (): void => undefined;
const views: InstanceType<typeof FighterView>[] = [];
afterEach(() => { for (const view of views.splice(0)) view.destroy({ children: true }); });

describe.each(["hero", "pet", "creature"] as const)("a %s without life", (kind) => {
  const killed = (): InstanceType<typeof FighterView> => {
    const view = one(kind);
    views.push(view);
    view.hp = 0;
    void view.play(FALLEN);
    return view;
  };
  it("stays on the ground when the server turns it back to its side", () => {
    const view = killed();
    view.stand();
    expect(pose(view)).toBe(FALLEN);
  });
  it("comes home lying after it died beside the enemy", async () => {
    const view = killed();
    view.position.set(400, 300);
    const home = view.runTo(...view.home, 1000);
    for (let step = 0; step < 60; step += 1) view.update(0.05);
    await home;
    expect([view.x, view.y, pose(view)]).toEqual([100, 100, FALLEN]);
  });
  it("lies down before the next orders when no deed told its death", () => {
    const view = one(kind);
    views.push(view);
    view.hp = 0;
    view.layDown();
    expect(pose(view)).toBe(FALLEN);
  });
  it("gets up when it is given life again", () => {
    const view = killed();
    view.tell({ uHp: 50 }, say, undefined);
    view.stand();
    expect(pose(view)).toBe(STAND);
  });
});
