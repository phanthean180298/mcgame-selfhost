/** Skills that the owner gave to the own pet alone, while the table of the original gives them to the team. The server has the list. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, type Row } from "./names.ts";

const OWN_PET = "3";
const codes = new Set([...readFileSync(join(ROOT, "internal/application/combat/own_pet_skills.go"), "utf8").matchAll(/"(SKILL\d+)":\s*true/g)].map(([, code]) => code!));

export function forOwnPet(row: Row): Row {
  if (!codes.has(row.codeName ?? "") || row.targetType === OWN_PET) return row;
  const words = (row.description ?? "").replace(/\s*cho \d+ thành viên trong nhóm\s*$/, "");
  return { ...row, targetType: OWN_PET, areaAttack: "-1", targetNum: "1", description: `${words} cho pet đang ra trận` };
}
