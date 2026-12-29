import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { anyEnemy, goalsOf, lackFor, mayAim, openingOf, scriptOf } from "../src/game/battle.ts";
import { menuOf, talkOf } from "../src/game/talk.ts";
import { CHANGES, lying, Places, thingsOf } from "../src/game/items.ts";
import { inOrder, PET_CHANGES, petsOf, skillPlaces } from "../src/game/pets.ts";
import { needLines, needsOf, nextOf, skillsOf, type Family } from "../src/game/skills.ts";
import { cutTo, resize } from "../tools/pack/sharp.ts";
import { coverSheet } from "../tools/pack/redrawn.ts";
import { shareOf } from "../tools/pack/small.ts";
import { wantsSmall } from "../src/world/pictures.ts";
import { costOf, NO_DRAFT, plan, spent } from "../src/game/hero.ts";
import { eventsOf, pageStart, shownEvents, withEvent } from "../src/game/events.ts";
import { mapsAround, nearest, progressOf, wayTo, type Ways } from "../src/game/quests.ts";
import { bestLine } from "../src/game/session.ts";
import { md5 } from "../src/net/md5.ts";
import { sheetOf } from "../src/world/look.ts";
import { facing, Ground } from "../src/world/ground.ts";
import { layOut } from "../tools/pack/sheet.ts";
import { pathOf } from "../tools/pack/names.ts";

function ground(width: number, height: number, blocked: (x: number, y: number) => boolean): Ground {
  const bits = new Uint8Array(Math.ceil((width * height) / 8));
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) if (!blocked(x, y)) bits[(y * width + x) >> 3]! |= 1 << ((y * width + x) & 7);
  return new Ground(bits, width, width, height);
}

