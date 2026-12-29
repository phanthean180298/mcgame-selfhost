/** The rules of the small games, which the program puts together from many short pieces. */
import type { GameRules } from "../../src/game/gems.ts";
import { keepColours, language, type Save } from "./eventParts.ts";

const PIECE = /"((?:[^"\\]|\\.)*)"/g;
export function rulesAt(source: string, name: string, at: number): string {
  const found = [...source.matchAll(new RegExp(`\\b${name}\\[${at}\\] = (.*);`, "g"))].at(-1)?.[1];
  if (!found) throw new Error(`${name}[${at}] is not in Language.as`);
  return keepColours([...found.matchAll(PIECE)].map(([, piece]) => piece).join("").replace(/<b>([^<{}]*)<\/b>/g, "{b|$1}")).replace(/<[^>]*>/g, "").replace(/\\n|\\r/g, "\n").replace(/\\(.)/g, "$1").trim();
}
export function packGameRules(save: Save): void {
  const source = language();
  save("data/gameRules.json", JSON.stringify({ contest: rulesAt(source, "XCDS_PANEL", 5), sweeps: rulesAt(source, "TASKSWEEPPANEL_U", 21) } satisfies GameRules));
}
