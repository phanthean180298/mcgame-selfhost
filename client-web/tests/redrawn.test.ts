import { expect, test } from "vitest";
import { keepsOriginal, ORIGINAL_PORTRAITS } from "../tools/pack/handbookArt.ts";
import { fileOf } from "../tools/pack/names.ts";
import { compact } from "../tools/pack/redrawn.ts";

test("a layout keeps its numbers to a thousandth and loses its line breaks", () => {
  const layout = JSON.stringify({ rate: 24, parts: { "0-0": [0, 1] }, frames: [[[0, 0.6666666666666666, 0, 0, 0.6666666666666666, -92, 46.666666666666664, 1]]] }, null, 1);
  expect(compact(layout)).toBe('{"rate":24,"parts":{"0-0":[0,1]},"frames":[[[0,0.667,0,0,0.667,-92,46.667,1]]]}');
});

test("figures of the high handbook bosses stay original in every file of theirs, others may be redrawn", () => {
  for (const file of ["creature/NPC_CRE_001059", "creature/NPC_CRE_001059.json", "creature/NPC_CRE_001059.0.small.webp", "creature/NPC_FUNC_100096.0.webp"]) expect(keepsOriginal(file)).toBe(true);
  for (const file of ["creature/NPC_CRE_000016.json", "item/NPC_CRE_001059.json"]) expect(keepsOriginal(file)).toBe(false);
});

test("the original has every portrait that is put back", () => {
  expect(ORIGINAL_PORTRAITS.filter((file) => !fileOf(`icon/creature/${file}`))).toEqual([]);
});
