/** The steps of sublimation and the skills large magic weapons can learn, for the tips. */
import type { ExtraTables, SublimeRow } from "../../src/game/gearExtras.ts";
import { rowsOf, type Row } from "./names.ts";

export function extraTables(): ExtraTables {
  const bonus = (row: Row, at: number): readonly [number, number] => [Number(row[`prop${at}`]), Number(row[`propNum${at}`])];
  const steps = (table: string): Readonly<Record<string, SublimeRow>> => Object.fromEntries(rowsOf(table).map((row) => [row.id!, [Number(row.elementNum), [bonus(row, 1), bonus(row, 2)], [bonus(row, 3), bonus(row, 4)]] as const]));
  const skills = rowsOf("TBL_EQUIPT_TEMPLATE").map((row) => [row.id!, Number((row.artifactSkill ?? "").split("|")[0]) || 0] as const).filter(([, skill]) => skill > 0);
  return { gear: steps("TBL_SUBLIMATION"), pet: steps("TBL_SUBLIMATION_PET"), skills: Object.fromEntries(skills) };
}
