/** A packed animation: textures on a few sheets, and for each frame where they go. Loaded once and shared by all who look the same. */
import { Assets, Rectangle, Texture } from "pixi.js";
import { sheetFile, sheetPictures } from "./pictures.ts";
import { isPlain, painted, PLAIN, shadeKey, type Shade } from "./shade.ts";

type Placing = readonly [picture: number, a: number, b: number, c: number, d: number, tx: number, ty: number, alpha: number];
export interface Packed {
  readonly rate: number;
  readonly foot?: readonly [number, number];
  readonly head?: number;
  readonly pages: number;
  readonly parts: Readonly<Record<string, readonly [number, number]>>;
  readonly pictures: readonly (readonly [page: number, x: number, y: number, width: number, height: number])[];
  readonly frames: readonly (readonly Placing[])[];
}
export interface Sheet extends Omit<Packed, "pictures" | "pages"> { readonly textures: readonly Texture[] }

interface Known { readonly sheet: Promise<Sheet>; readonly asked: number }
/** Sheets stay for this many map changes after somebody last asked for them. */
const STAY = 2;
const known = new Map<string, Known>();
let changes = 0;

/** Figures in another colour get their own painted pages, shared by all of that colour. */
export function loadSheet(name: string, shade: Shade = PLAIN): Promise<Sheet> {
  const key = shadeKey(name, shade);
  const made = known.get(key)?.sheet ?? (isPlain(shade) ? read(name) : loadSheet(name).then((sheet) => ({ ...sheet, textures: painted(sheet.textures, shade) })));
  known.set(key, { sheet: made, asked: changes });
  made.catch(() => known.delete(key));
  return made;
}
/** On a new map: gives back the memory of figures that have not been met for a while. The set holds the keys of what is still worn. */
export function changeMap(inUse: ReadonlySet<string>): void {
  changes += 1;
  for (const [name, { sheet, asked }] of known) {
    if (inUse.has(name) || changes - asked <= STAY) continue;
    known.delete(name);
    sheet.then(({ textures }) => letGo(name, textures)).catch((error: unknown) => console.warn(String(error)));
  }
}
/** The middle of everything an animation draws in all its frames. */
export function middleOf({ frames, textures }: Pick<Sheet, "frames" | "textures">): readonly [number, number] {
  const corners = frames.flatMap((frame) => frame.flatMap(([picture, a, b, c, d, tx, ty]) => {
    const { width, height } = textures[picture]!;
    return [[0, 0], [width, 0], [0, height], [width, height]].map(([x, y]) => [a * x! + c * y! + tx, b * x! + d * y! + ty] as const);
  }));
  if (corners.length === 0) return [0, 0];
  const half = (at: 0 | 1): number => (corners.reduce((least, one) => Math.min(least, one[at]), Infinity) + corners.reduce((most, one) => Math.max(most, one[at]), -Infinity)) / 2;
  return [half(0), half(1)];
}
async function letGo(name: string, textures: readonly Texture[]): Promise<void> {
  const pages = new Set(textures.map(({ source }) => source));
  const isPainted = name.includes("|");
  for (const texture of textures) texture.destroy();
  if (isPainted) for (const page of pages) page.destroy();
  else await Assets.unload((await sheetPictures(name, pages.size)).map(({ src }) => src));
}
async function read(name: string): Promise<Sheet> {
  const answer = await fetch(await sheetFile(name));
  if (!answer.ok) throw new Error(`${name} has not been packed`);
  const { pictures, pages, ...rest } = (await answer.json()) as Packed;
  const sheets = await Promise.all((await sheetPictures(name, pages)).map((picture) => Assets.load<Texture>(picture)));
  return { ...rest, textures: pictures.map(([page, x, y, width, height]) => new Texture({ source: sheets[page]!.source, frame: new Rectangle(x, y, width, height) })) };
}
