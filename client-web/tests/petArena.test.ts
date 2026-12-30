import { expect, test } from "vitest";
import { chestWords, CHESTS, clashes, groupAt, PetArena, placesAt, priceOfFight, priceOfWait, teamFor, teamOf, WILD_ARENA } from "../src/game/petArena.ts";
import type { Pet } from "../src/game/pets.ts";
import type { Session } from "../src/game/session.ts";
import type { Value } from "../src/net/channel.ts";

test("opens as many places as the level allows", () => {
  expect([35, 75, 95, 115, 160].map((level) => placesAt(level).length)).toEqual([2, 3, 4, 5, 5]);
  expect(placesAt(35)).toEqual([6, 5]);
});
test("keeps a team as the server does, each kind of pet once", () => {
  const team = teamOf({ 5: { pid: 7 }, 6: { pid: 0 } });
  expect([...team].map(([place, { pet }]) => [place, pet])).toEqual([[5, 7]]);
  expect(teamFor(team)).toEqual({ 5: { pid: 7, pos: 5, cmdList: [] } });
  const [one, same, other] = [{ id: 7, creatureData: { id: 3 } }, { id: 8, creatureData: { id: 3 } }, { id: 9, creatureData: { id: 4 } }] as unknown as Pet[];
  const pets = new Map([[7, one!], [8, same!], [9, other!]]);
  expect([clashes(team, pets, 6, same!), clashes(team, pets, 6, other!), clashes(team, pets, 5, same!)]).toEqual([true, false, false]);
});
test("shows an own fight again only when that is wanted", () => {
  const [heard, sent] = [new Map<string, (...parts: Value[]) => void>(), [] as Value[][]];
  const arena = new PetArena({ me: "1", listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), sendOnly: (...parts: Value[]) => sent.push(parts) } as unknown as Session);
  const fought = heard.get("onPetArenaFight")!;
  fought({ guest: false, bid: 11, result: 1 });
  arena.isShown = true;
  fought({ guest: true, bid: 12, result: 1 });
  fought({ guest: false, bid: 13, result: 1 });
  expect(sent).toEqual([["replayPetFight", 13]]);
});
test("asks the prices of the original", () => {
  expect([priceOfFight(20), priceOfFight(21), priceOfWait(600), priceOfWait(1)]).toEqual([5, 10, 20, 1]);
  expect(chestWords(5, CHESTS[3])).toContain("từ 1 đến 10");
});
test("shows itself among its rivals and remembers a fight", () => {
  const heard = new Map<string, (...parts: Value[]) => void>();
  const arena = new PetArena({ me: "1", listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act) } as unknown as Session);
  heard.get("onGetEnemies")!([{ cid: 2, rank: 0, tName: "A", name: "[90]B", win: 1, total: 3 }, { cid: 1, rank: 1, tName: "C", name: "[90]D", win: 0, total: 0, today: 2, max: 20, cd: 0, lrank: -1, rid: 1, maxCombo: 3 }]);
  expect([arena.hasEntered, arena.own.rank, arena.own.today, arena.rivals[0]!.rate, arena.rivals[1]!.rate]).toEqual([true, 2, 2, "34%", "0"]);
  heard.get("onPetArenaFight")!({ guest: false, g_cid: 2, g_name: "B", result: 1, pnt: 0, today: 3, cd: Date.now() + 9_000_000, maxCombo: 4 });
  expect([arena.own.today, arena.log[0]!.words, arena.waitLeft() <= 600, arena.waitLeft() > 590]).toEqual([3, " thành công, nhận 0 điểm", true, true]);
  arena.note("Chỉ 10 cơ hội");
  expect(arena.log.at(-1)).toMatchObject({ name: "", words: "Chỉ 10 cơ hội" });
});
test("the arena of ordinary pets keeps its own calls and lets in only the pets the server names", async () => {
  const [heard, sent] = [new Map<string, (...parts: Value[]) => void>(), [] as Value[][]];
  const askFor = (answer: string, call: string): Promise<Value> => { sent.push([answer, call]); return Promise.resolve({ conf1: { 5: { pid: 7 } }, pets: [7, 9] }); };
  const arena = new PetArena({ me: "1", askFor, listen: (call: string, act: (...parts: Value[]) => void) => heard.set(call, act), sendOnly: (...parts: Value[]) => sent.push(parts) } as unknown as Session, WILD_ARENA);
  expect([...heard.keys()]).toEqual(["onGetEnemiesWild", "onPetArenaFightWild", "addArenaNumWild"]);
  arena.takeAward();
  expect((await arena.team()).get(5)?.pet).toBe(7);
  expect([arena.fits?.has(9), arena.fits?.has(8)]).toEqual([true, false]);
  expect(sent).toEqual([["getPetRankAwardWild"], ["onGetPetConfWild", "getPetArenaConfWild"]]);
  arena.isShown = true;
  heard.get("onPetArenaFightWild")!({ guest: false, bid: 13, result: 1 });
  expect(sent.at(-1)).toEqual(["replayPetFight", 13]);
});
test("knows the group of a level", () => {
  expect([35, 74, 75, 114, 115, 135, 160].map(groupAt)).toEqual([0, 0, 1, 2, 3, 4, 5]);
});
