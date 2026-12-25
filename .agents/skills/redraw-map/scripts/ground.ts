/** The ground of a map: tiles to draw, joining them, the covers that hide people, and files no heavier than the old ones. */
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { inflateSync } from "node:zlib";
import { ART, IN_USE, openBrowser, readJson, sizeOf, urlOf, writeJson, writePicture, type Work } from "./shared.ts";
import { realPlaces } from "./places.ts";

/** New dots for each old one. */
const FINER = 1.6;
const [TILE_WIDE, TILE_HIGH] = [960, 640];
const [LEAP_WIDE, LEAP_HIGH] = [780, 480];
/** Below this quality the ground is made smaller instead. */
const LOWEST_GOOD = 27;
const SMALLER = [1, 0.87, 0.77, 0.7];
const GROUND_QUALITIES = [10, 12, 14, 16, 18, 20, 22, 25, 27, 30, 32, 35, 40, 45, 50, 55];
/** A very wide picture would fill the memory of a graphics card. */
const WIDEST = 5000;
const SIZES = [{ screen: "may-tinh", dots: FINER }, { screen: "dien-thoai", dots: 1 }];
const start = promisify(execFile);
const GATE = "SITEM_SPAWN";
const BEHIND = 0;
/** Lamps whose light is part of their own picture: cut out of the ground they would lose it. */
const GLOWING = ["SITEM_HOUSE_000013"];
interface Thing { readonly id: number; readonly x: number; readonly y: number; readonly layer: number; readonly sheet?: string }
interface MapFile { readonly width: number; readonly height: number; readonly ground?: readonly [number, number]; readonly things: readonly Thing[] }
interface Cover { readonly k: string; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly cut: { readonly sheet: string; readonly box: readonly number[] } }

/** The original stays readable after the new ground is in use. */
const oldFile = (name: string): string => [join(ART, "ban-cu", name), join(IN_USE, name)].find((file) => existsSync(file))!;
const mapOf = (work: Work): MapFile => readJson<MapFile>(oldFile(`maps/${work.map}.json`));
const startsOf = (length: number, tile: number, leap: number): readonly number[] => {
  const count = Math.max(1, Math.ceil((length - tile) / leap) + 1);
  return Array.from({ length: count }, (_, at) => (count === 1 ? 0 : Math.round(((length - tile) * at) / (count - 1) / 5) * 5));
};
export async function cutTiles(work: Work, self: boolean): Promise<void> {
  const { width, height } = mapOf(work);
  const [columns, lines] = [startsOf(width, TILE_WIDE, LEAP_WIDE), startsOf(height, TILE_HIGH, LEAP_HIGH)];
  const { page, browser } = await openBrowser();
  await page.evaluate(async (url: string) => { (window as any).old = await (window as any).kit.load(url); }, urlOf(oldFile(`maps/${work.map}.jpg`)));
  for (const [line, y] of lines.entries()) for (const [column, x] of columns.entries()) {
    const made = await page.evaluate(({ x, y, width, finer, tile }: any) => {
      const { canvas, data } = (window as any).kit;
      const [made, pen] = canvas(tile[0] * finer, tile[1] * finer);
      const share = (window as any).old.naturalWidth / width;
      pen.drawImage((window as any).old, x * share, y * share, tile[0] * share, tile[1] * share, 0, 0, made.width, made.height);
      return data(made);
    }, { x, y, width, finer: FINER, tile: [TILE_WIDE, TILE_HIGH] });
    writePicture(work.at("mau", `o-${line}-${column}.png`), made);
    if (self) writePicture(work.at("ra", `o-${line}-${column}.png`), made);
  }
  await browser.close();
  writeJson(work.at("o.json"), { width, height, columns, lines });
  console.log(`${columns.length * lines.length} tiles: ${columns.length} columns, ${lines.length} rows`);
}

