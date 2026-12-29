/** Finds packed words the player would read in Chinese, Japanese or Korean. New ones belong into docs/database/translations.json. */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const FOREIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/gu;
const AROUND = 40;

export const foreignWords = (text: string): readonly string[] =>
  [...text.matchAll(FOREIGN)].map((found) => text.slice(Math.max(0, found.index - AROUND), found.index + found[0].length));

function wordFiles(folder: string): readonly string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return wordFiles(path);
    return /\.(json|html|txt)$/.test(name) ? [path] : [];
  });
}
/** One line for each place, for all packed word files under a folder. */
export const foreignIn = (folder: string): readonly string[] =>
  wordFiles(folder).flatMap((path) => foreignWords(readFileSync(path, "utf8")).map((words) => `${relative(folder, path)}: ${words}`));
