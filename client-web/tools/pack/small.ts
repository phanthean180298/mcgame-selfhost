/** A lighter copy of every map, and of the few sheets that are too large for phones. All other sheets are light enough after `pnpm pictures lighter`. */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";

/** Phones refuse larger pictures, and a dot takes 4 bytes in the memory of the graphics card. */
const LONGEST = 4096;
const MOST_MAP = 8_000_000;
const MOST_SHEET = 6_000_000;
const QUALITY = 0.85;
interface Sheet { readonly pictures: readonly (readonly [page: number, x: number, y: number, width: number, height: number])[] }

/** How much of its width a picture keeps. Steps of a sixteenth keep the list short. */
export function shareOf(width: number, height: number, dots: number, most: number): number {
  const share = Math.min(1, LONGEST / Math.max(width, height), Math.sqrt(most / dots));
  return Math.floor(share * 16) / 16;
}
/** All pages of a sheet get the same share, by their dots together. */
function shareOfSheet(sheet: Sheet): number {
  const sizes = new Map<number, readonly [number, number]>();
  for (const [page, x, y, width, height] of sheet.pictures) { const [w, h] = sizes.get(page) ?? [0, 0]; sizes.set(page, [Math.max(w, x + width), Math.max(h, y + height)]); }
  const all = [...sizes.values()];
  return shareOf(Math.max(1, ...all.map(([w]) => w)), Math.max(1, ...all.map(([, h]) => h)), Math.max(1, all.reduce((sum, [w, h]) => sum + w * h, 0)), MOST_SHEET);
}
async function shrink(page: Page, from: string, share: number | undefined): Promise<Buffer> {
  const url = `data:image/${from.endsWith("jpg") ? "jpeg" : "webp"};base64,${readFileSync(from).toString("base64")}`;
  const size = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    (window as unknown as { now: HTMLImageElement }).now = image;
    return [image.naturalWidth, image.naturalHeight] as const;
  }, url);
  const kept = share ?? shareOf(size[0], size[1], size[0] * size[1], MOST_MAP);
  const text = await page.evaluate(async ([kept, quality]) => {
    const { now } = window as unknown as { now: HTMLImageElement };
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.ceil(now.naturalWidth * kept!), height: Math.ceil(now.naturalHeight * kept!) });
    const pen = canvas.getContext("2d")!;
    pen.imageSmoothingQuality = "high";
    /** The exact share, not the rounded size: places on a sheet are counted in dots of the large one. */
    pen.drawImage(now, 0, 0, now.naturalWidth * kept!, now.naturalHeight * kept!);
    return canvas.toDataURL("image/webp", quality).split(",")[1]!;
  }, [kept, QUALITY] as const);
  const data = Buffer.from(text, "base64");
  const full = readFileSync(from);
  /** Some originals are packed tighter already. Browsers look at the bytes, not at the ending of the name. */
  return kept === 1 && full.length <= data.length ? full : data;
}
/** Writes maps/3.small.webp beside maps/3.jpg, and small.json with the share of each sheet that lost dots. Only those sheets get a copy. Finished ones are kept unless their original is newer. */
export async function packSmall(out: string, only: string | undefined): Promise<void> {
  const wanted = (name: string): boolean => !only || name === only;
  const maps = readdirSync(join(out, "maps")).filter((file) => file.endsWith(".jpg")).map((file) => `maps/${file.slice(0, -4)}`);
  const sheets = readdirSync(join(out, "sheets"), { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".json")).map((file) => `sheets/${file.slice(0, -5)}`);
  const shares: Record<string, number> = {};
  const jobs: { readonly from: string; readonly to: string; readonly share?: number }[] = maps.filter(wanted).map((name) => ({ from: join(out, `${name}.jpg`), to: join(out, `${name}.small.webp`) }));
  for (const name of sheets) {
    const sheet = JSON.parse(readFileSync(join(out, `${name}.json`), "utf8")) as Sheet & { readonly pages: number };
    const share = shareOfSheet(sheet);
    if (share === 1) continue;
    shares[name] = share;
    if (wanted(name)) for (let page = 0; page < sheet.pages; page++) jobs.push({ from: join(out, `${name}.${page}.webp`), to: join(out, `${name}.${page}.small.webp`), share });
  }
  const left = jobs.filter(({ from, to }) => !existsSync(to) || statSync(to).mtimeMs < statSync(from).mtimeMs);
  const browser = await chromium.launch({ channel: "chrome" });
  const bytes: [number, number] = [0, 0];
  try {
    const page = await browser.newPage();
    for (const { from, to, share } of left) {
      const data = await shrink(page, from, share);
      writeFileSync(to, data);
      bytes[0] += statSync(from).size;
      bytes[1] += data.length;
    }
  } finally { await browser.close(); }
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "small.json"), JSON.stringify(shares));
  console.log(`small: ${left.length} made, ${jobs.length - left.length} kept, ${Math.round(bytes[0] / 1e6)} MB became ${Math.round(bytes[1] / 1e6)} MB, ${Object.keys(shares).length} sheets with fewer dots`);
}