/** Joins the tiles where they differ least. */
export async function joinTiles(work: Work): Promise<void> {
  const { width, height, columns, lines } = readJson<{ width: number; height: number; columns: number[]; lines: number[] }>(work.at("o.json"));
  const { page, browser } = await openBrowser();
  /** One by one: all tiles of a big map in one message close the page. */
  for (const line of lines.keys()) for (const column of columns.keys()) {
    await page.evaluate(({ url, line }: any) => { const rows = ((window as any).tiles ??= []); (rows[line] ??= []).push(url); }, { url: urlOf(work.at("ra", `o-${line}-${column}.png`)), line });
  }
  const made = await page.evaluate(joinAll, { columns: columns.map((x) => x * FINER), lines: lines.map((y) => y * FINER), tile: [TILE_WIDE * FINER, TILE_HIGH * FINER], size: [width * FINER, height * FINER] });
  await browser.close();
  writePicture(work.at("ban-do", "nen.png"), made.picture);
  console.log("ground", made.size.join(" x "), "| difference along the seams, of 255:", made.costs.join(" "), "| up to 10 is good, look at the higher ones");
}
async function joinAll({ columns, lines, tile, size }: any): Promise<any> {
  const { load, canvas, data } = (window as any).kit;
  const [SOFT, FAR] = [8, 5000];
  const costs: number[] = [];
  const read = async (url: string): Promise<any> => { const [, pen] = canvas(...tile); pen.drawImage(await load(url), 0, 0, ...tile); return { w: tile[0], h: tile[1], d: pen.getImageData(0, 0, ...tile).data }; };
  const turn = (one: any): any => { const d = new Uint8ClampedArray(one.d.length); for (let y = 0; y < one.h; y++) for (let x = 0; x < one.w; x++) for (let part = 0; part < 4; part++) d[(x * one.h + y) * 4 + part] = one.d[(y * one.w + x) * 4 + part]; return { w: one.h, h: one.w, d }; };
  const join = (left: any, right: any, start: number): any => {
    const [lap, high, wide] = [left.w - start, left.h, start + right.w];
    const [sum, from] = [new Float32Array(lap * high), new Int8Array(lap * high)];
    for (let y = 0; y < high; y++) for (let x = 0; x < lap; x++) {
      const [i, j] = [(y * left.w + start + x) * 4, (y * right.w + x) * 4];
      let value = x < SOFT || x >= lap - SOFT ? FAR : 0;
      for (let part = 0; part < 3; part++) value += Math.abs(left.d[i + part] - right.d[j + part]);
      let least = y ? Infinity : 0;
      if (y) for (let step = -1; step < 2; step++) if (x + step >= 0 && x + step < lap && sum[(y - 1) * lap + x + step]! < least) { least = sum[(y - 1) * lap + x + step]!; from[y * lap + x] = step; }
      sum[y * lap + x] = value + least;
    }
    let at = 0;
    for (let x = 0; x < lap; x++) if (sum[(high - 1) * lap + x]! < sum[(high - 1) * lap + at]!) at = x;
    costs.push(Math.round(sum[(high - 1) * lap + at]! / high / 3));
    const cut: number[] = [];
    for (let y = high - 1; y >= 0; y--) { cut[y] = at; at += from[y * lap + at]!; }
    const d = new Uint8ClampedArray(wide * high * 4);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const share = Math.min(1, Math.max(0, (x - start - cut[y]! + SOFT / 2) / SOFT));
      const [i, j, to] = [(y * left.w + x) * 4, (y * right.w + x - start) * 4, (y * wide + x) * 4];
      for (let part = 0; part < 4; part++) d[to + part] = (share < 1 ? left.d[i + part] * (1 - share) : 0) + (share > 0 ? right.d[j + part] * share : 0);
    }
    return { w: wide, h: high, d };
  };
  let whole: any;
  for (const [line, row] of (window as any).tiles.entries()) {
    let strip = await read(row[0]);
    for (let column = 1; column < row.length; column++) strip = join(strip, await read(row[column]), Math.round(columns[column]));
    const turned = turn(strip);
    whole = whole ? join(whole, turned, Math.round(lines[line])) : turned;
  }
  whole = turn(whole);
  const [full, pen] = canvas(whole.w, whole.h);
  pen.putImageData(new ImageData(whole.d, whole.w, whole.h), 0, 0);
  const [made, final] = canvas(...size);
  final.drawImage(full, 0, 0);
  return { size: [made.width, made.height], costs, picture: data(made) };
}

