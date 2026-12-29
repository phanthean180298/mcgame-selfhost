import { expect, test, vi } from "vitest";
import { petNamed, thingNamed } from "../src/game/namedInChat.ts";
import { looksOf, nameOf } from "../src/game/pets.ts";

const link = { thing: 2831, equipment: true, rank: 4, name: "Giáp" } as const;
test("somebody else's thing is asked for once and keeps its own numbers", async () => {
  const ask = vi.fn(async () => ({ data: { tid: 2169, sid: 1005, stackNum: 1, properties: { color: "4", upgradeNum: 10, preNameType: 5, binded: "1" } } }));
  const session = { ask, things: new Map(), pets: new Map() } as never;
  expect(await thingNamed(session, link)).toMatchObject({ id: 2831, template: 2169, equipment: true, color: 4, stars: 10, prefix: 5, bound: true });
  await thingNamed(session, link);
  expect(ask).toHaveBeenCalledTimes(1);
  expect(ask).toHaveBeenCalledWith("gdc", 18, 2831);
});
test("an own thing is not asked for, and one that is gone has no box", async () => {
  const own = { id: 2831 };
  expect(await thingNamed({ ask: vi.fn(), things: new Map([[2831, own]]), pets: new Map() } as never, link)).toBe(own);
  expect(await thingNamed({ ask: async () => ({ data: null }), things: new Map(), pets: new Map() } as never, link)).toBeUndefined();
});
test("somebody else's pet comes with its kind", async () => {
  const ask = async (_: string, table: number) => ({ data: table === 39 ? { id: 57, tid: 2293, petName: "Lôi Lân Ảnh [Tiến Hóa]", property: { skill1: 5 } } : { iconCode: 9 } });
  const pet = (await petNamed({ ask, things: new Map(), pets: new Map() } as never, 57))!;
  expect([nameOf(pet), looksOf(pet).iconCode, pet.skill1]).toEqual(["Lôi Lân Ảnh [Tiến Hóa]", 9, 5]);
});
