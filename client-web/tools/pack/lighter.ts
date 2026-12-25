/** Sheets are drawn without any loss and then packed much tighter by cwebp (`brew install webp`), with fine colour edges and nearly exact clear edges. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HOW = ["-quiet", "-m", "6", "-sharp_yuv", "-q", "82", "-alpha_q", "90"];
const HEAD = 64;
/** Only pictures without loss are packed again, so running this twice never harms one. */
export const isExact = (data: Buffer): boolean => data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(0, HEAD).includes("VP8L");

/** The tighter bytes, or the same ones where nothing is won. */
export function lighter(data: Buffer): Buffer {
  if (!isExact(data)) return data;
  const folder = mkdtempSync(join(tmpdir(), "sheet-"));
  try {
    const [from, to] = [join(folder, "a.webp"), join(folder, "b.webp")];
    writeFileSync(from, data);
    execFileSync("cwebp", [...HOW, from, "-o", to]);
    const made = readFileSync(to);
    return made.length < data.length ? made : data;
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
/** Packs all finished sheets tighter. They keep their time, so the copies for phones, made from the exact ones, stay as they are. */
export function packLighter(out: string, only: string | undefined): void {
  const folder = join(out, "sheets");
  const names = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((name) => name.endsWith(".webp") && !name.endsWith(".small.webp") && (!only || `sheets/${name}`.startsWith(`${only}.`)));
  const bytes: [number, number] = [0, 0];
  for (const name of names) {
    const path = join(folder, name);
    const [data, { atime, mtime }] = [readFileSync(path), statSync(path)];
    const made = lighter(data);
    bytes[0] += data.length;
    bytes[1] += made.length;
    if (made === data) continue;
    writeFileSync(`${path}.new`, made);
    utimesSync(`${path}.new`, atime, mtime);
    renameSync(`${path}.new`, path);
  }
  console.log(`lighter: ${names.length} pages, ${Math.round(bytes[0] / 1e6)} MB became ${Math.round(bytes[1] / 1e6)} MB`);
}
