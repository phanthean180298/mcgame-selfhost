/** Packs finished pictures into the sheets of client-web, never heavier than the sheets they replace, and shows old and new side by side. */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { layOut } from "../../../../client-web/tools/pack/sheet.ts";
import { ART, FINE, IN_USE, movieOf, nameOf, openBrowser, readJson, rowsOf, SCREENS, sizeOf, urlOf, writeJson, writePicture, type Work } from "./shared.ts";

const BEST_QUALITY = 86;
/** How far see-through is told apart: four steps weigh much less than a soft edge, and nobody sees it. */
const CLEAR_STEP = 85;
const LARGEST = 2048;
/** The original as players load it: put aside when the figure was replaced, or still in use. Not `sheets-exact`, which is three times as heavy. */
const originalOf = (name: string, ending: string): string | undefined => [join(ART, "ban-cu/sheets", name + ending), join(IN_USE, "sheets", name + ending)].find((file) => existsSync(file));

export async function packFigures(work: Work, codes: readonly string[]): Promise<void> {
  const { page, browser } = await openBrowser();
  for (const code of codes.length ? codes : readdirSync(work.at("xong", ".")).filter((name) => /^\d+$/.test(name))) {
    const read = movieOf(code);
    const name = nameOf(code);
    await page.evaluate(async (urls: string[]) => { (window as any).fresh = await Promise.all(urls.map((window as any).kit.load)); }, read.pictures.map(({ id }) => urlOf(work.at("xong", code, `${id}.png`))));
    for (const { name: screen, dots } of SCREENS) {
      const box: number[][] = await page.evaluate(({ zoom }: any) => (window as any).fresh.map((image: any) => {
        const [made, pen] = (window as any).kit.canvas(image.width * zoom, image.height * zoom);
        pen.drawImage(image, 0, 0, made.width, made.height);
        const found = (window as any).kit.boxOf(made, 1, 2) ?? [0, 0, 1, 1];
        return [found[0], found[1], found[2] - found[0], found[3] - found[1]];
      }), { zoom: dots / FINE });
      const { spots, pages } = layOut(box.map(([, , width, height]) => ({ width: width!, height: height! })), LARGEST);
      if (pages.length > 1) throw new Error(`${code} needs more than one page`);
      writePicture(work.at("tam", "trang.png"), await page.evaluate(({ step, box, spots, size, zoom }: any) => {
        const { canvas, data } = (window as any).kit;
        const [made, pen] = canvas(...size);
        box.forEach(([x, y, width, height]: number[], at: number) => {
          const image = (window as any).fresh[at];
          const [small, brush] = canvas(image.width * zoom, image.height * zoom);
          brush.drawImage(image, 0, 0, small.width, small.height);
          pen.drawImage(small, x, y, width, height, spots[at].x, spots[at].y, width, height);
        });
        const all = pen.getImageData(0, 0, made.width, made.height);
        for (let at = 3; at < all.data.length; at += 4) all.data[at] = Math.round(all.data[at] / step) * step;
        pen.putImageData(all, 0, 0);
        return data(made);
      }, { step: CLEAR_STEP, box, spots, size: pages[0], zoom: dots / FINE }));
      const place = new Map(read.pictures.map(({ id }, at) => [id, at]));
      const base = work.at("dong-goi", screen, "sheets", name);
      writeJson(`${base}.json`, {
        rate: read.rate, foot: read.foot, head: read.head, pages: 1, parts: read.parts,
        pictures: box.map(([, , width, height], at) => [0, spots[at]!.x, spots[at]!.y, width, height]),
        frames: read.frames.map((frame) => frame.map(([id, a, b, c, d, tx, ty, alpha]) => {
          const at = place.get(id)!;
          const [x, y] = [box[at]![0]! / dots, box[at]![1]! / dots];
          return [at, a / dots, b / dots, c / dots, d / dots, tx + a * x + c * y, ty + b * x + d * y, alpha];
        })),
      });
      const before = originalOf(name, ".0.webp");
      const limit = before ? statSync(before).size : Infinity;
      const encode = (quality: number): Buffer => execFileSync("cwebp", ["-quiet", "-m", "4", "-sharp_yuv", "-q", String(quality), "-alpha_q", "100", work.at("tam", "trang.png"), "-o", "-"], { maxBuffer: 1e8 });
      let [low, over, best] = [0, BEST_QUALITY + 1, encode(BEST_QUALITY)];
      if (best.length > limit) { while (over - low > 2) { const middle = (low + over) >> 1; const made = encode(middle); if (made.length <= limit) { low = middle; best = made; } else over = middle; } } else low = BEST_QUALITY;
      writeFileSync(`${base}.0.webp`, best);
      console.log(name, screen, "quality", low, "old", limit, "new", sizeOf(`${base}.0.webp`), sizeOf(`${base}.0.webp`) > limit ? "TOO HEAVY" : "");
    }
  }
  await browser.close();
}

