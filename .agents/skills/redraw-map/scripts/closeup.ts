/** Old and new side by side: large for the detail, and once at the size players see. A number cannot judge this: strewn noise scores better than good detail, so a person looks. */
import { existsSync } from "node:fs";
import { openBrowser, readJson, urlOf, writePicture, type Work } from "./shared.ts";
import type { Sheet } from "./figures.ts";

/** Places looked at on a tile, as shares of its width and height. */
const SPOTS = [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]] as const;
const WIDE = 760;
/** Width of one cell or one quarter of a tile in the game, about. */
const IN_GAME = { figure: 200, tile: 480 } as const;

export async function closeUp(work: Work, names: readonly string[]): Promise<void> {
  const list = work.at("bang.json");
  const sheets = existsSync(list) ? readJson<readonly Sheet[]>(list) : [];
  const { page, browser } = await openBrowser();
  for (const name of names) {
    const [old, made] = [work.at("mau", `${name}.png`), work.at("ra", `${name}.png`)];
    if (!existsSync(old) || !existsSync(made)) { console.log(name, "is not drawn yet"); continue; }
    const sheet = sheets.find((one) => one.name === name);
    const cellAt = (at: number): readonly number[] => [(at % sheet!.cols) / sheet!.cols, Math.floor(at / sheet!.cols) / sheet!.rows, 1 / sheet!.cols, 1 / sheet!.rows];
    const spots = sheet ? [...new Set([0, Math.floor(sheet.ids.length / 2)])].map(cellAt) : SPOTS;
    const file = work.at("xem", `can-canh-${name}.png`);
    writePicture(file, await page.evaluate(sideBySide, { urls: [urlOf(old), urlOf(made)], spots, wide: WIDE, small: sheet ? IN_GAME.figure : IN_GAME.tile }));
    console.log(file);
  }
  await browser.close();
}

/** Runs in the browser. */
async function sideBySide({ urls, spots, wide, small }: any): Promise<string> {
  const { load, canvas, data } = (window as any).kit;
  const images = await Promise.all(urls.map(load));
  const tall = (width: number): number => Math.round((width * spots[0][3] * images[0].height) / (spots[0][2] * images[0].width));
  const [sheet, pen] = canvas(wide * 2 + 8, (tall(wide) + 8) * spots.length + tall(small));
  pen.fillStyle = "#c8c8c8";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  const draw = ([x, y, w, h]: number[], width: number, top: number): void => images.forEach((image: any, side: number) =>
    pen.drawImage(image, x! * image.width, y! * image.height, w! * image.width, h! * image.height, side * (wide + 8), top, width, tall(width)));
  spots.forEach((spot: number[], row: number) => draw(spot, wide, row * (tall(wide) + 8)));
  draw(spots[0], small, spots.length * (tall(wide) + 8));
  return data(sheet);
}
