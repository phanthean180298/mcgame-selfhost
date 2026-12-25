/** Someone standing still inside a window, drawn from the same sheets as on the map. */
import { sheetOf } from "../world/look.ts";
import { sheetFile, sheetPictures } from "../world/pictures.ts";
import type { Packed } from "../world/sheet.ts";
import { make } from "./dom.ts";

const FRONT = "0-0";
const SHARP = 2;
export const FOOT = 0.9;
const TALLEST = 0.78;
/** How much larger than on the map a figure is at most. */
const LARGEST = 1.2;

async function load(src: string): Promise<HTMLImageElement> {
  const picture = Object.assign(new Image(), { src });
  await picture.decode();
  return picture;
}
async function draw(canvas: HTMLCanvasElement, name: string, largest: number, isWanted: () => boolean): Promise<void> {
  const answer = await fetch(await sheetFile(name));
  if (!answer.ok) throw new Error(`${name} has not been packed`);
  const { pictures, pages, frames, parts, foot } = (await answer.json()) as Packed;
  const placed = frames[parts[FRONT]?.[0] ?? 0] ?? [];
  const files = await sheetPictures(name, pages);
  const needed = [...new Set(placed.map(([picture]) => pictures[picture]![0]))];
  const loaded = new Map(await Promise.all(needed.map(async (page) => [page, await load(files[page]!.src)] as const)));
  if (!isWanted()) return;
  const corners = placed.flatMap(([picture, a, b, c, d, x, y]) => { const [, , , width, height] = pictures[picture]!; return [[x, y], [x + a * width, y + b * width], [x + c * height, y + d * height], [x + a * width + c * height, y + b * width + d * height]] as const; });
  if (corners.length === 0) return;
  const [left, right] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x))];
  const [top, bottom] = [Math.min(...corners.map(([, y]) => y)), Math.max(...corners.map(([, y]) => y))];
  const [footX, footY] = foot ?? [(left + right) / 2, bottom];
  const zoom = Math.min(SHARP * largest, (canvas.height * TALLEST) / (footY - top), canvas.width / (2 * Math.max(footX - left, right - footX)));
  const pen = canvas.getContext("2d")!;
  pen.clearRect(0, 0, canvas.width, canvas.height);
  for (const [picture, a, b, c, d, x, y, alpha] of placed) {
    const [page, fromX, fromY, width, height] = pictures[picture]!;
    /** A lighter page is smaller by its share. */
    const share = files[page]!.data.resolution;
    pen.setTransform(zoom * a, zoom * b, zoom * c, zoom * d, canvas.width / 2 + zoom * (x - footX), canvas.height * FOOT + zoom * (y - footY));
    pen.globalAlpha = alpha;
    pen.drawImage(loaded.get(page)!, fromX * share, fromY * share, width * share, height * share, 0, 0, width, height);
  }
  pen.resetTransform();
}

/** A place for one figure at a time. Showing the same one again does nothing. */
export class Figure {
  readonly view: HTMLCanvasElement;
  private shown = "";
  constructor(width: number, height: number, private readonly largest = LARGEST) {
    this.view = Object.assign(make("canvas", "figure"), { width: width * SHARP, height: height * SHARP });
    Object.assign(this.view.style, { width: `${width}px`, height: `${height}px` });
    this.view.ariaHidden = "true";
  }
  show(look: string, hue: number): void {
    const key = `${look}|${hue}`;
    if (key === this.shown) return;
    this.shown = key;
    this.view.getContext("2d")!.clearRect(0, 0, this.view.width, this.view.height);
    this.view.style.filter = hue ? `hue-rotate(${hue}deg)` : "";
    const name = sheetOf(look);
    if (name) draw(this.view, name, this.largest, () => this.shown === key).catch((error: unknown) => { if (this.shown === key) this.shown = ""; console.warn(String(error)); });
  }
}
