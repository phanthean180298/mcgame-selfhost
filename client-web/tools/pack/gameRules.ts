/** The rules of the small games, which the program puts together from many short pieces. */
import type { GameRules } from "../../src/game/gems.ts";
import { keepColours, language, type Save } from "./eventParts.ts";

const PIECE = /"((?:[^"\\]|\\.)*)"/g;
export function rulesAt(source: string, name: string, at: number): string {
  const found = [...source.matchAll(new RegExp(`\\b${name}\\[${at}\\] = (.*);`, "g"))].at(-1)?.[1];
  if (!found) throw new Error(`${name}[${at}] is not in Language.as`);
  return keepColours([...found.matchAll(PIECE)].map(([, piece]) => piece).join("").replace(/<b>([^<{}]*)<\/b>/g, "{b|$1}")).replace(/<[^>]*>/g, "").replace(/\\n|\\r/g, "\n").replace(/\\(.)/g, "$1").trim();
}
/** The owner dropped the first rule of the original (finish the dungeon once by hand) and set three runs a day. */
export function ownRules(words: string): string {
  const own = "1.Không cần hoàn thành phụ bản trước. Mỗi lần cần 1 vật phẩm vào phụ bản và một lượng bạc. Mỗi ngày nhận 3 vật phẩm của từng phụ bản tại Sứ Giả Mở Phụ Bản ở Tiên Lạp Thành, mỗi phụ bản đi tối đa 3 lần.";
  const changed = words.replace(/^1\..*$/m, own);
  if (changed === words) throw new Error("The first rule of the dungeons was not found.");
  return changed;
}
export function packGameRules(save: Save): void {
  const source = language();
  save("data/gameRules.json", JSON.stringify({ contest: rulesAt(source, "XCDS_PANEL", 5), sweeps: ownRules(rulesAt(source, "TASKSWEEPPANEL_U", 21)) } satisfies GameRules));
}
