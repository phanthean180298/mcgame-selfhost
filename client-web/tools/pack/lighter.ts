/** Sheets are drawn without any loss and then packed much tighter by cwebp (`brew install webp`), with fine colour edges and nearly exact clear edges. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const HOW = ["-quiet", "-m", "6", "-sharp_yuv"];
/** Figures keep nearly exact clear edges. Skill effects are mostly glow, whose clear part weighs more than its colours: 75 is the lowest without rings in the glow. */
const FIGURE = ["-q", "82", "-alpha_q", "90"];
const EFFECT = ["-q", "78", "-alpha_q", "75"];
const [START, CHUNK_HEAD] = [12, 8];
/** Only pictures without loss are packed again, so running this twice never harms one. */
export function isExact(data: Buffer): boolean {
  if (data.toString("latin1", 0, 4) !== "RIFF") return false;
  /** A colour profile may stand before the picture. */
  for (let at = START; at + CHUNK_HEAD <= data.length;) {
    const [kind, size] = [data.toString("latin1", at, at + 4), data.readUInt32LE(at + 4)];
    if (kind === "VP8L") return true;
    if (kind === "VP8 ") return false;
    at += CHUNK_HEAD + size + (size % 2);
  }
  return false;
}

/** The tighter bytes, or the same ones where nothing is won. */
export function lighter(data: Buffer, isEffect = false): Buffer {
  if (!isExact(data)) return data;
  const folder = mkdtempSync(join(tmpdir(), "sheet-"));
  try {
    const [from, to] = [join(folder, "a.webp"), join(folder, "b.webp")];
    writeFileSync(from, data);
    execFileSync("cwebp", [...HOW, ...(isEffect ? EFFECT : FIGURE), from, "-o", to]);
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
    const made = lighter(data, name.startsWith("effect/"));
    bytes[0] += data.length;
    bytes[1] += made.length;
    if (made === data) continue;
    writeFileSync(`${path}.new`, made);
    utimesSync(`${path}.new`, atime, mtime);
    renameSync(`${path}.new`, path);
  }
  console.log(`lighter: ${names.length} pages, ${Math.round(bytes[0] / 1e6)} MB became ${Math.round(bytes[1] / 1e6)} MB`);
}
