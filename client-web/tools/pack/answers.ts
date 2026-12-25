/** The questions of the quiz and the maze, a hundred in a file. The right answers stay out: anyone can read these files. Run: node tools/pack/answers.mjs */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PICTURES } from "../../folders.ts";
import type { AnswerRow } from "../../src/ui/data.ts";
import { rowsOf } from "./names.ts";

const IN_FILE = 100;
export function packAnswers(): number {
  const files = new Map<number, Record<string, AnswerRow>>();
  const rows = rowsOf("TBL_ANSWER");
  for (const { id, t, a, b, c, d } of rows) {
    const file = Math.floor(Number(id) / IN_FILE);
    files.set(file, { ...files.get(file), [id!]: [t ?? "", a ?? "", b ?? "", c ?? "", d ?? ""].map((words) => words.trim()) as unknown as AnswerRow });
  }
  const folder = join(PICTURES, "art/data/answers");
  mkdirSync(folder, { recursive: true });
  for (const [file, answers] of files) writeFileSync(join(folder, `${file}.json`), JSON.stringify(answers));
  return rows.length;
}
