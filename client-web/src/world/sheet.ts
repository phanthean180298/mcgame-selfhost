/** A packed animation: textures on a few sheets, and for each frame where they go. Loaded once and shared by all who look the same. */
import { Assets, Rectangle, Texture } from "pixi.js";
import { sheetPictures } from "./pictures.ts";

type Placing = readonly [picture: number, a: number, b: number, c: number, d: number, tx: number, ty: number, alpha: number];
interface Packed {
  readonly rate: number;
  readonly foot?: readonly [number, number];
  readonly head?: number;
  readonly pages: number;
  readonly parts: Readonly<Record<string, readonly [number, number]>>;
  readonly pictures: readonly (readonly [page: number, x: number, y: number, width: number, height: number])[];
  readonly frames: readonly (readonly Placing[])[];
}
export interface Sheet extends Omit<Packed, "pictures" | "pages"> { readonly textures: readonly Texture[] }

const known = new Map<string, Promise<Sheet>>();

export function loadSheet(name: string): Promise<Sheet> {
  const before = known.get(name);
  if (before) return before;
  const made = read(name);
  known.set(name, made);
  made.catch(() => known.delete(name));
  return made;
}
async function read(name: string): Promise<Sheet> {
  const answer = await fetch(`/art/sheets/${name}.json`);
  if (!answer.ok) throw new Error(`${name} has not been packed`);
  const { pictures, pages, ...rest } = (await answer.json()) as Packed;
  const sheets = await Promise.all((await sheetPictures(name, pages)).map((picture) => Assets.load<Texture>(picture)));
  return { ...rest, textures: pictures.map(([page, x, y, width, height]) => new Texture({ source: sheets[page]!.source, frame: new Rectangle(x, y, width, height) })) };
}
