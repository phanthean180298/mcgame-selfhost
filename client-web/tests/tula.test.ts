import { describe, expect, it } from "vitest";
import { goalOf, marchedOf, standingOf, unitOf, unitsIn, type TulaData } from "../src/game/tula.ts";

const row = (x: number): readonly (readonly [number, number])[] => Array.from({ length: 15 }, (_, index) => [x, index] as const);
const data: TulaData = {
  kinds: { 2146: { name: "Bộ Binh", look: "1" }, 2145: { name: "Tháp", look: "2" } }, soldiers: { 1: row(130), 2: row(490) }, towers: { 1: row(255), 2: row(355) },
  centers: { 1: [[85, 40], [85, 150], [85, 265]], 2: [[525, 40], [525, 150], [525, 265]] }, grounds: { 1: row(30), 2: row(595) }, fighting: {}, rules: "", pictures: ["", "", ""],
};
const soldier = { index: 7, npcId: 2146, group: 1, lineId: 2, pIndex: 3, hp: 500, maxhp: 1000, isDead: false, inBattle: false, inAttack: false, speed: -4, moveTime: 10_000, startMoveTime: 1000 };

describe("the battlefield of Tula", () => {
  it("puts a soldier on its lane and sends it to the castle of the other side", () => {
    const unit = unitOf(soldier, "soldier", data)!;
    expect(unit.at).toEqual([1300, 80]);
    expect(unit.pace).toBe(40);
    expect(goalOf(unit, data)).toEqual([5250, 1500]);
  });
  it("counts the way walked since the last stop, and none while it fights", () => {
    const unit = unitOf(soldier, "soldier", data)!;
    expect(marchedOf(soldier, unit, 6000, data)).toEqual([1900, 80]);
    expect(marchedOf(soldier, { ...unit, isBusy: true }, 6000, data)).toEqual([1700, 80]);
    expect(marchedOf(soldier, unit, 9_000_000, data)).toEqual([5250, 80]);
  });
  it("marches the other side to the left", () => {
    const other = { ...soldier, group: 2 };
    expect(marchedOf(other, unitOf(other, "soldier", data)!, 6000, data)).toEqual([4300, 80]);
  });
  it("finds buildings under their lanes and leaves out unknown kinds", () => {
    const tower = { index: 9, npcId: 2145, group: 1, lineId: 1, pIndex: 1, hp: 1, maxhp: 2 };
    expect(unitsIn({ towersA: { 1: { 0: { ...tower, npcId: 1 }, 1: tower } } }, "tower", data).map(([unit]) => unit.id)).toEqual([9]);
  });
  it("reads points, life and ranks of the window", () => {
    const news = standingOf({ score: 3, battle: { scoreA: 5, scoreB: 6, HPA: -2, HPB: 10.7 }, tower: { A10: { now: 1, max: 3 } }, npc: { lvlA: 2, lvlB: 0 }, rank: { 3: [{ rank: 0, name: "A", group: "Liên quân", score: 3, pvp: 1 }] } });
    expect(news.hosts[0]).toMatchObject({ score: 5, hp: 0, level: 2 });
    expect(news.hosts[0].towers[0]).toEqual([33, 0]);
    expect(news.hosts[1].hp).toBe(10);
    expect(news.ranks?.[3]?.[0]?.rank).toBe(1);
    expect(news.ranks?.[4]).toEqual([]);
  });
});
