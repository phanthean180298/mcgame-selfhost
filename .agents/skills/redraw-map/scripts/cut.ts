/** Cuts drawn pose sheets into the boxes of the original pictures, and hands drawings on to twins. */
import { existsSync } from "node:fs";
import { FINE, movieOf, openBrowser, readJson, urlOf, writePicture, type Work } from "./shared.ts";
import type { Boxes, Sheet } from "./figures.ts";

export async function cutSheets(work: Work, names: readonly string[]): Promise<void> {
  const boxes = readJson<Readonly<Record<string, Boxes>>>(work.at("khung.json"));
  const { page, browser } = await openBrowser();
  for (const sheet of readJson<readonly Sheet[]>(work.at("bang.json"))) {
    const drawn = work.at("ra", `${sheet.name}.png`);
    if (!existsSync(drawn) || (names.length && !names.includes(sheet.name))) continue;
    const made = await page.evaluate(cutOne, { url: urlOf(drawn), sheet, frame: boxes[sheet.name], fine: FINE });
    sheet.ids.forEach((id, at) => writePicture(work.at("xong", sheet.code, `${id}.png`), made.pictures[at]));
    const odd = made.stretch.some((one: number) => one < 0.88 || one > 1.12) || made.over.some((one: number) => one > 1);
    console.log(sheet.name, "size against the original", made.stretch.join(" "), "| outside its box", made.over.join(" "), odd ? "| LOOK AT IT" : "");
  }
  await browser.close();
}
/** Runs in the page. Every figure is the group of touching dots whose middle lies in the cell, so a hat that reaches into the next cell stays whole. */
async function cutOne({ url, sheet, frame, fine }: any): Promise<any> {
  const { load, canvas, data } = (window as any).kit;
  const image = await load(url);
  const [wide, high] = [image.naturalWidth, image.naturalHeight];
  const [, pen] = canvas(wide, high);
  pen.drawImage(image, 0, 0);
  const dots = pen.getImageData(0, 0, wide, high).data;
  const label = new Int32Array(wide * high);
  const groups: { count: number; cell: number }[] = [];
  for (let start = 0; start < wide * high; start++) {
    if (label[start] || dots[start * 4 + 3] <= 40) continue;
    const id = groups.length + 1;
    const open = [start];
    let [count, sumX, sumY] = [0, 0, 0];
    label[start] = id;
    while (open.length) {
      const at = open.pop()!;
      const [x, y] = [at % wide, Math.floor(at / wide)];
      count++; sumX += x; sumY += y;
      for (const next of [x ? at - 1 : -1, x < wide - 1 ? at + 1 : -1, at - wide, at + wide]) if (next >= 0 && next < wide * high && !label[next] && dots[next * 4 + 3] > 40) { label[next] = id; open.push(next); }
    }
    groups.push({ count, cell: Math.floor(sumY / count / (high / sheet.rows)) * sheet.cols + Math.floor(sumX / count / (wide / sheet.cols)) });
  }
  const cellOf = (at: number): number => { const group = groups[(label[at] ?? 0) - 1]; return group && group.count > 60 ? group.cell : -1; };
  const box: number[][] = sheet.ids.map(() => [wide, high, 0, 0]);
  for (let at = 0; at < wide * high; at++) {
    const one = label[at] ? box[cellOf(at)] : undefined;
    if (!one) continue;
    const [x, y] = [at % wide, Math.floor(at / wide)];
    one[0] = Math.min(one[0]!, x); one[1] = Math.min(one[1]!, y); one[2] = Math.max(one[2]!, x + 1); one[3] = Math.max(one[3]!, y + 1);
  }
  box.forEach((one, at) => { if (one[2]! <= one[0]!) throw new Error(`${sheet.name}: cell ${at + 1} is empty`); });
  const feet = ([left, top, right, bottom]: any): number => {
    let [from, to] = [right, left];
    for (let y = bottom - Math.round((bottom - top) * 0.12); y < bottom; y++) for (let x = left; x < right; x++) if (dots[(y * wide + x) * 4 + 3]! > 60) { from = Math.min(from, x); to = Math.max(to, x + 1); }
    return (from + to) / 2;
  };
  const extent = (one: any): number => Math.sqrt((one[2] - one[0]) * (one[3] - one[1]));
  /** One size for the whole sheet. The blurred running picture is larger than the figure, so it does not count. */
  const shares = box.flatMap((one, at) => (sheet.running.includes(at) ? [] : [extent(frame.box[at]) / extent(one)])).sort((one, two) => one - two);
  const zoom = shares[shares.length >> 1]! * fine;
  const near = (at: number): number => { for (const step of [0, 1, -1, wide, -wide, wide + 1, wide - 1, 1 - wide, -wide - 1, 2, -2, 2 * wide, -2 * wide]) if (label[at + step]) return at + step; return -1; };
  let ground: readonly [number, number] | undefined;
  const [pictures, stretch, over]: [string[], number[], number[]] = [[], [], []];
  sheet.ids.forEach((_: number, at: number) => {
    const [one, old, [width, height]] = [box[at]!, frame.box[at], frame.size[at]];
    const isRunning = sheet.running.includes(at);
    let dx = (old[0] + old[2]) * (fine / 2) - ((one[0]! + one[2]!) / 2) * zoom;
    let dy = (isRunning ? frame.box[0][3] : old[3]) * fine - one[3]! * zoom;
    /** Breathing pictures keep their feet in one place, or the figure slides. */
    if (sheet.cells[at] === "standing" && sheet.ids.length > 1) {
      ground ??= [dx + feet(one) * zoom, dy + one[3]! * zoom];
      [dx, dy] = [ground[0] - feet(one) * zoom, ground[1] - one[3]! * zoom];
    }
    const [alone, brush] = canvas(wide, high);
    const kept = brush.createImageData(wide, high);
    for (let y = Math.max(0, one[1]! - 3); y < Math.min(high, one[3]! + 3); y++) for (let x = Math.max(0, one[0]! - 3); x < Math.min(wide, one[2]! + 3); x++) {
      const here = y * wide + x;
      const by = near(here);
      if (by >= 0 && cellOf(by) === at) for (let part = 0; part < 4; part++) kept.data[here * 4 + part] = dots[here * 4 + part]!;
    }
    brush.putImageData(kept, 0, 0);
    const [made, final] = canvas(width * fine, height * fine);
    final.drawImage(alone, dx, dy, wide * zoom, high * zoom);
    pictures.push(data(made));
    stretch.push(Number((((extent(old) / extent(one)) * fine) / zoom).toFixed(2)));
    over.push(Number((Math.max(0, -(one[0]! * zoom + dx), -(one[1]! * zoom + dy), one[2]! * zoom + dx - width * fine, one[3]! * zoom + dy - height * fine) / fine).toFixed(1)));
  });
  return { pictures, stretch, over };
}