/** Cuts what hides people out of the new ground: the old outline is moved and stretched until its rim lies on the dark lines. Draws the walkable area over the new map. */
export async function cutCovers(work: Work): Promise<void> {
  const map = mapOf(work);
  const covers = map.things.flatMap((thing) => {
    if (thing.layer === BEHIND || !thing.sheet || thing.sheet.includes(GATE) || GLOWING.some((lamp) => thing.sheet!.endsWith(lamp))) return [];
    const about = readJson<any>(oldFile(`sheets/${thing.sheet}.json`));
    const [[place]] = about.frames;
    const [, left, top, width, height] = about.pictures[place[0]];
    if (about.frames.length > 1) console.warn(`${thing.sheet} moves: only its first picture is used, look at it`);
    return [{ k: `${thing.sheet.replace("item/", "")}-${thing.id}`, x: thing.x + place[5], y: thing.y + place[6], w: width * place[1], h: height * place[4], cut: [left, top, width, height], sheet: thing.sheet, url: urlOf(oldFile(`sheets/${thing.sheet}.0.webp`)) }];
  });
  const walk = map.ground ? [...inflateSync(readFileSync(oldFile(`maps/${work.map}.bin`)))] : [];
  const { page, browser } = await openBrowser();
  const places = await realPlaces(page, urlOf(oldFile(`maps/${work.map}.jpg`)), covers, [map.width, map.height]);
  const placed = covers.map((cover, index) => ({ ...cover, x: cover.x + places[index]![0], y: cover.y + places[index]![1] }));
  places.forEach(([x, y], index) => { if (x || y) console.log(`${covers[index]!.k} is painted ${x} ${y} away from its place in the list; the cover goes there`); });
  const made = await page.evaluate(coverAll, { ground: urlOf(work.at("ban-do", "nen.png")), covers: placed, walk, wide: map.ground?.[0] ?? 0, size: [map.width, map.height], finer: FINER });
  await browser.close();
  const list: Cover[] = made.covers.map(({ picture, ...cover }: any) => { writePicture(work.at("tam/che", `${cover.k}.png`), picture); return cover; });
  writeJson(work.at("ban-do", "che.json"), list);
  writePicture(work.at("xem", "che.png"), made.proof);
  writePicture(work.at("xem", "vung-di.jpg"), made.walk);
  console.log(made.fit.join("\n"));
  console.log("look at", work.at("xem", "che.png"), "and", work.at("xem", "vung-di.jpg"));
}
async function coverAll({ ground, covers, walk, wide, size, finer }: any): Promise<any> {
  const { load, canvas, data } = (window as any).kit;
  const map = await load(ground);
  const [EDGE, LARGE] = [8, 100];
  const [proof, sheet] = canvas(1600, Math.max(300, Math.ceil(covers.length / 4) * 300));
  sheet.fillStyle = "#f0f"; sheet.fillRect(0, 0, proof.width, proof.height);
  const [made, fit]: [any[], string[]] = [[], []];
  for (const [index, cover] of covers.entries()) {
    const image = await load(cover.url);
    const [w, h] = [Math.ceil(cover.w * finer) + 2 * EDGE, Math.ceil(cover.h * finer) + 2 * EDGE];
    const [left, top] = [Math.round(cover.x * finer) - EDGE, Math.round(cover.y * finer) - EDGE];
    const [old, pen] = canvas(w, h);
    pen.drawImage(image, ...cover.cut, EDGE, EDGE, cover.w * finer, cover.h * finer);
    const mask = pen.getImageData(0, 0, w, h).data;
    const [piece, brush] = canvas(w, h);
    brush.drawImage(map, -left, -top);
    const dots = brush.getImageData(0, 0, w, h).data;
    const rim: [number, number][] = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const at = y * w + x; if (mask[at * 4 + 3]! > 127 && [at - 1, at + 1, at - w, at + w].some((next) => mask[next * 4 + 3]! <= 127)) rim.push([x - w / 2, y - h / 2]); }
    const sizes = w > LARGE ? [0.97, 0.985, 1, 1.015, 1.03, 1.045, 1.06] : [1];
    const moves = [-6, -4, -2, 0, 2, 4, 6];
    let best = [Infinity, 1, 1, 0, 0];
    for (const sx of sizes) for (const sy of sizes) for (const dx of moves) for (const dy of moves) {
      let [sum, count] = [0, 0];
      for (const [x, y] of rim) {
        const [px, py] = [Math.round(x * sx + w / 2 + dx), Math.round(y * sy + h / 2 + dy)];
        const at = (py * w + px) * 4;
        if (px < 0 || py < 0 || px >= w || py >= h || !dots[at + 3]) continue;
        sum += dots[at]! * 0.3 + dots[at + 1]! * 0.6 + dots[at + 2]! * 0.1;
        count++;
      }
      const value = sum / count + 0.4 * (Math.abs(dx) + Math.abs(dy)) + 60 * (Math.abs(sx - 1) + Math.abs(sy - 1));
      if (count > rim.length * 0.4 && value < best[0]!) best = [value, sx, sy, dx, dy];
    }
    const [, sx, sy, dx, dy] = best as [number, number, number, number, number];
    const [stencil, shape] = canvas(w, h);
    shape.translate(w / 2 + dx, h / 2 + dy); shape.scale(sx, sy); shape.translate(-w / 2, -h / 2); shape.drawImage(old, 0, 0);
    /** Four steps of see-through weigh far less than a soft edge. */
    const edge = shape.getImageData(0, 0, w, h).data;
    const cut = brush.getImageData(0, 0, w, h);
    for (let at = 3; at < edge.length; at += 4) cut.data[at] = cut.data[at] ? Math.round(Math.min(255, Math.max(0, (edge[at]! - 128) * 2 + 128)) / 85) * 85 : 0;
    brush.putImageData(cut, 0, 0);
    fit.push(`${cover.k}: size ${sx} ${sy}, moved ${dx} ${dy}`);
    /** The same outline once more, as a box on the map: the client cuts the piece out of the ground itself. */
    const box = [(left + w / 2 + dx + (EDGE - w / 2) * sx) / finer, (top + h / 2 + dy + (EDGE - h / 2) * sy) / finer, cover.w * sx, cover.h * sy].map((side) => Number(side.toFixed(2)));
    made.push({ k: cover.k, x: left / finer, y: top / finer, w, h, cut: { sheet: cover.sheet, box }, picture: data(piece) });
    const small = Math.min(390 / w, 290 / h);
    sheet.drawImage(piece, (index % 4) * 400, Math.floor(index / 4) * 300, w * small, h * small);
  }
  const [area, chalk] = canvas(...size);
  chalk.drawImage(map, 0, 0, ...size);
  chalk.fillStyle = "#f0f";
  const free = (x: number, y: number): number => (walk[(y * wide + x) >> 3]! >> (7 - ((y * wide + x) & 7))) & 1;
  if (wide) for (let y = 2; y < size[1]; y += 2) for (let x = 2; x < size[0]; x += 2) if (free(x, y) !== free(x - 2, y) || free(x, y) !== free(x, y - 2)) chalk.fillRect(x - 1, y - 1, 3, 3);
  return { covers: made, fit, proof: data(proof), walk: area.toDataURL("image/jpeg", 0.88).split(",")[1] };
}