/** All actions, front above back, old above new; and the figure in every colour the game gives it. */
export async function compareFigure(work: Work, code: string): Promise<void> {
  const name = nameOf(code);
  const before = originalOf(name, ".0.webp");
  if (!before) throw new Error(`no packed original of ${code}`);
  const pair = [before.replace(".0.webp", ".json"), work.at("dong-goi/may-tinh/sheets", `${name}.json`)].map((file) => ({ about: readJson<any>(file), url: urlOf(file.replace(".json", ".0.webp")) }));
  const rows = ["TBL_CREATURE", "TBL_NPC"].flatMap((table) => rowsOf(table).filter(({ resCode }) => resCode === code));
  const colours = [...new Map(rows.map(({ colorCode, brightCode, name: called }) => [`${Number(colorCode) || 0}/${Number(brightCode) || 0}`, called])).entries()];
  const { page, browser } = await openBrowser();
  const made = await page.evaluate(async ({ pair, colours }: any) => {
    const { load, canvas, data } = (window as any).kit;
    for (const one of pair) one.image = await load(one.url);
    const draw = (pen: any, { about, image }: any, frame: number, x: number, y: number, zoom: number, hue = 0, light = 0): void => {
      pen.save();
      pen.filter = `hue-rotate(${hue}deg) brightness(${light || 100}%)`;
      for (const [at, a, b, c, d, tx, ty, alpha] of about.frames[frame]) {
        const [, left, top, width, height] = about.pictures[at];
        pen.setTransform(zoom * a, zoom * b, zoom * c, zoom * d, x + zoom * (tx - about.foot[0]), y + zoom * (ty - about.foot[1]));
        pen.globalAlpha = alpha;
        pen.drawImage(image, left, top, width, height, 0, 0, width, height);
      }
      pen.restore();
    };
    const [foot] = [pair[0].about.foot];
    const [wide, high] = [Math.max(180, foot[0] * 2 * 1.6), Math.max(170, foot[1] * 1.6 + 90)];
    const paper = (columns: number, lines: number): any => { const [made, pen] = canvas(columns * wide, lines * high); pen.fillStyle = "#7d8a62"; pen.fillRect(0, 0, made.width, made.height); return [made, pen]; };
    const [actions, pen] = paper(8, 4);
    ["0", "4"].forEach((side, line) => { for (let action = 0; action < 8; action++) pair.forEach((one: any, row: number) => { const part = one.about.parts[`${side}-${action}`]; if (part) draw(pen, one, part[0] + (3 % part[1]), (action + 0.5) * wide, (line * 2 + row + 1) * high - 65, 1.5); }); });
    const [shades, brush] = paper(Math.max(1, colours.length), 2);
    colours.forEach(([colour, called]: string[], at: number) => {
      const [hue, light] = colour!.split("/").map(Number);
      pair.forEach((one: any, row: number) => draw(brush, one, 0, (at + 0.5) * wide, (row + 1) * high - 65, 1.5, hue, light));
      brush.fillStyle = "#fff"; brush.font = "bold 14px sans-serif"; brush.textAlign = "center";
      brush.fillText(`${called} ${colour}`, (at + 0.5) * wide, 18, wide - 8);
    });
    return [data(actions), data(shades)];
  }, { pair, colours });
  await browser.close();
  writePicture(work.at("xem", `tu-the-${code}.png`), made[0]);
  writePicture(work.at("xem", `mau-${code}.png`), made[1]);
  console.log("look at", work.at("xem", `tu-the-${code}.png`), "and", work.at("xem", `mau-${code}.png`));
}

/** Portraits of 100 x 100. The square is given by its middle, its top and its side, in parts of the width, height and width of the figure. A portrait drawn for itself (`ra/chan-dung-<name>.png`) comes before the figure. */
export async function cutPortrait(work: Work, code: string, icon: string, square: readonly number[]): Promise<void> {
  const [middle = 0.5, top = 0, side = 1] = square;
  const name = nameOf(icon).replace("creature/", "");
  const old = [join(ART, "ban-cu/icons/creature", `${name}.jpg`), join(IN_USE, "icons/creature", `${name}.jpg`)].find((file) => existsSync(file));
  const { page, browser } = await openBrowser();
  const [first] = movieOf(code).pictures;
  const own = work.at("ra", `chan-dung-${name}.png`);
  const made = await page.evaluate(async ({ url, old, middle, top, side }: any) => {
    const { load, canvas, boxOf, data } = (window as any).kit;
    const image = await load(url);
    const [left, up, right, down] = boxOf(image, 1, 90);
    const [made, pen] = canvas(100, 100);
    pen.fillStyle = "#0a1512"; pen.fillRect(0, 0, 100, 100);
    pen.beginPath(); pen.roundRect(2, 2, 96, 96, 5); pen.clip();
    const ground = pen.createRadialGradient(50, 45, 5, 50, 50, 72);
    ground.addColorStop(0, "#5a5a44"); ground.addColorStop(1, "#2c2d20");
    pen.fillStyle = ground; pen.fillRect(0, 0, 100, 100);
    const width = side * (right - left);
    pen.drawImage(image, left + middle * (right - left) - width / 2, up + top * (down - up), width, width, 2, 2, 96, 96);
    const [proof, both] = canvas(410, 200);
    if (old) both.drawImage(await load(old), 0, 0, 200, 200);
    both.drawImage(made, 210, 0, 200, 200);
    return [data(made), data(proof)];
  }, { url: urlOf(existsSync(own) ? own : work.at("xong", code, `${first!.id}.png`)), old: old && urlOf(old), middle, top, side });
  await browser.close();
  const [png, out] = [work.at("tam", "chan-dung.png"), work.at("chan-dung/art/icons/creature", `${name}.jpg`)];
  writePicture(png, made[0]);
  writePicture(work.at("xem", `chan-dung-${name}.png`), made[1]);
  const limit = old ? statSync(old).size : Infinity;
  for (let quality = 88; quality > 24; quality -= 2) {
    execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", String(quality), png, "--out", out], { stdio: "ignore" });
    if (sizeOf(out) <= limit) break;
  }
  console.log(name, "old", limit, "new", sizeOf(out));
}
