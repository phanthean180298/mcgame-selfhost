/** The elements of the texts of the original. Values may hold a bare ">", so an element is read field by field. */
import type { Row } from "./names.ts";

const SIGNS: Readonly<Record<string, string>> = { lt: "<", gt: ">", quot: "\"", apos: "'", amp: "&", nbsp: " " };
export const FIELDS = String.raw`(?:\s+\w+\s*=\s*"[^"]*")+`;
export const unescape = (words: string): string => words.replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code))).replace(/&(lt|gt|quot|apos|amp|nbsp);/g, (_, name: string) => SIGNS[name]!);
export const fieldsOf = (words: string): Row => Object.fromEntries([...words.matchAll(/([A-Za-z]+)\s*=\s*"([^"]*)"/g)].map(([, name, value]) => [name!.toLowerCase(), unescape(value!).trim()]));
