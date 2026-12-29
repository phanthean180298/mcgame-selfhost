/** "Hồn Khí Vương Tộc": the shapes and levels of the four vessels, the runes and their pieces, the secret treasures and how they are made. */
import type { DecoData } from "../../src/game/deco.ts";
import { picture, type Save, type Share } from "./eventParts.ts";
import { rowsOf, type Row } from "./names.ts";

/** Pictures of the window: the walls of its pages, the ring of the runes, the names and the vessels with the light round them. */
const PICTURES = { shapes: 4130220000561, narrow: 4130220000562, wide: 4130220000563, ring: 4130220000564, anvil: 4130220000565 } as const;
const [NAMES, LIGHTS] = [4130220000557, 4130220000566];
/** The first of the six pictures of each vessel, which changes every ten levels. */
const VESSELS = [4130220000532, 4130220000545, 4130220000538, 4130220000551] as const;
const [VESSEL_LOOKS, LIGHT_LOOKS, POSITIONS] = [6, 5, 4];
const givenBy = (row: Row): readonly (readonly [number, number])[] => [1, 2, 3, 4].flatMap((at) => (Number(row[`propNum${at}`]) > 0 ? [[Number(row[`propType${at}`]), Number(row[`propNum${at}`])] as const] : []));
const run = (first: number, count: number, share: Share): readonly string[] => Array.from({ length: count }, (_, index) => picture(first + index, share));

/** The third number of a recipe names a group of treasures. It is the kind, but the jewellery (3) stands in the fourth group and the books (4) in the third. */
const KIND_OF_GROUP: Readonly<Record<number, number>> = { 3: 4, 4: 3 };
export const kindOf = (group: string): number => { const number = Number(group.split("-")[2]); return KIND_OF_GROUP[number] ?? number; };

export function packDecorations(save: Save, share: Share): void {
  const icon = (row: Row): string => picture(row.iconCode!, share);
  const runes = new Map(rowsOf("TBL_DECO_RUNE").map((row) => [row.id!, row]));
  const shapes = [...rowsOf("TBL_DECO_SHOW")].sort((one, two) => Number(one.id) - Number(two.id)).map((row) => ({
    id: Number(row.id), position: Number(row.position), name: row.name!.trim(), words: row.description ?? "", picture: icon(row), gold: Number(row.activeGold), minutes: Math.max(0, Number(row.t)), gives: givenBy(row),
    suit: [Number(row.suitId), Number(row.linkSuitId), Number(row.linkId)] as const,
  }));
  const levels = Object.fromEntries(rowsOf("TBL_DECO_HOLE").map((row) => [row.id!, {
    level: Number(row.level), next: Number(row.nextId), silver: Number(row.costNum), money: Number(row.costSil), rate: Number(row.rate), gives: [1, 2, 3, 4].map((at) => Number(row[`propNum${at}`])),
  }]));
  const table: DecoData["runes"] = Object.fromEntries([...runes].map(([id, row]) => [id, [row.name!.trim(), Number(row.kind), Number(row.qulity), Number(row.level), Number(row.propType), Number(row.propNum), Number(row.exp), Number(row.upExp), Number(row.nextId), icon(row)] as const]));
  /** The names of the pieces are cut in the table, but each belongs to one rune. */
  const chips = Object.fromEntries(rowsOf("TBL_RUNE_CHIP").map((row) => [row.id!, { rune: Number(row.rid), count: Number(row.num), picture: icon(row) }]));
  const treasures: DecoData["treasures"] = Object.fromEntries(rowsOf("TBL_MYSTRE").map((row) => [row.id!, [row.name!.trim(), Number(row.kind), Number(row.level), Number(row.star), Number(row.mysSil), Number(row.propType), Number(row.propNum), icon(row)] as const]));
  const recipes = rowsOf("TBL_MYSTRE_RECIPE").map((row) => ({
    id: Number(row.id), level: Number(row.level), kind: kindOf(row.st!),
    needs: [1, 2, 3, 4, 5, 6].flatMap((at) => (Number(row[`t${at}`]) > 0 ? [[Number(row[`t${at}`]), Number(row[`n${at}`]), Number(row[`q${at}`])] as const] : [])),
  }));
  const pictures = {
    ...(Object.fromEntries(Object.entries(PICTURES).map(([name, code]) => [name, picture(code, share)])) as Record<keyof typeof PICTURES, string>),
    names: run(NAMES, POSITIONS, share), lights: run(LIGHTS, LIGHT_LOOKS, share), vessels: VESSELS.map((first) => run(first, VESSEL_LOOKS, share)),
  };
  save("data/deco.json", JSON.stringify({ shapes, levels, runes: table, chips, treasures, recipes, pictures } satisfies DecoData));
  console.log(shapes.length, "shapes,", runes.size, "runes,", Object.keys(treasures).length, "treasures,", recipes.length, "ways to make them");
}
