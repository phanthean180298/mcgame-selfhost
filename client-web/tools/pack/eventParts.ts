/** What the tables of the event windows share: the settings and words of the original program, and its pictures. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileOf, pathOf, ROOT } from "./names.ts";

export type Save = (name: string, words: string) => void;
export type Share = (path: string, file: string) => void;

export const predef = (): string => readFileSync(join(ROOT, "docs/client/predef/GamePredef.as"), "utf8");
export const language = (): string => readFileSync(join(ROOT, "docs/client/config/Language.as"), "utf8");
/** A table that the program writes as one literal. */
export function literal<Shape>(source: string, name: string): Shape {
  const found = new RegExp(`const ${name}:(?:Object|Array) = ([\\[{][\\s\\S]*?[\\]}]);`).exec(source)?.[1];
  if (!found) throw new Error(`${name} is not in GamePredef.as`);
  return JSON.parse(found.replace(/\b0x[0-9A-F]+\b/gi, (hex) => String(Number(hex)))) as Shape;
}
/** Rules keep the colours of the original as {#00FF00|words} (src/ui/colouredWords.ts). White is the colour they have anyhow. */
export const keepColours = (words: string): string => words.replace(/<\/?(?:b|strong|u|i)\b[^>]*>/gi, "").replace(/<font[^>]*color=\\?['"]?(#\w{6})[^>]*>([^<{}]*)<\/font>/gi, (_, color: string, inside: string) => (/^#fff{5}$/i.test(color) || !inside.trim() ? inside : `{${color}|${inside}}`));
/** The words of a list of the program. The last one written counts. */
export function wordsIn(source: string, name: string, coloured: readonly number[] = []): readonly string[] {
  const all: string[] = [];
  for (const [, at, words] of source.matchAll(new RegExp(`\\b${name}\\[(\\d+)\\] = "((?:[^"\\\\]|\\\\.)*)"`, "g"))) all[Number(at)] = (coloured.includes(Number(at)) ? keepColours(words!) : words!).replace(/<[^>]*>/g, "").replace(/\\n|\\r/g, "\n").replace(/\\(.)/g, "$1").trim();
  if (all.length === 0) throw new Error(`${name} is not in Language.as`);
  return Array.from(all, (words) => words ?? "");
}
export function picture(code: number | string, share: Share): string {
  const path = pathOf(String(code));
  const file = path && fileOf(`icon/${path}`);
  if (!file) throw new Error(`${code} has no picture`);
  share(`icons/${path}`, file);
  return path;
}
