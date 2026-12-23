import { describe, expect, test, vi } from "vitest";
import type { BattleRewards } from "@protocol";
import { Battle } from "../src/battle/battle.ts";
import { LostError, RefusedError } from "../src/net/connection.ts";
import { battleRound, battleStart, fighter, ME, step } from "./fakeServer.ts";

const REWARDS: BattleRewards = { exp: 5, money: 1, leveledUp: false, items: [] };

function begin(over = {}) {
  let now = 0;
  const port = {
    act: vi.fn(async (): Promise<unknown> => ({})),
    finish: vi.fn(async () => REWARDS),
    onRefused: vi.fn(),
    onReleased: vi.fn(),
  };
  const battle = new Battle(battleStart(over), port, () => now);
  const run = async (ms: number) => {
    for (const end = now + ms; now < end; now += 50) {
      battle.tick();
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { battle, port, run };
}
const hpAt = (battle: Battle, place: number) => battle.fighters.find((one) => one.place === place)?.hp;

describe("orders", () => {
  test("only one order per round", async () => {
    const { battle, port } = begin();
    await Promise.all([battle.attack(), battle.defend()]);
    expect(port.act).toHaveBeenCalledTimes(1);
    expect(port.act).toHaveBeenCalledWith({ action: "attack", target: 0, skillId: 0, itemId: "" });
  });

  test.each([
    ["enemy", 3], ["all_enemies", 3], ["self", 12], ["ally", 12], ["all_allies", 12], ["other", 3],
  ] as const)("a skill for %s goes to place %i", async (target, place) => {
    const { battle, port } = begin();
    battle.aim(3);
    await battle.useSkill({ id: 8, level: 1, mpCost: 1, target });
    expect(port.act).toHaveBeenCalledWith({ action: "skill", target: place, skillId: 8, itemId: "" });
  });

  test("aims at the next enemy standing when the chosen one is down", () => {
    const { battle } = begin({ fighters: [fighter({ hp: 0 }), fighter({ place: 3 }), ME] });
    battle.aim(0);
    expect(battle.enemyTarget).toBe(3);
  });

  test("a refused order gives the choice back", async () => {
    const { battle, port } = begin();
    port.act.mockRejectedValueOnce(new RefusedError("battle.act", "not_enough_mp"));
    await battle.useSkill({ id: 8, level: 1, mpCost: 1, target: "self" });
    expect(battle.phase).toBe("choosing");
    expect(port.onRefused).toHaveBeenCalledWith("not_enough_mp");
  });

  test("a battle the server has dropped ends without a summary of gains", async () => {
    const { battle, port } = begin();
    port.act.mockRejectedValueOnce(new RefusedError("battle.act", "not_in_battle"));
    port.finish.mockRejectedValueOnce(new RefusedError("battle.finish", "not_in_battle"));
    await battle.attack();
    expect(battle.phase).toBe("done");
    expect(battle.rewards).toBeUndefined();
    expect(port.onReleased).toHaveBeenCalledTimes(1);
  });

  test("a lost connection leaves the battle for the reconnect to replace", async () => {
    const { battle, port } = begin();
    port.act.mockRejectedValueOnce(new LostError());
    await battle.attack();
    expect(battle.phase).toBe("waiting");
    expect(port.onRefused).not.toHaveBeenCalled();
  });
});

describe("rounds", () => {
  test("are shown step by step, then the server's numbers win", async () => {
    const { battle, run } = begin();
    battle.receive(battleRound({
      steps: [step({ targetHp: 44 }), step({ missed: true, targetHp: 0 }), step({ kind: "defeated", place: 3, target: 3 })],
      fighters: [fighter({ hp: 41 }), fighter({ place: 3, hp: 0 }), ME],
    }));
    expect(battle.phase).toBe("playing");
    await run(100);
    expect(hpAt(battle, 0)).toBe(44);
    await run(650);
    expect(hpAt(battle, 0)).toBe(44);
    expect(hpAt(battle, 3)).toBe(50);
    await run(650);
    expect(hpAt(battle, 3)).toBe(0);
    await run(1200);
    expect(hpAt(battle, 0)).toBe(41);
    expect(battle.phase).toBe("choosing");
    expect(battle.secondsLeft).toBeGreaterThan(25);
  });

  test("a round that comes on its own is shown too, and a second one waits its turn", async () => {
    const { battle, run } = begin();
    battle.receive(battleRound());
    battle.receive(battleRound({ round: 2, fighters: [fighter({ hp: 7 }), ME] }));
    await run(1300);
    expect(battle.phase).toBe("playing");
    await run(1300);
    expect(hpAt(battle, 0)).toBe(7);
  });

  test("the last one is shown in full before the rewards are asked for", async () => {
    const { battle, port, run } = begin();
    battle.receive(battleRound({ ended: true, outcome: "won" }));
    await run(500);
    expect(port.finish).not.toHaveBeenCalled();
    await run(1500);
    expect(battle).toMatchObject({ phase: "done", outcome: "won", rewards: REWARDS });
    expect(port.onReleased).toHaveBeenCalledTimes(1);
  });

  test("a very long round stays under ten seconds", async () => {
    const { battle, run } = begin();
    battle.receive(battleRound({ steps: Array.from({ length: 60 }, () => step({})) }));
    await run(10_000);
    expect(battle.phase).toBe("choosing");
  });
});