/** Gives a figure the drawing of another file with the same outline. An option like 16:15 names the source picture (counted from 0) for a twin picture. */
export async function dressTwin(work: Work, source: string, folder: string, twin: string, options: readonly string[]): Promise<void> {
  const own = Object.fromEntries(options.filter((one) => /^\d+:\d+$/.test(one)).map((one) => one.split(":").map(Number)));
  const [from, to] = [movieOf(source).pictures, movieOf(twin).pictures];
  const { page, browser } = await openBrowser();
  const made = await page.evaluate(twinOne, { from: from.map(({ url }) => url), to: to.map(({ url }) => url), drawn: from.map(({ id }) => urlOf(`${folder}/${source}/${id}.png`)), own, fine: FINE });
  await browser.close();
  to.forEach(({ id }, at) => writePicture(work.at("xong", twin, `${id}.png`), made.pictures[at]));
  writePicture(work.at("xem", `trung-dang-${twin}.png`), made.proof);
  console.log(twin, "size", made.zoom.toFixed(2), "| source picture:likeness", made.found.join(" "), "| look at", work.at("xem", `trung-dang-${twin}.png`));
}
/** Runs in the page. Rows of the proof: old picture of the source, old picture of the twin, new picture of the twin. */
async function twinOne({ from, to, drawn, own, fine }: any): Promise<any> {
  const { load, canvas, boxOf, data } = (window as any).kit;
  const view = (image: any): any => {
    const box = boxOf(image, 2, 90) ?? [0, 0, image.width, image.height];
    const [, pen] = canvas(48, 48);
    pen.drawImage(image, box[0], box[1], box[2] - box[0], box[3] - box[1], 0, 0, 48, 48);
    return { image, box, dots: pen.getImageData(0, 0, 48, 48).data, extent: Math.sqrt((box[2] - box[0]) * (box[3] - box[1])), shape: Math.log((box[2] - box[0]) / (box[3] - box[1])) };
  };
  const [old, twins, fresh] = await Promise.all([from, to, drawn].map((urls: string[]) => Promise.all(urls.map(load))));
  const [sources, targets] = [old!.map(view), twins!.map(view)];
  const likeness = (one: any, two: any): number => {
    let [any, both, tone, offset] = [0, 0, 0, 0];
    const light = (dots: any, at: number): number => dots[at] + dots[at + 2] - dots[at + 1];
    for (let at = 0; at < one.dots.length; at += 4) { const [a, b] = [one.dots[at + 3] > 127, two.dots[at + 3] > 127]; if (a || b) any++; if (a && b) { both++; offset += light(two.dots, at) - light(one.dots, at); } }
    offset /= both || 1;
    for (let at = 0; at < one.dots.length; at += 4) if (one.dots[at + 3] > 127 && two.dots[at + 3] > 127) tone += Math.abs(light(two.dots, at) - light(one.dots, at) - offset);
    return both / any - tone / (both || 1) / 150 - Math.abs(one.shape - two.shape);
  };
  const rows = targets.map((target: any, at: number) => {
    const values = sources.map((source: any) => likeness(source, target));
    /** The same place wins unless another pose is clearly closer. */
    let best = at < sources.length ? at : 0;
    values.forEach((value: number, other: number) => { if (value > values[best]! + 0.05) best = other; });
    if (at in own) best = own[at];
    return { target, best, source: sources[best], value: values[best]! };
  });
  const zooms = rows.map(({ target, source }: any) => target.extent / source.extent).sort((one: number, two: number) => one - two);
  const zoom = zooms[zooms.length >> 1] ?? 1;
  const [proof, sheet] = canvas(rows.length * 150, 480);
  sheet.fillStyle = "#7d8a62";
  sheet.fillRect(0, 0, proof.width, 480);
  const pictures = rows.map(({ target, best, source }: any, at: number) => {
    const [made, pen] = canvas(target.image.width * fine, target.image.height * fine);
    const dx = ((target.box[0] + target.box[2]) / 2 - ((source.box[0] + source.box[2]) / 2) * zoom) * fine;
    const dy = (target.box[3] - source.box[3] * zoom) * fine;
    pen.drawImage(fresh![best], dx, dy, source.image.width * fine * zoom, source.image.height * fine * zoom);
    [source.image, target.image, made].forEach((one: any, row) => { const fit = Math.min(146 / one.width, 156 / one.height); sheet.drawImage(one, at * 150, row * 160, one.width * fit, one.height * fit); });
    return data(made);
  });
  return { pictures, zoom, found: rows.map(({ best, value }: any) => `${best}:${value.toFixed(2)}`), proof: data(proof) };
}
