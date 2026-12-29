/** The triangles, lines and lit corners of "Hắc Diệu Thạch Trận", drawn from the small movies of the original into three pictures: `node tools/pack/run.mjs obsidian`. */
import type { Page } from "@playwright/test";
import { DARK_AND_LIT, LINE_CELL, LINE_WAYS, SHAPE_CELL, SHAPE_KINDS } from "../../src/game/obsidian.ts";
import { readMovie, type Placing, type Read } from "./movie.ts";
import { original, pathOf } from "./names.ts";

type Save = (name: string, data: string | Buffer) => void;
interface Piece { readonly read: Read; readonly frame: number; readonly column: number; readonly row: number }
interface Laid { readonly url: string; readonly places: Placing; readonly x: number; readonly y: number }
const FIRST = 2080130000000;
/** The first triangle: pointing up and down, dark and lit. */
const SHAPES = [[103003, 104003], [105003, 106003]] as const;
/** Level, falling and rising lines: dark and lit in the first stage, dark and lit in the second one. */
const LINES = [[104000, 104002, 104001], [103000, 103002, 103001], [104023, 104025, 104024], [103023, 103025, 103024]] as const;
const DOTS = [102070, 106063] as const;
const DOT_CELL = [60, 60] as const;

function movieOf(number: number): Read {
  const path = pathOf(String(FIRST + number));
  const file = path && original(`resource/${path}`);
  if (!file) throw new Error(`${number} is missing`);
  return readMovie(file);
}
async function draw(page: Page, pieces: readonly Piece[], [wide, tall]: readonly [number, number], columns: number, rows: number): Promise<Buffer> {
  const laid = pieces.flatMap(({ read, frame, column, row }): readonly Laid[] => read.frames[frame]!.map((places) => ({ url: read.pictures.find(({ id }) => id === places[0])!.url, places, x: column * wide, y: row * tall })));
  const made = await page.evaluate(async ({ laid, wide, tall, columns, rows }) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: wide * columns, height: tall * rows });
    const pen = canvas.getContext("2d")!;
    for (const { url, places: [, a, b, c, d, left, top, alpha], x, y } of laid) {
      const image = new Image();
      image.src = url;
      await image.decode();
      pen.save();
      pen.beginPath();
      pen.rect(x, y, wide, tall);
      pen.clip();
      pen.globalAlpha = alpha;
      pen.setTransform(a, b, c, d, x + left, y + top);
      pen.drawImage(image, 0, 0);
      pen.restore();
    }
    return canvas.toDataURL("image/webp", 0.95).split(",")[1]!;
  }, { laid, wide, tall, columns, rows });
  return Buffer.from(made, "base64");
}

export async function packObsidianArt(page: Page, save: Save): Promise<void> {
  const shapes = SHAPES.flatMap(([dark, lit], way) => Array.from({ length: SHAPE_KINDS }, (_, kind) => {
    const row = way * SHAPE_KINDS + kind;
    const shining = movieOf(lit + kind);
    return [{ read: movieOf(dark + kind), frame: 0, column: 0, row }, ...shining.frames.map((_, frame) => ({ read: shining, frame, column: frame + 1, row }))];
  })).flat(2);
  save("obsidian/shapes.webp", await draw(page, shapes, SHAPE_CELL, DARK_AND_LIT, SHAPES.length * SHAPE_KINDS));
  const lines = LINES.flatMap((kinds, row) => kinds.map((number, column) => ({ read: movieOf(number), frame: 0, column, row })));
  save("obsidian/lines.webp", await draw(page, lines, LINE_CELL, LINE_WAYS, LINES.length));
  save("obsidian/dots.webp", await draw(page, DOTS.map((number, column) => ({ read: movieOf(number), frame: 0, column, row: 0 })), DOT_CELL, DOTS.length, 1));
}