test("md5 gives the same text as the system for lengths around a block edge", () => {
  for (const length of [0, 1, 54, 55, 56, 63, 64, 65, 200]) {
    const text = "ă".repeat(length % 7) + "a".repeat(length);
    expect(md5(text)).toBe(createHash("md5").update(text).digest("hex"));
  }
});
test("a picture number leads to the same file in the game and in the packer", () => {
  for (const code of ["2050070000005", "2060090100002", "2020040000001", "2060100000004"]) expect(`${sheetOf(code)}.swf`).toBe(pathOf(code));
  expect(sheetOf("-2")).toBeUndefined();
});
test("the quiet open line is chosen, never guild, auction or full ones", () => {
  const line = { clients: 0, max: 10, status: 10, auction: false, guild: false };
  expect(bestLine([{ ...line, id: 0, clients: 3 }, { ...line, id: 1, guild: true }, { ...line, id: 2, auction: true }, { ...line, id: 3, clients: 1 }, { ...line, id: 4, max: 0 }])?.id).toBe(3);
  expect(bestLine([{ ...line, id: 1, guild: true }])).toBeUndefined();
});
test("directions follow the original numbers", () => {
  const all = [[0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0], [-1, 1]] as const;
  expect(all.map(([x, y]) => facing(x, y))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(facing(0, 0, 5)).toBe(5);
});
describe("routes", () => {
  const wall = ground(400, 300, (x, y) => x >= 190 && x < 210 && y < 240);
  test("open ground gives one straight line", () => expect(wall.route([20, 20], [150, 90])).toEqual([[150, 90]]));
  test("somebody set down on a blocked spot steps off it and walks on", () => {
    const way = wall.route([192, 100], [20, 100]);
    expect(wall.free(...way[0]!)).toBe(true);
    expect(way[0]![0]).toBeLessThan(190);
    expect(way.at(-1)).toEqual([20, 100]);
  });
  test("a wall is walked around and never through", () => {
    const route = wall.route([50, 50], [350, 50]);
    expect(route.at(-1)).toEqual([350, 50]);
    [[50, 50] as const, ...route].reduce((from, to) => { expect(wall.clear(from, to)).toBe(true); return to; });
  });
  test("a blocked goal leads near to it", () => {
    const [x, y] = wall.route([50, 50], [200, 100]).at(-1)!;
    expect(wall.free(x, y)).toBe(true);
    expect(Math.hypot(x - 200, y - 100)).toBeLessThan(30);
  });
  test("a closed room gives an answer inside the room", () => {
    const room = ground(300, 300, (x, y) => Math.abs(Math.max(Math.abs(x - 150), Math.abs(y - 150)) - 60) < 8);
    for (const [x, y] of room.route([150, 150], [290, 290])) expect(Math.max(Math.abs(x - 150), Math.abs(y - 150))).toBeLessThan(60);
  });
});
test("packed pictures never overlap and stay on their sheet", () => {
  const sizes = Array.from({ length: 80 }, (_, index) => ({ width: 20 + ((index * 37) % 190), height: 15 + ((index * 53) % 230) }));
  const { spots, pages } = layOut(sizes, 512);
  sizes.forEach((size, one) => {
    const a = spots[one]!;
    expect(a.x + size.width).toBeLessThanOrEqual(pages[a.page]![0]);
    expect(a.y + size.height).toBeLessThanOrEqual(pages[a.page]![1]);
    sizes.slice(one + 1).forEach((other, rest) => {
      const b = spots[one + 1 + rest]!;
      expect(a.page !== b.page || a.x + size.width <= b.x || b.x + other.width <= a.x || a.y + size.height <= b.y || b.y + other.height <= a.y).toBe(true);
    });
  });
});

const fighter = (place: number, type: number, more: object = {}): object => ({ battleId: place, type, id: String(place), name: "x", resCode: "2060100000004", hp: 5, hpMax: 5, ...more });
describe("fights", () => {
  test("the opening keeps hero, pet and creature, and drops what is unknown", () => {
    const { fighters, guest } = openingOf({ guest: false, cList: { 0: fighter(0, 12, { bossFlag: "1" }), 10: fighter(10, 2), 15: fighter(15, 39, { cid: 10 }), 3: fighter(3, 99) } } as never);
    expect(fighters.map(({ kind, boss }) => `${kind}${boss ? "!" : ""}`)).toEqual(["creature!", "hero", "pet"]);
    expect(guest).toBe(false);
  });
  test("the end mark is told apart from the deeds before it", () => {
    const script = scriptOf([[{ sid: 10, tid: 0, bid: 3, delay: 400, sSObj: {}, tSObj: { hHp: 2 } }], [{ end: true, type: 0, result: 1 }]] as never);
    expect(script.ended).toBe(true);
    expect(script.rounds).toHaveLength(1);
    expect(script.rounds[0]![0]).toMatchObject({ from: 10, to: 0, act: 3, delay: 400, target: { hHp: 2 } });
  });
  test("skills aim only at whom their target type allows", () => {
    const all = openingOf({ cList: [fighter(0, 12, { bossFlag: 2 }), fighter(5, 12), fighter(10, 2), fighter(15, 39, { cid: 10 })] } as never).fighters.map((about) => ({ about, alive: true }));
    const aims = (target: number): readonly number[] => all.filter((other) => mayAim(target, all[2]!.about, other, false)).map(({ about }) => about.place);
    expect([1, 3, 4, 7, 8, 11].map(aims)).toEqual([[10], [15], [0, 5], [5], [10, 15], [0, 5, 10, 15]]);
  });
  test("one behind a comrade cannot strike by hand at one behind another, as in the original", () => {
    const all = openingOf({ cList: [fighter(0, 12), fighter(5, 12), fighter(1, 12), fighter(10, 2), fighter(15, 39, { cid: 10 })] } as never).fighters.map((about) => ({ about, alive: true }));
    const at = (place: number, field = all) => field.find(({ about }) => about.place === place)!.about;
    const skill = { id: 1, name: "", icon: "", target: 4, mp: 0, sp: 0, level: 1 };
    const [hero, pet] = [at(10), at(15)];
    expect(goalsOf({ ...skill, close: true }, hero, all, false)).toEqual([5, 1]);
    expect(goalsOf({ ...skill, close: true }, pet, all, false)).toEqual([0, 5, 1]);
    expect(goalsOf(skill, hero, all, false)).toEqual([0, 5, 1]);
    const alone = all.map((one) => ({ ...one, alive: one.about.place !== 15 }));
    expect(goalsOf({ ...skill, close: true }, hero, alone, false)).toEqual([0, 5, 1]);
    const opened = all.map((one) => ({ ...one, alive: one.about.place !== 5 }));
    expect(goalsOf({ ...skill, close: true }, hero, opened, false)).toEqual([0, 1]);
    expect([anyEnemy(all, false, 10, true, () => 0), anyEnemy(all, false, 15, true, () => 0), anyEnemy(all, true, 0, true, () => 0)]).toEqual([5, 0, 15]);
  });
});

describe("talks", () => {
  test("quests to hand in come first and unknown states are dropped", () => {
    const { quests, npc } = talkOf({ npcId: 5, npcName: "A", npcType: 0, npcQuest: { state: 104, list: { 1: { id: 1, name: "mới", state: 102 }, 2: { id: 2, name: "đang", state: 103 }, 3: { id: 3, name: "xong", state: 104 }, 4: { id: 4, name: "lạ", state: 7 } } } });
    expect(npc).toBe(5);
    expect(quests.map(({ name }) => name)).toEqual(["xong", "đang", "mới"]);
  });
  test("rounds that may be taken are kept", () => {
    const about = { npcId: 5, npcName: "A", npcType: 0, npcQuest: { state: 0, list: {} } };
    expect(talkOf({ ...about, loopInfo: { flag: true, d: { 6: { canTake: true }, 4: { canTake: true }, 2: { canTake: false } } } }).loops).toEqual([4, 6]);
    expect(talkOf({ ...about, loopInfo: { flag: false } }).loops).toEqual([]);
  });
  test("menus lose their markup but keep their function names", () => {
    expect(menuOf([1, "B", "Giờ:<br><font color=\"#F00\">14:00</font>", [{ label: "<b>Vào</b>", func: "fishing_enter" }]])).toEqual({ npc: 1, name: "B", words: "Giờ:\n14:00", choices: [{ label: "Vào", func: "fishing_enter" }] });
  });
});
describe("quests", () => {
  const ways: Ways = { 1: [[10, 2, 0, 0, 0], [11, 3, 0, 0, 1]], 2: [[20, 4, 0, 0, 0], [21, 1, 0, 0, 0]], 3: [[30, 5, 0, 0, 0]], 5: [[50, 4, 0, 0, 0]] };
  test("the way with the fewest maps is taken, and circles end", () => {
    expect(wayTo(ways, 1, 4)).toEqual({ way: ways[1]![0], maps: 2 });
    expect(wayTo(ways, 1, 5)).toEqual({ way: ways[1]![1], maps: 2 });
    expect(wayTo(ways, 4, 1)).toBeUndefined();
    expect(nearest(ways, 1, [5, 2])).toBe(2);
    expect(nearest(ways, 4, [1])).toBeUndefined();
  });
  test("a new quest and a quest of the list read the same", () => {
    const about = { qid: 7, state: 103, fName: "A", pos: { map: 1, x: 2, y: 3, name: "M" }, data: { name: "Tên", finishNpc: "9" }, objectives: [{ type: 1, target: 5, current: 12, required: 10 }] };
    const wanted = { id: 7, name: "Tên", state: 103, npc: 9, npcName: "A", steps: [{ kind: 1, target: 5, done: 10, need: 10 }], spot: { map: 1, x: 2, y: 3 } };
    expect(progressOf({ ...about, qid: "7" })).toEqual(wanted);
    expect(progressOf({ ...about, qid: "7", st: 103, d: about })).toEqual(wanted);
  });
  test("the server's stand-in place is not taken for a real one", () => expect(progressOf({ qid: 7, pos: { map: 1, x: 1000, y: 1000 } }).spot).toBeUndefined());
});
describe("event buttons", () => {
  const all = eventsOf([{ id: 3, flag: true, sortType: 9 }, { id: 1, flag: 50, type: 2, sortType: 2 }, { id: 2, flag: false }, { id: 4, type: 4, flag: true }]);
  test("only open ones show, in the order of the server", () => {
    expect(shownEvents(all, 60, 0)).toEqual([1, 3]);
    expect(shownEvents(all, 10, 5)).toEqual([4, 3]);
    expect(shownEvents(withEvent(all, eventsOf([{ id: 3, flag: 0 }])[0]!), 60, 0)).toEqual([1]);
  });
  test("pages move by one row and never past the end", () => {
    expect(pageStart(0, 16, 8, 2)).toEqual({ page: 0, pages: 1, start: 0 });
    expect(pageStart(9, 30, 8, 2)).toEqual({ page: 2, pages: 3, start: 16 });
  });
});
describe("own things", () => {
  const all = thingsOf({ 5: { id: 5, type: 18, tid: 9, sid: 1, stackNum: 1, color: 2, mainProp1: 1, mainPropNum1: 40, prop1: 0, propNum1: 0 }, 6: { id: 6, type: 28, tid: 22, sid: 2101, stackNum: 3 } });
  const placeOf = (things: typeof all): readonly number[] => [...things.values()].map(({ place }) => place);
  test("worn things are read with their numbers", () => {
    const worn = lying(all, Places.worn).get(1)!;
    expect([worn.id, worn.equipment, worn.color, worn.bonuses]).toEqual([5, true, 2, [[1, 40]]]);
    expect(lying(all, Places.bag).size).toBe(1);
  });
  test("the messages of the server move, count and remove", () => {
    expect(placeOf(CHANGES.onMoveItem!(all, 1, 2102, 5))).toEqual([2102, 2101]);
    expect(placeOf(CHANGES.onSwapItem!(all, 1, 2101))).toEqual([2101, 1]);
    expect(placeOf(CHANGES.onItemSort!(all, [{ oldId: 1, newId: 2101, stackNum: 1 }, { oldId: 2101, newId: 1, stackNum: 2 }]))).toEqual([2101, 1]);
    expect(CHANGES.onStackItemInto!(all, 1, 2101, 5, 6, 4)).toEqual(new Map([[6, { ...all.get(6)!, count: 4 }]]));
    expect(CHANGES.onDelCharactorSlot!(all, 5).size).toBe(1);
    expect(CHANGES.onUpChaSlotStackNum!(all, 77, 4)).toEqual(all);
  });
});
describe("points to give out", () => {
  test("a plan never uses more points than there are", () => {
    const one = plan(NO_DRAFT, "Strength", 1, 1);
    expect(spent(one)).toBe(1);
    expect(plan(one, "Energy", 1, 1)).toBe(one);
    expect(plan(NO_DRAFT, "Energy", -1, 5)).toBe(NO_DRAFT);
  });
  test("the last level costs nothing", () => { expect(costOf([1, 73, 358], 2)).toBe(285); expect(costOf([1, 73, 358], 3)).toBeUndefined(); });
});
describe("pets", () => {
  const all = petsOf({ 7: { id: 7, level: 3, state: 3, skill1: 12, skill2: 0, property: { finalHp: 9, lastPoint: 2 } }, 8: { id: 8, data: { level: 1, state: 1 } } });
  test("the fighting pet stands first, wrapped or not", () => expect(inOrder(all).map(({ id }) => id)).toEqual([8, 7]));
  test("closed, empty and filled skill places differ", () => expect(skillPlaces(all.get(7)!).slice(0, 3)).toEqual([12, 0, -1]));
  test("updates come as one value, as a whole pet or as numbers", () => {
    expect(PET_CHANGES.onUpdatePet!(all, 7, "level", "4").get(7)!.level).toBe("4");
    expect(PET_CHANGES.onUpdatePet!(all, { id: 7, data: { level: 5 } }).get(7)!.level).toBe(5);
    expect(PET_CHANGES.onRefreshPetProp!(all, { id: 7, s: { finalHp: 10 } }).get(7)!.property).toEqual({ finalHp: 10, lastPoint: 2 });
    expect(PET_CHANGES.onDelPet!(all, 7).size).toBe(1);
    expect(PET_CHANGES.onUpdatePet!(all, 99, "level", 1)).toBe(all);
  });
});
describe("skills", () => {
  const family = (id: number, from: number, level: number, rank = 0): Family => [from, 0, [[id, level, 0, 0, 0, rank, ""], [id + 1, level + 5, 10, 20, 0, rank, ""]]];
  const book = [family(10, 0, 5), family(20, 0, 1), family(30, 0, 99), family(40, 5, 1), family(50, 0, 1, 10)];
  const self = { level: 9, expSkill: 10, money: 0, moneyBind: 20 };
  test("skills stand by the level they ask for, and those out of reach are left out", () => {
    const all = skillsOf(book, [{ id: 11 }], self);
    expect(all.map(({ family: [, , steps], at }) => [steps[0]![0], at])).toEqual([[20, -1], [10, 1]]);
    expect(nextOf(all[1]!)).toBeUndefined();
  });
  test("an artifact skill shows once learned", () => expect(skillsOf(book, [{ id: 40 }], self).find(({ family }) => family[0] === 5)?.at).toBe(0));
  test("the tip of the button tells the book for a new skill, and the level before for a known one", () => {
    const [fresh, known] = skillsOf(book, [{ id: 10 }], self);
    expect(needLines(fresh!, "Chém", nextOf(fresh!)!, self, { name: "Sách Chém", met: false }).map(({ words, met }) => [words, met])).toEqual([["Sách kỹ năng cần: Sách Chém", false], ["Cấp độ nhân vật cần: 1", true], ["Kinh nghiệm thăng cấp cần: 0", true], ["Tiền thăng cấp cần: 0", true], ["Cấp độ nghề cần: Kiến Tập", true]]);
    expect(needLines(known!, "Chém", nextOf(known!)!, self)[0]).toEqual({ words: "Kỹ năng cần: Chém cấp 1", met: true });
  });
  test("locked money pays too, and a missing level is told", () =>
    expect(needsOf(book[0]![2][1]!, self).map(({ name, met }) => [name, met])).toEqual([["Cấp nhân vật", false], ["Kinh nghiệm", true], ["Tiền", true]]));
});
test("a picture with other dots is still shown as large as before", () => {
  const read = { rate: 1, foot: undefined, head: undefined, parts: {}, pictures: [{ id: 5, width: 10, height: 20, url: "" }], frames: [[[5, 1, 0, 0, 1, 3, 4, 1] as const]] };
  const { pictures, frames } = resize(read, new Map([[5, { width: 20, height: 80 }]]));
  expect([pictures[0]!.width, frames[0]![0]]).toEqual([20, [5, 0.5, 0, 0, 0.25, 3, 4, 1]]);
});
describe("lighter pictures", () => {
  test("a small picture keeps its dots, a long or heavy one loses some", () => {
    expect(shareOf(2000, 1000, 2_000_000, 8_000_000)).toBe(1);
    expect(shareOf(6200, 1000, 6_200_000, 8_000_000)).toBe(0.625);
    expect(shareOf(4000, 8000, 32_000_000, 8_000_000)).toBe(0.5);
  });
  test("phones, little memory and slow networks get them, a computer does not", () => {
    const computer = { coarse: false, shortSide: 900 };
    expect(wantsSmall(computer)).toBe(false);
    expect(wantsSmall({ coarse: true, shortSide: 390 })).toBe(true);
    expect(wantsSmall({ coarse: true, shortSide: 820 })).toBe(false);
    expect(wantsSmall({ ...computer, memory: 4 })).toBe(true);
    expect(wantsSmall({ ...computer, connection: { effectiveType: "3g" } })).toBe(true);
  });
});
test("cutting empty borders moves the frame by the same way", () => {
  const read = { rate: 1, foot: undefined, head: undefined, parts: {}, pictures: [{ id: 5, width: 10, height: 20, url: "" }], frames: [[[5, 2, 0, 0, 3, 1, 1, 1] as const]] };
  const { pictures, frames } = cutTo(read, new Map([[5, [4, 6, 3, 3]]]));
  expect([pictures[0]!.width, pictures[0]!.whole, frames[0]![0]]).toEqual([3, [10, 20], [5, 2, 0, 0, 3, 9, 19, 1]]);
});
test("maps on foot are listed once, the nearest first", () =>
  expect(mapsAround({ 1: [[9, 2, 0, 0, 0], [8, 3, 0, 0, 0]], 2: [[7, 1, 0, 0, 0], [6, 4, 0, 0, 0]], 3: [[5, 4, 0, 0, 0]] }, 1)).toEqual([{ map: 2, maps: 1 }, { map: 3, maps: 1 }, { map: 4, maps: 2 }]));
test("a way around a long wall is found, also through a gap narrower than the coarse net", () => {
  const [wide, high] = [400, 400];
  const bits = new Uint8Array((wide * high) / 8).fill(255);
  const block = (x: number, y: number): void => { const at = y * wide + x; bits[at >> 3]! &= ~(1 << (at & 7)); };
  for (let y = 0; y < high; y += 1) for (let x = 190; x < 210; x += 1) if (y < 351 || y > 357) block(x, y);
  const ground = new Ground(bits, wide, wide, high);
  expect(ground.route([20, 20], [380, 20]).at(-1)).toEqual([380, 20]);
});

test("a skill of a magic weapon needs its points", () => {
  const skill = { mp: 0, sp: 80 };
  expect(lackFor(skill, { mp: 0, sp: 80 })).toBeUndefined();
  expect(lackFor(skill, { mp: 0, sp: 79 })).toContain("SP");
  expect(lackFor({ mp: 5, sp: 0 }, { mp: 4, sp: 0 })).toContain("mana");
  expect(openingOf({ cList: [{ type: 2, battleId: 15, hpMax: 9, sp: "80", spMax: 150 }] }).fighters[0]).toMatchObject({ sp: 80, spMax: 150 });
});

test("a redrawn cover lies at the same place on a computer and on a phone", () => {
  const cover = { k: "020013-1", x: 100, y: 50, w: 160, h: 320 };
  const corner = (dots: number): readonly number[] => { const { pictures: [[, , , w, h] = [0, 0, 0, 0, 0]], frames: [[[, a, , , d, x, y] = [0, 0, 0, 0, 0, 0, 0, 0]] = []] } = coverSheet(cover, { x: 90, y: 60 }, dots); return [x, y, x + a * w, y + d * h]; };
  expect(corner(1.6)).toEqual([10, -10, 110, 190]);
  expect(corner(1)).toEqual([10, -10, 110, 190]);
});
