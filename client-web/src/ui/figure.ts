/** Someone standing still inside a window, drawn from the same sheets as on the map. */
import { hueFilter } from "../world/hue.ts";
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
/** A decoration with the place of its corner, seen from the feet. It moves, the figure stands still. */
export interface Extra { readonly look: string; readonly at: readonly [number, number] }
interface Layer { readonly sheet: Packed; readonly at: readonly [number, number] | undefined; readonly placed: Packed["frames"][number]; readonly files: Awaited<ReturnType<typeof sheetPictures>>; readonly loaded: ReadonlyMap<number, HTMLImageElement> }
async function layerOf(name: string, part: string, at?: Extra["at"]): Promise<Layer> {
  const answer = await fetch(await sheetFile(name));
  if (!answer.ok) throw new Error(`${name} has not been packed`);
  const sheet = (await answer.json()) as Packed;
  const { pictures, pages, frames, parts } = sheet;
  const placed = frames[(parts[part] ?? parts[FRONT])?.[0] ?? 0] ?? [];
  const files = await sheetPictures(name, pages);
  const needed = [...new Set((at ? frames.flat() : placed).map(([picture]) => pictures[picture]![0]))];
  const loaded = new Map(await Promise.all(needed.map(async (page) => [page, await load(files[page]!.src)] as const)));
  return { sheet, at, placed, files, loaded };
}
interface Named { readonly name: string; readonly at?: Extra["at"] }
/** Milliseconds between two pictures of the decorations. */
const STEP = 50;
/** The first name is the figure, whose size counts. The others lie behind it or before it. */
async function draw(canvas: HTMLCanvasElement, name: string, behind: readonly Named[], before: readonly Named[], part: string, largest: number, isWanted: () => boolean): Promise<void> {
  const [main, ...others] = await Promise.all([{ name }, ...behind, ...before].map((one: Named) => layerOf(one.name, part, one.at)));
  if (!isWanted() || !main) return;
  const { sheet: { pictures, foot }, placed } = main;
  const corners = placed.flatMap(([picture, a, b, c, d, x, y]) => { const [, , , width, height] = pictures[picture]!; return [[x, y], [x + a * width, y + b * width], [x + c * height, y + d * height], [x + a * width + c * height, y + b * width + d * height]] as const; });
  if (corners.length === 0) return;
  const [left, right] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x))];
  const [top, bottom] = [Math.min(...corners.map(([, y]) => y)), Math.max(...corners.map(([, y]) => y))];
  const [footX, footY] = foot ?? [(left + right) / 2, bottom];
  const zoom = Math.min(SHARP * largest, (canvas.height * TALLEST) / (footY - top), canvas.width / (2 * Math.max(footX - left, right - footX)));
  const pen = canvas.getContext("2d")!;
  const back = others.slice(0, behind.length);
  const paint = (seconds: number): void => {
    pen.clearRect(0, 0, canvas.width, canvas.height);
    for (const { sheet, at, placed: still, files, loaded } of [...back, main, ...others.slice(behind.length)]) for (const [picture, a, b, c, d, x, y, alpha] of at ? sheet.frames[Math.floor(seconds * sheet.rate) % sheet.frames.length] ?? [] : still) {
      const [page, fromX, fromY, width, height] = sheet.pictures[picture]!;
      const [middle, ground] = sheet === main.sheet ? [footX, footY] : at ? [-at[0], -at[1]] : sheet.foot ?? [0, 0];
      /** A lighter page is smaller by its share. */
      const share = files[page]!.data.resolution;
      pen.setTransform(zoom * a, zoom * b, zoom * c, zoom * d, canvas.width / 2 + zoom * (x - middle), canvas.height * FOOT + zoom * (y - ground));
      pen.globalAlpha = alpha;
      pen.drawImage(loaded.get(page)!, fromX * share, fromY * share, width * share, height * share, 0, 0, width, height);
    }
    pen.resetTransform();
  };
  paint(0);
  if (!others.some(({ at }) => at)) return;
  const began = performance.now();
  const timer = setInterval(() => { if (isWanted() && canvas.isConnected) paint((performance.now() - began) / 1000); else clearInterval(timer); }, STEP);
}

const namesOf = (look: string | undefined, extras: readonly Extra[] = []): readonly Named[] => [...(look ? [{ look }] : []), ...extras].flatMap((one: { readonly look: string; readonly at?: Extra["at"] }) => { const name = sheetOf(one.look); return name ? [{ name, ...(one.at ? { at: one.at } : {}) }] : []; });
/** A place for one figure at a time. Showing the same one again does nothing. */
export class Figure {
  readonly view: HTMLCanvasElement;
  private shown = "";
  constructor(width: number, height: number, private readonly largest = LARGEST) {
    this.view = Object.assign(make("canvas", "figure"), { width: width * SHARP, height: height * SHARP });
    Object.assign(this.view.style, { width: `${width}px`, height: `${height}px` });
    this.view.ariaHidden = "true";
  }
  /** Behind and before the figure can lie the parts of a flyer. The figure looks to one of eight directions. */
  show(look: string, hue: number, { dir = 0, behind, before, under = [], over = [] }: { readonly dir?: number; readonly behind?: string; readonly before?: string; readonly under?: readonly Extra[]; readonly over?: readonly Extra[] } = {}): void {
    const key = [look, hue, dir, behind, before, ...[...under, ...over].map((extra) => extra.look)].join("|");
    if (key === this.shown) return;
    this.shown = key;
    this.view.getContext("2d")!.clearRect(0, 0, this.view.width, this.view.height);
    this.view.style.filter = hueFilter(hue);
    const name = sheetOf(look);
    if (name) draw(this.view, name, namesOf(behind, under), namesOf(before, over), `${dir}-0`, this.largest, () => this.shown === key).catch((error: unknown) => { if (this.shown === key) this.shown = ""; console.warn(String(error)); });
  }
}
