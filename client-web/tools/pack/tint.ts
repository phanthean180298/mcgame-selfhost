/** One icon stands for many things in the original: every template turns its hue by its colorCode (Slot.as, ResManager.setColorCode). Here each pair of icon and hue becomes a picture of its own, once, so that every window shows it without knowing. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";

const HALF_TURN = 180;
const AT_ONCE = 60;
const QUALITY = 0.92;
const MARK = /~(-?\d+)(?=\.\w+$)/;

/** The path of an icon in the hue of a template. An icon in its own colours keeps its path. */
export function tinted(path: string, colorCode: string | undefined): string {
  const hue = Math.max(-HALF_TURN, Math.min(HALF_TURN, Math.trunc(Number(colorCode)) || 0));
  return path && hue !== 0 ? path.replace(/(?=\.\w+$)/, `~${hue === -HALF_TURN ? HALF_TURN : hue}`) : path;
}
/** The icon a tinted one is made from. */
export const plainOf = (path: string): string => path.replace(MARK, "");

/** Paints all tinted icons from the icons that lie beside them, so it runs after those, and again when they are replaced. */
export async function paintIcons(page: Page, folder: string, paths: Iterable<string>): Promise<number> {
  const wanted = [...new Set(paths)].filter((path) => MARK.test(path) && existsSync(join(folder, plainOf(path))));
  let painted = 0;
  for (let from = 0; from < wanted.length; from += AT_ONCE) {
    const some = wanted.slice(from, from + AT_ONCE);
    const made = await page.evaluate(({ icons, quality }) => Promise.all(icons.map(async ({ data, hue }) => {
      const image = new Image();
      image.src = `data:image/webp;base64,${data}`;
      try { await image.decode(); } catch { return undefined; }
      const canvas = Object.assign(document.createElement("canvas"), { width: image.naturalWidth, height: image.naturalHeight });
      const pen = canvas.getContext("2d")!;
      pen.filter = `hue-rotate(${hue}deg)`;
      pen.drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", quality).split(",")[1];
    })), { quality: QUALITY, icons: some.map((path) => ({ data: readFileSync(join(folder, plainOf(path))).toString("base64"), hue: Number(MARK.exec(path)![1]) })) });
    some.forEach((path, index) => {
      const data = made[index];
      if (!data) { console.warn(`${plainOf(path)} is no picture`); return; }
      writeFileSync(join(folder, path), Buffer.from(data, "base64"));
      painted++;
    });
  }
  return painted;
}
