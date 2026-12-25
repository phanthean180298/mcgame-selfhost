/** The pages of the imprint book: the fashion that opens each one, and what every level costs and gives. */
import type { Page } from "../../src/game/imprint.ts";
import { rowsOf } from "./names.ts";

export function imprintPages(): readonly Page[] {
  const levels = rowsOf("TBL_MYTC_DETAIL");
  return rowsOf("TBL_MYTC_SUIT").map(({ id, name, m1, m2, m3 }) => {
    const own = levels.filter(({ tid }) => tid === id).toSorted((one, two) => Number(one.lev) - Number(two.lev));
    if (own.length !== 10 || own.some(({ lev }, index) => Number(lev) !== index + 1)) throw new Error(`Imprint page ${id} is not complete.`);
    return { id: Number(id), name: name!.trim(), set: [m1, m2, m3].map(Number), steps: own.map(({ cost, c1, c2, c3, c4, c5, c6 }) => [Number(cost), [c1, c2, c3, c4, c5, c6].map((words) => words ?? "")] as const) };
  }).toSorted((one, two) => one.id - two.id);
}
