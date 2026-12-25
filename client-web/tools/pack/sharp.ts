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

/** Where a cut picture lies in its whole one. */
export interface Cut extends Source { readonly left: number; readonly top: number; readonly whole: readonly [width: number, height: number] }
export type Box = readonly [left: number, top: number, width: number, height: number];
/** Leaves out the empty borders and moves the frames, so that everything stays in its place. */
export function cutTo(read: Read, boxes: ReadonlyMap<number, Box>): Read & { readonly pictures: readonly Cut[] } {
  return {
    ...read,
    pictures: read.pictures.map((picture) => {
      const [left, top, width, height] = boxes.get(picture.id)!;
      return { ...picture, left, top, width, height, whole: [picture.width, picture.height] as const };
    }),
    frames: read.frames.map((frame) => frame.map(([id, a, b, c, d, tx, ty, alpha]) => { const [left, top] = boxes.get(id) ?? [0, 0]; return [id, a, b, c, d, tx + a * left + c * top, ty + b * left + d * top, alpha] as const; })),
  };
}
/** Most figures stand in the middle of a large empty picture, so this saves most of the memory. */
export async function trim(page: Page, read: Read): Promise<ReturnType<typeof cutTo>> {
  const boxes = await page.evaluate((pictures) => Promise.all(pictures.map(async ({ id, url, width, height }) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const [w, h] = [Math.max(1, Math.ceil(width)), Math.max(1, Math.ceil(height))];
    const pen = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(image, 0, 0, width, height);
    const dots = new Uint32Array(pen.getImageData(0, 0, w, h).data.buffer);
    let [left, top, right, bottom] = [w, h, -1, -1];
    for (let y = 0, at = 0; y < h; y++) for (let x = 0; x < w; x++, at++) if (dots[at]! >>> 24) {
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      bottom = y;
    }
    if (right < 0) return [id, [0, 0, 1, 1]] as const;
    /** One empty dot stays around it for soft edges. */
    [left, top, right, bottom] = [Math.max(0, left - 1), Math.max(0, top - 1), Math.min(w - 1, right + 1), Math.min(h - 1, bottom + 1)];
    return [id, [left, top, right - left + 1, bottom - top + 1]] as const;
  })), read.pictures.map(({ id, url, width, height }) => ({ id, url, width, height })));
  return cutTo(read, new Map(boxes));
}
