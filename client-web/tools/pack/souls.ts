/** The pictures of the soul gems, each a short film: its frames lie side by side in one strip, so that style sheets alone can play it. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { Animation } from "../../../client-demo/tools/original/movies.ts";
import { fileOf, original, pathOf, rowsOf } from "./names.ts";

/** The place of a gem, and how much finer it is drawn. */
const [SIDE, FINE] = [66, 2];
const QUALITY = "88";

export async function packSoulPictures(page: Page, save: (name: string, data: string | Buffer) => void, share: (path: string, file: string) => void): Promise<number> {
  share("souls/ground.jpg", fileOf("resource/ui/soulBG.jpg")!);
  const folder = mkdtempSync(join(tmpdir(), "souls-"));
  const codes = [...new Set(rowsOf("TBL_PET_SOUL").map(({ iconCode }) => iconCode ?? ""))];
  const films: Record<string, number> = {};
  for (const code of codes) {
    const path = pathOf(code);
    const file = path && original(`resource/${path}_NEW.swf`);
    if (!file) throw new Error(`${code} has no picture`);
    const film = new Animation(file);
    const count = film.movie.tags.filter((tag) => tag.code === 1).length;
    const frames = Array.from({ length: count }, (_, index) => {
      const drawn = film.frame(index + 1)!.toString().replace(/width="[^"]*" height="[^"]*" viewBox="[^"]*"/, `width="${SIDE * FINE}" height="${SIDE * FINE}" viewBox="${-SIDE / 2} ${-SIDE / 2} ${SIDE} ${SIDE}"`);
      return `data:image/svg+xml;base64,${Buffer.from(drawn).toString("base64")}`;
    });
    const strip = await page.evaluate(async ({ frames, side }) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: side * frames.length, height: side });
      const pen = canvas.getContext("2d")!;
      for (const [index, src] of frames.entries()) {
        const picture = Object.assign(new Image(), { src });
        await picture.decode();
        pen.drawImage(picture, index * side, 0);
      }
      return canvas.toDataURL("image/png").split(",")[1]!;
    }, { frames, side: SIDE * FINE });
    const [from, to] = [join(folder, "a.png"), join(folder, "b.webp")];
    writeFileSync(from, Buffer.from(strip, "base64"));
    execFileSync("cwebp", ["-quiet", "-q", QUALITY, "-m", "6", from, "-o", to]);
    const name = /(\d+)\.swf$/.exec(path!)![1]!;
    save(`souls/${name}.webp`, readFileSync(to));
    films[name] = count;
  }
  rmSync(folder, { recursive: true });
  save("data/soulFilms.json", JSON.stringify(films));
  return codes.length;
}