/** AVIF for the ground. What hides people is cut out of it by the client, so there are no files for that. */
export async function lightenGround(work: Work): Promise<void> {
  const map = mapOf(work);
  const sheets = new Set(map.things.filter(({ layer, sheet }) => layer !== BEHIND && sheet && !sheet.includes(GATE)).map(({ sheet }) => sheet!));
  /** The outlines of the original stay in use, so they count on both sides. */
  const outlines = [...sheets].reduce((sum, sheet) => sum + sizeOf(oldFile(`sheets/${sheet}.0.webp`)), 0);
  const limit = sizeOf(oldFile(`maps/${work.map}.jpg`)) + outlines;
  const made = await Promise.all(SIZES.map(async ({ screen, dots }) => {
    const out = work.at("ban-do/nhe", screen, `${work.map}.avif`);
    /** A drawing full of dust and cracks at a low quality breaks its colours: fewer dots at a better quality look finer. */
    for (const smaller of SMALLER) {
      /** sips ruins the colours of AVIF when a side is odd. */
      const share = Math.min(dots, WIDEST / map.width) * smaller;
      const [wide, high] = [map.width, map.height].map((side) => Math.round((side * share) / 2) * 2);
      const scaled = work.at("tam", `nen-${screen}.png`);
      await start("sips", ["-z", String(high), String(wide), work.at("ban-do", "nen.png"), "--out", scaled]);
      const encode = async (quality: number): Promise<string> => { const file = work.at("tam", `nen-${screen}-${quality}.avif`); await start("sips", ["-s", "format", "avif", "-s", "formatOptions", String(quality), scaled, "--out", file]); return file; };
      /** Halving, because one large picture takes many seconds. */
      let [low, over] = [0, GROUND_QUALITIES.length];
      while (over - low > 1) { const middle = (low + over) >> 1; if (sizeOf(await encode(GROUND_QUALITIES[middle]!)) + outlines <= limit) low = middle; else over = middle; }
      copyFileSync(await encode(GROUND_QUALITIES[low]!), out);
      console.log(screen, `${wide} x ${high}, quality ${GROUND_QUALITIES[low]}`, "old", limit, "new", sizeOf(out) + outlines, sizeOf(out) + outlines > limit ? "TOO HEAVY" : "");
      if (GROUND_QUALITIES[low]! >= LOWEST_GOOD) break;
    }
    return out;
  }));
  const spare = work.at("ban-do/nhe", `${work.map}-du-phong.webp`);
  for (const quality of [75, 70, 65, 60, 55, 50, 45, 40, 35, 30, 25, 20]) {
    execFileSync("cwebp", ["-quiet", "-m", "6", "-sharp_yuv", "-q", String(quality), work.at("tam", "nen-dien-thoai.png"), "-o", spare]);
    if (sizeOf(spare) + outlines <= limit) break;
  }
  await findBlotches(work, [...made, spare]);
}
/** The mean colour of every small square against the drawing. Any bad square means a broken file. */
async function findBlotches(work: Work, files: readonly string[]): Promise<void> {
  const { page, browser } = await openBrowser();
  const coloursOf = (file: string): Promise<number[][]> => page.evaluate(async (url: string) => {
    const { load, canvas } = (window as any).kit;
    const [, pen] = canvas(1920, 1280);
    pen.drawImage(await load(url), 0, 0, 1920, 1280);
    const { data } = pen.getImageData(0, 0, 1920, 1280);
    const found: number[][] = [];
    for (let y = 0; y < 1280; y += 8) for (let x = 0; x < 1920; x += 8) {
      const mean = [0, 0, 0];
      for (let v = 0; v < 8; v++) for (let h = 0; h < 8; h++) for (let part = 0; part < 3; part++) mean[part]! += data[((y + v) * 1920 + x + h) * 4 + part]! / 64;
      found.push([mean[0]! - mean[1]!, mean[2]! - mean[1]!]);
    }
    return found;
  }, urlOf(file));
  const drawn = await coloursOf(work.at("ban-do", "nen.png"));
  for (const file of files) {
    const bad = (await coloursOf(file)).flatMap(([a, b], at) => (Math.max(Math.abs(a! - drawn[at]![0]!), Math.abs(b! - drawn[at]![1]!)) > 25 ? [`${(((at % 240) + 0.5) / 2.4).toFixed(0)}% ${((Math.floor(at / 240) + 0.5) / 1.6).toFixed(0)}%`] : []));
    console.log(file.split("/").slice(-2).join("/"), sizeOf(file), "bad squares", bad.length, bad.length ? `BROKEN COLOURS at ${bad.slice(0, 8).join(", ")}` : "");
  }
  await browser.close();
}
