/** Grounds as AVIF with `aomenc`, which is on the Mac already. It shares the weight out evenly: `sips` smeared sand, snow and stone and gave them a pink tint while trees stayed sharp. */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { promisify } from "node:util";

const start = promisify(execFile);
const ENCODER = "aomenc";
/** Lower is better and slower; 6 takes a few seconds for a whole map. */
const EFFORT = 6;
/** AV1 quality steps: 20 is finer than anyone sees, 63 is the coarsest. */
const [FINEST, COARSEST] = [20, 63];
const TEMPORAL_DELIMITER = 2;
const SEQUENCE_HEADER = 1;

/** The picture as raw YUV 4:2:0, which is what the encoder reads. */
export async function writeRaw(page: any, png: string, wide: number, high: number, out: string): Promise<void> {
  await page.setContent("<input type=file id=file>");
  await page.setInputFiles("#file", png);
  await page.evaluate(async ([wide, high]: number[]) => {
    const picture = await createImageBitmap((document.getElementById("file") as HTMLInputElement).files![0]!, { resizeWidth: wide, resizeHeight: high, resizeQuality: "high" });
    const pen = new OffscreenCanvas(wide!, high!).getContext("2d", { willReadFrequently: true })!;
    pen.drawImage(picture, 0, 0);
    const { data } = pen.getImageData(0, 0, wide!, high!);
    const planes = [new Uint8ClampedArray(wide! * high!), new Uint8ClampedArray((wide! * high!) / 4), new Uint8ClampedArray((wide! * high!) / 4)];
    for (let at = 0; at < planes[0]!.length; at++) planes[0]![at] = 0.299 * data[at * 4]! + 0.587 * data[at * 4 + 1]! + 0.114 * data[at * 4 + 2]!;
    for (let y = 0, at = 0; y < high!; y += 2) for (let x = 0; x < wide!; x += 2, at++) {
      const [red, green, blue] = [0, 1, 2].map((part) => [0, 1, wide!, wide! + 1].reduce((sum, near) => sum + data[(y * wide! + x + near) * 4 + part]!, 0) / 4);
      planes[1]![at] = 128 - 0.168736 * red! - 0.331264 * green! + 0.5 * blue!;
      planes[2]![at] = 128 + 0.5 * red! - 0.418688 * green! - 0.081312 * blue!;
    }
    (window as any).planes = planes;
  }, [wide, high]);
  const PART = 3_000_000;
  const parts: Buffer[] = [Buffer.from(`YUV4MPEG2 W${wide} H${high} F1:1 Ip A1:1 C420jpeg XCOLORRANGE=FULL\nFRAME\n`)];
  for (let plane = 0; plane < 3; plane++) for (let from = 0; ; from += PART) {
    const text: string = await page.evaluate(([plane, from, PART]: number[]) => {
      const part = (window as any).planes[plane!].subarray(from!, from! + PART!);
      let words = "";
      for (let at = 0; at < part.length; at += 8192) words += String.fromCharCode(...part.subarray(at, at + 8192));
      return btoa(words);
    }, [plane, from, PART]);
    if (!text) break;
    parts.push(Buffer.from(text, "base64"));
  }
  writeFileSync(out, Buffer.concat(parts));
}

/** The finest file within `limit` bytes, and its step. Halving, because each try takes seconds. */
export async function encodeWithin(raw: string, wide: number, high: number, limit: number, out: string): Promise<number> {
  const tries = (step: number): string => `${out}.${step}`;
  const encode = async (step: number): Promise<number> => {
    if (!existsSync(tries(step))) await encodeAt(raw, wide, high, step, tries(step));
    return statSync(tries(step)).size;
  };
  let [over, fits] = [FINEST - 1, COARSEST];
  while (fits - over > 1) { const middle = (over + fits) >> 1; if (await encode(middle) <= limit) fits = middle; else over = middle; }
  await encode(fits);
  writeFileSync(out, readFileSync(tries(fits)));
  return fits;
}
async function encodeAt(raw: string, wide: number, high: number, step: number, out: string): Promise<void> {
  const stream = `${out}.obu`;
  await start(ENCODER, ["--allintra", "--obu", "--limit=1", "--end-usage=q", `--cq-level=${step}`, `--cpu-used=${EFFORT}`, "--tune=iq", "--threads=4", "--row-mt=1", "--tile-columns=1", "--color-primaries=bt709", "--transfer-characteristics=srgb", "--matrix-coefficients=bt601", "-o", stream, raw]);
  writeFileSync(out, boxed(readFileSync(stream), wide, high));
}

const u16 = (value: number): Buffer => { const made = Buffer.alloc(2); made.writeUInt16BE(value); return made; };
const u32 = (value: number): Buffer => { const made = Buffer.alloc(4); made.writeUInt32BE(value); return made; };
const word = (text: string): Buffer => Buffer.from(text, "latin1");
const box = (type: string, ...content: Buffer[]): Buffer => { const all = Buffer.concat(content); return Buffer.concat([u32(all.length + 8), word(type), all]); };
const fullBox = (type: string, version: number, ...content: Buffer[]): Buffer => box(type, Buffer.from([version, 0, 0, 0]), ...content);

/** The encoder writes a bare stream; browsers want it in the boxes of an AVIF file. */
function boxed(stream: Buffer, wide: number, high: number): Buffer {
  const kept: Buffer[] = [];
  let sequence: Buffer | undefined;
  for (let from = 0; from < stream.length;) {
    const type = (stream[from]! >> 3) & 15;
    let [size, at, shift] = [0, from + 1 + ((stream[from]! >> 2) & 1), 0];
    do { size |= (stream[at]! & 127) << shift; shift += 7; } while (stream[at++]! & 128);
    const unit = stream.subarray(from, at + size);
    if (type !== TEMPORAL_DELIMITER) kept.push(unit);
    if (type === SEQUENCE_HEADER) sequence = unit;
    from = at + size;
  }
  if (!sequence) throw new Error("the encoder wrote no sequence header");
  const [first, second] = [sequence[2]!, sequence[3]!];
  const isStill = (first >> 3) & 1;
  if (!isStill) throw new Error("the encoder did not write a still picture");
  const level = ((first & 7) << 2) | (second >> 6);
  const data = Buffer.concat(kept);
  const type = box("ftyp", word("avif"), u32(0), word("avifmif1miafMA1B"));
  const traits = box("ipco", fullBox("ispe", 0, u32(wide), u32(high)), fullBox("pixi", 0, Buffer.from([3, 8, 8, 8])), box("av1C", Buffer.from([0x81, level, 0x0c, 0]), sequence), box("colr", word("nclx"), u16(1), u16(13), u16(6), Buffer.from([0x80])));
  const about = (offset: number): Buffer => fullBox("meta", 0,
    fullBox("hdlr", 0, u32(0), word("pict"), Buffer.alloc(13)),
    fullBox("pitm", 0, u16(1)),
    fullBox("iloc", 0, Buffer.from([0x44, 0]), u16(1), u16(1), u16(0), u16(1), u32(offset), u32(data.length)),
    fullBox("iinf", 0, u16(1), fullBox("infe", 2, u16(1), u16(0), word("av01\0"))),
    box("iprp", traits, fullBox("ipma", 0, u32(1), u16(1), Buffer.from([4, 1, 2, 0x83, 4]))));
  return Buffer.concat([type, about(type.length + about(0).length + 8), box("mdat", data)]);
}
