/** Clothes and flyers of the wardrobe, what each needs to be activated, and the sets and pieces they are made of. */
import type { WardrobeData } from "../../src/game/wardrobe.ts";
import { language, picture, wordsIn, type Save, type Share } from "./eventParts.ts";
import { rowsOf, type Row } from "./names.ts";

const PICTURES = { crystal: 4130220000436, jewel: 4130220000437, free: 4130220000485, gold: 4130220000486, ten: 4130220000487 } as const;
const [DRAWING, SWAPPING] = [22, 23];
const byPlace = (one: Row, two: Row): number => Number(one.position) - Number(two.position);

export function packWardrobe(save: Save, share: Share): void {
  const gear = new Map(rowsOf("TBL_EQUIPT_TEMPLATE").map((row) => [row.id!, row]));
  const looks = (id: string): Row => gear.get(id) ?? {};
  const words = wordsIn(language(), "DRESS_PANEL", [DRAWING, SWAPPING]);
  const dresses = [...rowsOf("TBL_DRESS")].filter(({ isOpen }) => isOpen === "1").sort(byPlace).map((row) => {
    const { resCode, resCodeMale, resCodeFemale, wavCode } = looks(row.equiptId!);
    return {
      id: Number(row.id), kind: Number(row.type), name: row.name!.trim(), gear: Number(row.equiptId), set: Number(row.recipeId), crystals: Number(row.num1), jewels: Number(row.num2),
      gives: [1, 2, 3, 4].flatMap((at) => (Number(row[`prop${at}`]) > 0 ? [[Number(row[`prop${at}`]), Number(row[`propNum${at}`])] as const] : [])),
      looks: Number(row.type) === 1 ? [resCodeMale ?? "", resCodeFemale ?? ""] as const : [resCode ?? "", wavCode ?? ""] as const,
    };
  });
  const sets = Object.fromEntries([...rowsOf("TBL_RECIPE")].sort(byPlace).map((row) => [row.id!, { name: row.name!.trim(), words: row.desc ?? "", picture: picture(row.iconCode!, share), color: Math.max(0, Number(row.color)), type: Number(row.type), kind: Number(row.kind), score: Number(row.money), place: Number(row.position) }]));
  const pictures = Object.fromEntries(Object.entries(PICTURES).map(([name, code]) => [name, picture(code, share)])) as WardrobeData["pictures"];
  save("data/wardrobe.json", JSON.stringify({ dresses, sets, pictures, rules: [words[DRAWING]!, words[SWAPPING]!] } satisfies WardrobeData));
  console.log(dresses.length, "clothes and flyers,", Object.keys(sets).length, "sets and pieces");
}
