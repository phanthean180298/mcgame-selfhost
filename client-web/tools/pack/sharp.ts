/** Sharper pictures in place of the originals. They may have any size: a picture is still shown as large as the original one was. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Page } from "@playwright/test";
import { SHARP, SOURCES } from "../../folders.ts";
import type { Read, Source } from "./movie.ts";

const KINDS: Readonly<Record<string, string>> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg" };
type Size = Pick<Source, "width" | "height"> & Partial<Source>;

/** The sharper file for a name without ending, such as maps/3. */
export const sharpOf = (name: string): string | undefined => Object.keys(KINDS).map((ending) => join(SHARP, `${name}.${ending}`)).find((path) => existsSync(path));

/** Gives pictures another size and changes the frames so that nothing on the screen moves or grows. */
export function resize(read: Read, sizes: ReadonlyMap<number, Size>): Read {
  const factors = new Map(read.pictures.map(({ id, width, height }) => { const size = sizes.get(id); return [id, size ? [width / size.width, height / size.height] as const : [1, 1] as const]; }));
  return {
    ...read,
    pictures: read.pictures.map((picture) => ({ ...picture, ...sizes.get(picture.id) })),
    frames: read.frames.map((frame) => frame.map(([id, a, b, c, d, tx, ty, alpha]) => { const [x, y] = factors.get(id) ?? [1, 1]; return [id, a * x, b * x, c * y, d * y, tx, ty, alpha] as const; })),
  };
}
export async function sharpen(page: Page, name: string, read: Read): Promise<Read> {
  const urls = read.pictures.flatMap(({ id }) => {
    const path = sharpOf(`${name}/${id}`);
    return path ? [[id, `data:${KINDS[path.split(".").at(-1)!]};base64,${readFileSync(path).toString("base64")}`] as const] : [];
  });
  if (urls.length === 0) return read;
  const sizes = await page.evaluate((all) => Promise.all(all.map(async ([id, url]) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return [id, { width: image.naturalWidth, height: image.naturalHeight, url }] as const;
  })), urls);
  return resize(read, new Map(sizes));
}
/** Writes the pictures of one animation out, named by their numbers, for someone to work on. */
export function writeSources(name: string, read: Read): number {
  for (const { id, url } of read.pictures) {
    const [, kind, form, data] = /^data:image\/([a-z]+)[^;,]*(;base64)?,(.*)$/s.exec(url)!;
    const path = join(SOURCES, name, `${id}.${kind === "jpeg" ? "jpg" : kind}`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, form ? Buffer.from(data!, "base64") : decodeURIComponent(data!));
  }
  return read.pictures.length;
}
