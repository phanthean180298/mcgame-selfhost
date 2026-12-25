/** Folders, files and the browser that all steps share. */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileOf, pathOf, ROOT, rowsOf } from "../../../../client-web/tools/pack/names.ts";
import { readMovie, type Read } from "../../../../client-web/tools/pack/movie.ts";

export { ROOT, rowsOf };
export const ART = process.env.CLIENT_WEB_ART ?? join(homedir(), "Documents/mcgame-art");
export const FILES = process.env.CLIENT_WEB_FILES ?? join(homedir(), "Library/Caches/mcgame-client-web");
export const IN_USE = join(FILES, "public/art");
export const SCREENS = [{ name: "dien-thoai", dots: 1 }, { name: "may-tinh", dots: 1.5 }] as const;
/** Finished pictures are kept at four times the size of the original. */
export const FINE = 4;

export interface Work { readonly map: number; readonly at: (...parts: string[]) => string }
export function workOf(map: number): Work {
  const home = process.env.REDRAW_FOLDER ?? join(ART, `ban-do-${map}`);
  return { map, at: (...parts) => { const file = join(home, ...parts); mkdirSync(dirname(file), { recursive: true }); return file; } };
}
export const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8")) as T;
export const writeJson = (file: string, data: unknown): void => writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
export const sizeOf = (file: string): number => (existsSync(file) ? statSync(file).size : 0);
const TYPES: Readonly<Record<string, string>> = { jpg: "jpeg", svg: "svg+xml" };
export function urlOf(file: string): string {
  const ending = file.split(".").pop()!;
  return `data:image/${TYPES[ending] ?? ending};base64,${readFileSync(file).toString("base64")}`;
}
export const writePicture = (file: string, base64: string): void => writeFileSync(file, Buffer.from(base64, "base64"));

/** creature/NPC_CRE_000016 for 2060100000016 */
export const nameOf = (code: string): string => pathOf(code)!.replace(/\.\w+$/, "");
export const movieFile = (code: string): string | undefined => fileOf(`resource/${pathOf(code)}`);
export function movieOf(code: string): Read {
  const file = movieFile(code);
  if (!file) throw new Error(`no original file for ${code}`);
  return readMovie(readFileSync(file));
}

/** The browser does all the drawing. `kit` is what every page gets: loading a picture, a canvas, and the box around what is drawn. */
/** A browser that Playwright left on this computer, whatever its version. Chrome itself sometimes fails to start or hangs while many copies of it run, so it is only the second choice. */
export async function launch(): Promise<any> {
  const { chromium } = createRequire(join(ROOT, "client-demo/"))("@playwright/test");
  const home = join(homedir(), "Library/Caches/ms-playwright");
  const shell = (existsSync(home) ? readdirSync(home) : []).filter((name) => name.startsWith("chromium_headless_shell-")).sort().reverse()
    .flatMap((name) => readdirSync(join(home, name)).map((folder) => join(home, name, folder, "chrome-headless-shell"))).find((file) => existsSync(file));
  return chromium.launch({ timeout: 30_000, ...(shell ? { executablePath: shell } : { channel: "chrome" }) });
}
export async function openBrowser(): Promise<{ page: any; browser: any }> {
  const browser = await launch();
  const page = await browser.newPage();
  await useKit(page);
  return { page, browser };
}
export async function useKit(page: any): Promise<void> {
  await page.evaluate(() => {
    const canvas = (width: number, height: number): any => {
      const made = document.createElement("canvas");
      [made.width, made.height] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
      const pen = made.getContext("2d", { willReadFrequently: true })!;
      pen.imageSmoothingQuality = "high";
      return [made, pen];
    };
    (window as any).kit = {
      canvas,
      load: async (src: string) => { const image = new Image(); image.src = src; await image.decode(); return image; },
      data: (made: HTMLCanvasElement) => made.toDataURL().split(",")[1],
      boxOf: (image: any, zoom: number, solid: number) => {
        const [made, pen] = canvas(image.width * zoom, image.height * zoom);
        pen.drawImage(image, 0, 0, made.width, made.height);
        const { data } = pen.getImageData(0, 0, made.width, made.height);
        const box = [made.width, made.height, 0, 0] as number[];
        for (let y = 0; y < made.height; y++) for (let x = 0; x < made.width; x++) if (data[(y * made.width + x) * 4 + 3] > solid) {
          box[0] = Math.min(box[0]!, x); box[1] = Math.min(box[1]!, y); box[2] = Math.max(box[2]!, x + 1); box[3] = Math.max(box[3]!, y + 1);
        }
        return box[2]! > box[0]! ? box.map((side) => side / zoom) : undefined;
      },
    };
  });
}
/** Runs at most `most` at once. */
export async function inTurns<T>(all: readonly T[], most: number, act: (one: T) => Promise<void>): Promise<void> {
  const queue = [...all];
  await Promise.all(Array.from({ length: Math.min(most, queue.length) }, async () => { for (let one = queue.shift(); one !== undefined; one = queue.shift()) await act(one); }));
}
