/** Turns the drawings inside a Flash file into SVG, and its photos into PNG or JPEG. */
import { deflateSync, inflateSync } from "node:zlib";
import { Bits, IDENTITY, TWIPS, tagsIn, type ColorShift, type Matrix, type Movie, type Rect, type Tag } from "./swf.ts";
import { chain, MORPHS, morphBox, morphSvg } from "./morph.ts";

const IMAGE_TAGS = new Set([6, 20, 21, 35, 36]);
const SHAPE_VERSION: Readonly<Record<number, number>> = { 2: 1, 22: 2, 32: 3, 83: 4 };

export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly type: "png" | "jpeg";
  readonly data: Buffer;
  /** One byte for each dot, for photos that carry their see-through part apart. */
  readonly alpha?: Buffer;
}

export interface Placed {
  readonly depth: number;
  readonly id: number;
  readonly matrix: Matrix;
  readonly shift?: ColorShift;
  readonly clipTo?: number;
  readonly blend?: number;
  readonly name?: string;
  readonly filters?: readonly Filter[];
  /** How far a changing shape has gone, up to 65535. */
  readonly ratio?: number;
}
/** A blur, a glow or a change of colours. Lengths are in dots of the screen, whatever the size of the thing. */
export type Filter =
  | { readonly kind: "blur"; readonly x: number; readonly y: number; readonly passes: number }
  | { readonly kind: "glow"; readonly x: number; readonly y: number; readonly passes: number; readonly color: readonly number[]; readonly strength: number; readonly dx: number; readonly dy: number; readonly inner: boolean; readonly knockout: boolean }
  | { readonly kind: "colors"; readonly values: readonly number[] };
/** One moment of a drawing whose clips run by themselves: what stands where, and the same for every clip inside. */
export interface Moment { readonly placed: readonly (Placed & { readonly inner?: Moment })[] }

const CRC = Uint32Array.from({ length: 256 }, (_, seed) => {
  let value = seed;
  for (let step = 0; step < 8; step += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function chunk(kind: string, body: Buffer): Buffer {
  const content = Buffer.concat([Buffer.from(kind, "latin1"), body]);
  let crc = 0xffffffff;
  for (const byte of content) crc = (CRC[(crc ^ byte) & 255] ?? 0) ^ (crc >>> 8);
  const out = Buffer.alloc(content.length + 8);
  out.writeUInt32BE(body.length, 0);
  content.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, content.length + 4);
  return out;
}

/** `dots` holds red, green, blue and alpha, or alpha alone as grey. */
export function png(width: number, height: number, dots: Buffer, channels: 1 | 4): Buffer {
  const row = width * channels;
  const lines = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y += 1) dots.copy(lines, y * (row + 1) + 1, y * row, (y + 1) * row);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head[8] = 8;
  head[9] = channels === 4 ? 6 : 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IDAT", deflateSync(lines)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function jpegSize(data: Buffer): readonly [number, number] {
  let at = 2;
  while (at + 9 < data.length) {
    if (data[at] !== 255) {
      at += 1;
      continue;
    }
    const mark = data[at + 1] ?? 0;
    if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) {
      return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
    }
    at += mark === 255 ? 1 : mark === 0xd8 || mark === 0xd9 || (mark >= 0xd0 && mark < 0xd8) ? 2 : 2 + data.readUInt16BE(at + 2);
  }
  return [0, 0];
}

/** Old files open with an end mark and a second start mark, which browsers refuse. */
function cleanJpeg(data: Buffer): Buffer {
  const isDoubled = data.readUInt32BE(0) === 0xffd9ffd8;
  const rest = isDoubled ? data.subarray(4) : data;
  const seam = rest.indexOf(Buffer.from([255, 217, 255, 216]));
  return seam < 0 ? rest : Buffer.concat([rest.subarray(0, seam), rest.subarray(seam + 4)]);
}

function photo(data: Buffer, packedAlpha?: Buffer): Picture {
  if (data.readUInt32BE(0) === 0x89504e47) {
    return { width: data.readUInt32BE(16), height: data.readUInt32BE(20), type: "png", data };
  }
  const clean = cleanJpeg(data);
  const [width, height] = jpegSize(clean);
  const alpha = packedAlpha && packedAlpha.length > 0 ? inflateSync(packedAlpha) : undefined;
  return { width, height, type: "jpeg", data: clean, ...(alpha ? { alpha } : {}) };
}

function lossless(tag: Tag): Picture {
  const { body } = tag;
  const hasAlpha = tag.code === 36;
  const format = body[2] ?? 0;
  const [width, height] = [body.readUInt16LE(3), body.readUInt16LE(5)];
  const raw = inflateSync(body.subarray(format === 3 ? 8 : 7));
  const dots = Buffer.alloc(width * height * 4);
  const put = (to: number, r: number, g: number, b: number, a: number): void => {
    const full = hasAlpha && a > 0 ? 255 / a : 1;
    dots[to] = Math.min(255, r * full);
    dots[to + 1] = Math.min(255, g * full);
    dots[to + 2] = Math.min(255, b * full);
    dots[to + 3] = a;
  };
  const byte = (at: number): number => raw[at] ?? 0;
  const size = hasAlpha ? 4 : 3;
  const colors = (body[7] ?? 0) + 1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const to = (y * width + x) * 4;
      if (format === 3) {
        const pick = byte(colors * size + y * ((width + 3) & ~3) + x) * size;
        put(to, byte(pick), byte(pick + 1), byte(pick + 2), hasAlpha ? byte(pick + 3) : 255);
      } else if (format === 5) {
        const from = (y * width + x) * 4;
        put(to, byte(from + 1), byte(from + 2), byte(from + 3), hasAlpha ? byte(from) : 255);
      } else {
        const from = y * ((width * 2 + 3) & ~3) + x * 2;
        const value = byte(from) * 256 + byte(from + 1);
        put(to, ((value >> 10) & 31) * 8.22, ((value >> 5) & 31) * 8.22, (value & 31) * 8.22, 255);
      }
    }
  }
  return { width, height, type: "png", data: png(width, height, dots, 4) };
}

const uriOf = (type: string, data: Buffer): string => `data:image/${type};base64,${data.toString("base64")}`;
const num = (value: number): string => String(Math.round(value * 1000) / 1000);
const matrixText = (m: Matrix, scale = 1): string =>
  `matrix(${[m.a * scale, m.b * scale, m.c * scale, m.d * scale].map((v) => String(Math.round(v * 1e6) / 1e6)).join(" ")} ${num(m.tx)} ${num(m.ty)})`;

export function placedBy(tag: Tag, before: Placed | undefined): Placed | undefined {
  const bits = new Bits(tag.body);
  const flags = bits.u8();
  const more = tag.code === 70 ? bits.u8() : 0;
  const depth = bits.u16();
  if (more & 8) bits.text();
  const id = flags & 2 ? bits.u16() : before?.id;
  if (id === undefined) return undefined;
  const matrix = flags & 4 ? bits.matrix() : (before?.matrix ?? IDENTITY);
  const shift = flags & 8 ? bits.colorShift(true) : before?.shift;
  const ratio = flags & 16 ? bits.u16() : before?.ratio;
  const name = flags & 32 ? bits.text() : before?.name;
  const clipTo = flags & 64 ? bits.u16() : before?.clipTo;
  const filters = more & 1 ? filtersIn(bits) : before?.filters;
  const blend = more & 2 ? bits.u8() : before?.blend;
  return { depth, id, matrix, ...(shift ? { shift } : {}), ...(clipTo ? { clipTo } : {}), ...(name ? { name } : {}), ...(filters?.length ? { filters } : {}), ...(blend && blend > 1 ? { blend } : {}), ...(ratio ? { ratio } : {}) };
}
/** Bevels and gradients are read over but not shown: they only give an edge a little depth. */
function filtersIn(bits: Bits): readonly Filter[] {
  const fixed = (): number => { const part = bits.u16(); return bits.s16() + part / 65536; };
  const colour = (): readonly number[] => [bits.u8(), bits.u8(), bits.u8(), bits.u8() / 255];
  const skip = (count: number): undefined => void (bits.at += count);
  return Array.from({ length: bits.u8() }, (): Filter | undefined => {
    const kind = bits.u8();
    if (kind === 1) return { kind: "blur", x: fixed(), y: fixed(), passes: bits.u8() >> 3 };
    if (kind === 0 || kind === 2) {
      const [color, x, y] = [colour(), fixed(), fixed()];
      const [angle, far] = kind === 0 ? [fixed(), fixed()] : [0, 0];
      const strength = bits.u16() / 256;
      const flags = bits.u8();
      return { kind: "glow", color, x, y, strength, dx: Math.cos(angle) * far, dy: Math.sin(angle) * far, inner: (flags & 128) > 0, knockout: (flags & 64) > 0, passes: flags & 31 };
    }
    if (kind === 6) return { kind: "colors", values: Array.from({ length: 20 }, () => { const value = bits.data.readFloatLE(bits.at); bits.at += 4; return value; }) };
    if (kind === 3) return skip(27);
    if (kind === 4 || kind === 7) return skip(bits.u8() * 5 + 19);
    if (kind === 5) { const [wide, high] = [bits.u8(), bits.u8()]; return skip(8 + wide * high * 4 + 5); }
    throw new Error(`filter ${kind} is not known`);
  }).filter((one) => one !== undefined);
}

interface Edge {
  readonly from: string;
  readonly to: string;
  readonly draw: string;
}

export class Library {
  private readonly tags = new Map<number, Tag>();
  private readonly grids = new Map<number, Rect>();
  private readonly binaries = new Map<number, Buffer>();
  readonly names = new Map<string, number>();
  private readonly pictures = new Map<number, Picture>();
  private readonly tables: Buffer | undefined;

  constructor(readonly movie: Movie) {
    for (const tag of movie.tags) {
      if (IMAGE_TAGS.has(tag.code) || SHAPE_VERSION[tag.code] || [34, 39, ...MORPHS].includes(tag.code)) {
        this.tags.set(tag.body.readUInt16LE(0), tag);
      } else if (tag.code === 87) {
        this.binaries.set(tag.body.readUInt16LE(0), tag.body);
      } else if (tag.code === 78) {
        this.grids.set(tag.body.readUInt16LE(0), new Bits(tag.body, 2).rect());
      } else if (tag.code === 76) {
        const bits = new Bits(tag.body);
        for (let left = bits.u16(); left > 0; left -= 1) {
          const id = bits.u16();
          this.names.set(bits.text(), id);
        }
      }
    }
    this.tables = movie.tags.find((tag) => tag.code === 8)?.body;
  }

  kindOf = (id: number): number | undefined => this.tags.get(id)?.code;
  isPicture = (id: number): boolean => IMAGE_TAGS.has(this.kindOf(id) ?? -1);
  frames = (id: number): number => (this.tags.get(id)?.code === 39 ? this.tags.get(id)!.body.readUInt16LE(2) : 1);
  isBinary = (id: number): boolean => this.binaries.has(id);
  binary = (id: number): Buffer => this.binaries.get(id)!.subarray(6);
  grid = (id: number): Rect | undefined => this.grids.get(id);

  picture(id: number): Picture | undefined {
    const known = this.pictures.get(id);
    if (known) return known;
    const tag = this.tags.get(id);
    if (!tag || !IMAGE_TAGS.has(tag.code)) return undefined;
    const { body } = tag;
    const made =
      tag.code === 20 || tag.code === 36
        ? lossless(tag)
        : tag.code === 35
          ? photo(body.subarray(6, 6 + body.readUInt32LE(2)), body.subarray(6 + body.readUInt32LE(2)))
          : tag.code === 6 && this.tables && this.tables.length > 4
            ? photo(Buffer.concat([this.tables.subarray(0, -2), body.subarray(4)]))
            : photo(body.subarray(2));
    this.pictures.set(id, made);
    return made;
  }

  /** What stands on the stage in the first frame of a clip, or of the frame asked for. */
  stage(id: number, frame = 1): readonly Placed[] {
    const tag = this.tags.get(id);
    if (tag?.code === 34) return this.buttonStage(tag);
    if (tag?.code !== 39) return [];
    return stageOf(tagsIn(tag.body, 4), frame);
  }

  private buttonStage(tag: Tag): readonly Placed[] {
    const bits = new Bits(tag.body, 5);
    const placed: Placed[] = [];
    for (let flags = bits.u8(); flags !== 0; flags = bits.u8()) {
      const id = bits.u16();
      const depth = bits.u16();
      const matrix = bits.matrix();
      const shift = bits.colorShift(true);
      if (flags & 48) break;
      if (flags & 1) placed.push({ depth, id, matrix, shift });
    }
    return placed;
  }

  /** The bitmap fill of a shape that only shows one picture, as most animation frames do. */
  pictureFill(id: number): { readonly picture: number; readonly matrix: Matrix } | undefined {
    const tag = this.tags.get(id);
    if (!tag || !SHAPE_VERSION[tag.code]) return undefined;
    const fills: { picture: number; matrix: Matrix }[] = [];
    this.shape(tag, (picture, matrix) => fills.push({ picture, matrix }));
    return fills.find(({ picture }) => this.isPicture(picture));
  }

  svg(id: number, frame = 1): { readonly source: string; readonly box: Rect } | undefined {
    const box = this.box(id, frame);
    if (!box || box.x1 <= box.x0 || box.y1 <= box.y0) return undefined;
    const [width, height] = [box.x1 - box.x0, box.y1 - box.y0];
    const defs: string[] = [];
    const body = this.draw(id, frame, defs, 0);
    const source =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${num(width)}" height="${num(height)}" ` +
      `viewBox="${num(box.x0)} ${num(box.y0)} ${num(width)} ${num(height)}"><defs>${defs.join("")}</defs>${body}</svg>`;
    return { source, box };
  }

  /** The same for one moment of a drawing whose clips run by themselves. Drawn `finer` times as large. */
  svgOf(moment: Moment, box: Rect, finer = 1): string {
    const [width, height] = [box.x1 - box.x0, box.y1 - box.y0];
    const defs: string[] = [];
    const body = this.drawPlaced(moment.placed, defs, 0, 1);
    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${num(width * finer)}" height="${num(height * finer)}" viewBox="${num(box.x0)} ${num(box.y0)} ${num(width)} ${num(height)}"><defs>${defs.join("")}</defs>${body}</svg>`;
  }
  boxOf(moment: Moment): Rect | undefined { return this.boxAround(moment.placed); }

  box(id: number, frame = 1, ratio = 0): Rect | undefined {
    const tag = this.tags.get(id);
    if (!tag) return undefined;
    if (IMAGE_TAGS.has(tag.code)) {
      const picture = this.picture(id);
      return picture && { x0: 0, x1: picture.width, y0: 0, y1: picture.height };
    }
    if (MORPHS.has(tag.code)) return morphBox(tag.body, ratio);
    if (SHAPE_VERSION[tag.code]) return new Bits(tag.body, 2).rect();
    return this.boxAround(this.stage(id, frame));
  }
  private boxAround(all: Moment["placed"]): Rect | undefined {
    const boxes = all.flatMap((placed) => {
      const inner = placed.inner ? this.boxAround(placed.inner.placed) : this.box(placed.id, 1, placed.ratio);
      if (!inner) return [];
      const { a, b, c, d, tx, ty } = placed.matrix;
      const xs = [inner.x0, inner.x1].flatMap((x) => [inner.y0, inner.y1].map((y) => a * x + c * y + tx));
      const ys = [inner.x0, inner.x1].flatMap((x) => [inner.y0, inner.y1].map((y) => b * x + d * y + ty));
      return [{ x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }];
    });
    if (boxes.length === 0) return undefined;
    return {
      x0: Math.min(...boxes.map((box) => box.x0)),
      x1: Math.max(...boxes.map((box) => box.x1)),
      y0: Math.min(...boxes.map((box) => box.y0)),
      y1: Math.max(...boxes.map((box) => box.y1)),
    };
  }

  private pictureSvg(id: number, defs: string[], extra = ""): string {
    const picture = this.picture(id);
    if (!picture) return "";
    const size = `width="${picture.width}" height="${picture.height}"`;
    const image = `<image ${size} ${extra} preserveAspectRatio="none" xlink:href="${uriOf(picture.type, picture.data)}"/>`;
    if (!picture.alpha) return image;
    const mask = uriOf("png", png(picture.width, picture.height, picture.alpha, 1));
    const name = `m${id}`;
    if (!defs.some((def) => def.startsWith(`<mask id="${name}"`))) {
      defs.push(`<mask id="${name}" maskUnits="userSpaceOnUse" x="0" y="0" ${size}><image ${size} xlink:href="${mask}"/></mask>`);
    }
    return `<g mask="url(#${name})">${image}</g>`;
  }

  private draw(id: number, frame: number, defs: string[], level: number, ratio = 0): string {
    const tag = this.tags.get(id);
    if (!tag || level > 12) return "";
    if (IMAGE_TAGS.has(tag.code)) return this.pictureSvg(id, defs);
    if (SHAPE_VERSION[tag.code]) return this.shape(tag, undefined, defs);
    if (MORPHS.has(tag.code)) return morphSvg(tag.code, tag.body, ratio, defs, (photo) => { const found = this.picture(photo); return found && { drawing: this.pictureSvg(photo, defs), width: found.width, height: found.height }; });
    return this.drawPlaced(this.stage(id, frame), defs, level);
  }
  /** Filters and ways of mixing are shown only when the size on the screen is known. */
  private drawPlaced(all: Moment["placed"], defs: string[], level: number, scale?: number): string {
    let out = "";
    let clips: { readonly until: number }[] = [];
    for (const placed of all) {
      const ended = clips.filter((clip) => placed.depth > clip.until);
      out += "</g>".repeat(ended.length);
      clips = clips.filter((clip) => placed.depth <= clip.until);
      const { a, b, c, d } = placed.matrix;
      const inner = placed.inner ? this.drawPlaced(placed.inner.placed, defs, level + 1, scale && scale * Math.sqrt(Math.abs(a * d - b * c))) : this.draw(placed.id, 1, defs, level + 1, placed.ratio);
      const plain = scale && (placed.shift?.add[3] ?? 0) > 0
        ? `<g transform="${matrixText(placed.matrix)}"><g mask="url(#${outline(inner, defs)})"><g${shiftText(placed.shift, defs)}>${inner}</g></g></g>`
        : `<g transform="${matrixText(placed.matrix)}"${shiftText(placed.shift, defs)}>${inner}</g>`;
      const drawn = scale ? mixed(placed, plain, defs, scale) : plain;
      if (placed.clipTo) {
        const name = `c${defs.length}`;
        defs.push(`<mask id="${name}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="8000" height="8000">${drawn}</mask>`);
        out += `<g mask="url(#${name})">`;
        clips.push({ until: placed.clipTo });
      } else out += drawn;
    }
    return out + "</g>".repeat(clips.length);
  }

  private shape(tag: Tag, onPicture?: (id: number, matrix: Matrix) => void, defs: string[] = []): string {
    const version = SHAPE_VERSION[tag.code] ?? 1;
    const bits = new Bits(tag.body, 2);
    bits.rect();
    if (version === 4) {
      bits.rect();
      bits.u8();
    }
    const color = (): string => {
      const [r, g, b] = [bits.u8(), bits.u8(), bits.u8()];
      const alpha = version >= 3 ? bits.u8() / 255 : 1;
      return `rgba(${r},${g},${b},${num(alpha)})`;
    };
    const fillStyle = (): string => {
      const kind = bits.u8();
      if (kind === 0) return `fill="${color()}"`;
      if (kind === 16 || kind === 18 || kind === 19) {
        const matrix = bits.matrix();
        const count = bits.u8() & 15;
        const stops = Array.from({ length: count }, () => {
          const at = bits.u8() / 255;
          return `<stop offset="${num(at)}" stop-color="${color()}"/>`;
        }).join("");
        const focus = kind === 19 ? bits.s16() / 256 : 0;
        const name = `g${tag.body.readUInt16LE(0)}_${defs.length}`;
        const where = `gradientUnits="userSpaceOnUse" gradientTransform="${matrixText(matrix)}"`;
        defs.push(
          kind === 16
            ? `<linearGradient id="${name}" x1="-819.2" x2="819.2" y1="0" y2="0" ${where}>${stops}</linearGradient>`
            : `<radialGradient id="${name}" cx="0" cy="0" r="819.2" fx="${num(focus * 819.2)}" ${where}>${stops}</radialGradient>`,
        );
        return `fill="url(#${name})"`;
      }
      const picture = bits.u16();
      const matrix = bits.matrix();
      const scaled: Matrix = { ...matrix, a: matrix.a / TWIPS, b: matrix.b / TWIPS, c: matrix.c / TWIPS, d: matrix.d / TWIPS };
      if (onPicture) {
        onPicture(picture, scaled);
        return "";
      }
      const found = this.picture(picture);
      if (!found) return `fill="none"`;
      const name = `p${tag.body.readUInt16LE(0)}_${defs.length}`;
      const inner = this.pictureSvg(picture, defs, kind >= 66 ? `style="image-rendering:pixelated"` : "");
      defs.push(
        `<pattern id="${name}" patternUnits="userSpaceOnUse" width="${found.width}" height="${found.height}" patternTransform="${matrixText(scaled)}">${inner}</pattern>`,
      );
      return `fill="url(#${name})"`;
    };
    const listOf = <T>(read: () => T): T[] => {
      const small = bits.u8();
      return Array.from({ length: small === 255 && version >= 2 ? bits.u16() : small }, read);
    };
    const lineStyle = (): string => {
      const width = bits.u16() / TWIPS;
      if (version < 4) return `stroke="${color()}" stroke-width="${num(Math.max(width, 0.5))}"`;
      const flags = bits.u16();
      const [hasFill, join] = [flags & 8, (flags >> 4) & 3];
      if (join === 2) bits.u16();
      const paint = hasFill ? fillStyle().replace("fill=", "stroke=") : `stroke="${color()}"`;
      return `${paint} stroke-width="${num(Math.max(width, 0.5))}"`;
    };
    let fills = listOf(fillStyle);
    let lines = listOf(lineStyle);
    if (onPicture) return "";
    let [fillBits, lineBits] = [bits.unsigned(4), bits.unsigned(4)];
    let [x, y, left, right, line] = [0, 0, 0, 0, 0];
    let out = "";
    let edges = new Map<number, Edge[]>();
    let strokes = new Map<number, string[]>();
    const flush = (): void => {
      for (const [index, list] of [...edges].sort((one, two) => one[0] - two[0])) {
        const style = fills[index - 1];
        if (style) out += `<path ${style} fill-rule="evenodd" d="${chain(list)}"/>`;
      }
      for (const [index, list] of strokes) {
        const style = lines[index - 1];
        if (style) out += `<path fill="none" stroke-linecap="round" stroke-linejoin="round" ${style} d="${list.join("")}"/>`;
      }
      edges = new Map();
      strokes = new Map();
    };
    const add = (toX: number, toY: number, via?: readonly [number, number]): void => {
      const at = (px: number, py: number): string => `${num(px / TWIPS)} ${num(py / TWIPS)}`;
      const [from, to] = [at(x, y), at(toX, toY)];
      const curve = via ? `Q${at(via[0], via[1])} ` : "L";
      if (right) edges.set(right, [...(edges.get(right) ?? []), { from, to, draw: `${curve}${to}` }]);
      if (left) edges.set(left, [...(edges.get(left) ?? []), { from: to, to: from, draw: `${curve}${from}` }]);
      if (line) strokes.set(line, [...(strokes.get(line) ?? []), `M${from}${curve}${to}`]);
      [x, y] = [toX, toY];
    };
    for (;;) {
      if (bits.unsigned(1)) {
        const isStraight = bits.unsigned(1);
        const size = bits.unsigned(4) + 2;
        if (isStraight) {
          const isGeneral = bits.unsigned(1);
          const isVertical = isGeneral ? 0 : bits.unsigned(1);
          const dx = isGeneral || !isVertical ? bits.signed(size) : 0;
          const dy = isGeneral || isVertical ? bits.signed(size) : 0;
          add(x + dx, y + dy);
        } else {
          const via = [x + bits.signed(size), y + bits.signed(size)] as const;
          add(via[0] + bits.signed(size), via[1] + bits.signed(size), via);
        }
        continue;
      }
      const flags = bits.unsigned(5);
      if (flags === 0) break;
      if (flags & 1) {
        const size = bits.unsigned(5);
        [x, y] = [bits.signed(size), bits.signed(size)];
      }
      if (flags & 2) left = bits.unsigned(fillBits);
      if (flags & 4) right = bits.unsigned(fillBits);
      if (flags & 8) line = bits.unsigned(lineBits);
      if (flags & 16) {
        flush();
        bits.align();
        fills = listOf(fillStyle);
        lines = listOf(lineStyle);
        [fillBits, lineBits] = [bits.unsigned(4), bits.unsigned(4)];
      }
    }
    flush();
    return out;
  }
}

/** Opacity that is added reaches only as far as the shapes themselves, not into the empty room around them. */
function outline(inner: string, defs: string[]): string {
  const name = `o${defs.length}`;
  const full = inner.replace(/(fill|stroke)="(?:rgba\([^)]*\)|url\(#g[^)]*\))"/g, '$1="#000"');
  defs.push(`<mask id="${name}" style="mask-type:alpha" maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="8000" height="8000">${full}</mask>`);
  return name;
}

function shiftText(shift: ColorShift | undefined, defs: string[]): string {
  if (!shift) return "";
  const { mul, add } = shift;
  const isPlain = add.every((value) => value === 0) && mul.slice(0, 3).every((value) => value === 1);
  if (isPlain) return mul[3] === 1 ? "" : ` opacity="${num(mul[3])}"`;
  const name = `f${defs.length}`;
  const row = (index: number): string => [0, 1, 2, 3].map((at) => (at === index ? num(mul[index] ?? 1) : "0")).join(" ") + ` ${num(add[index] ?? 0)}`;
  defs.push(`<filter id="${name}" color-interpolation-filters="sRGB"><feColorMatrix values="${[0, 1, 2, 3].map(row).join(" ")}"/></filter>`);
  return ` filter="url(#${name})"`;
}

const MIXES: Readonly<Record<number, string>> = { 3: "multiply", 4: "screen", 5: "lighten", 6: "darken", 7: "difference", 8: "plus-lighter", 13: "overlay", 14: "hard-light" };
/** Puts the filters around a drawn thing. `scale` is how large the things around it are shown. */
function mixed({ filters = [], blend }: Placed, drawn: string, defs: string[], scale: number): string {
  let out = drawn;
  for (const filter of filters) {
    const name = `e${defs.length}`;
    const soft = ({ x, y, passes }: { readonly x: number; readonly y: number; readonly passes: number }): string => [x, y].map((wide) => num((wide * Math.sqrt(Math.max(passes, 1) / 12)) / Math.max(scale, 0.01))).join(" ");
    let steps = "";
    if (filter.kind === "blur") steps = `<feGaussianBlur stdDeviation="${soft(filter)}"/>`;
    else if (filter.kind === "colors") steps = `<feColorMatrix values="${filter.values.map((value, index) => num(index % 5 === 4 ? value / 255 : value)).join(" ")}"/>`;
    else {
      const [r, g, b, alpha = 1] = filter.color;
      const from = filter.inner ? `<feComponentTransfer in="SourceAlpha" result="edge"><feFuncA type="linear" slope="-1" intercept="1"/></feComponentTransfer>` : "";
      const under = filter.inner ? `<feComposite in2="SourceAlpha" operator="in" result="glow"/>` : filter.knockout ? `<feComposite in2="SourceAlpha" operator="out" result="glow"/>` : "";
      const order = filter.knockout ? ["glow"] : filter.inner ? ["SourceGraphic", "glow"] : ["glow", "SourceGraphic"];
      steps = `${from}<feGaussianBlur in="${filter.inner ? "edge" : "SourceAlpha"}" stdDeviation="${soft(filter)}"/><feOffset dx="${num(filter.dx / scale)}" dy="${num(filter.dy / scale)}"/>` +
        `<feColorMatrix values="0 0 0 0 ${num(r! / 255)} 0 0 0 0 ${num(g! / 255)} 0 0 0 0 ${num(b! / 255)} 0 0 0 ${num(alpha * filter.strength)} 0" result="glow"/>${under}<feMerge>${order.map((one) => `<feMergeNode in="${one}"/>`).join("")}</feMerge>`;
    }
    defs.push(`<filter id="${name}" filterUnits="userSpaceOnUse" x="-4000" y="-4000" width="8000" height="8000" color-interpolation-filters="sRGB">${steps}</filter>`);
    out = `<g filter="url(#${name})">${out}</g>`;
  }
  const way = blend && MIXES[blend];
  return way ? `<g style="mix-blend-mode:${way}">${out}</g>` : out;
}

export function stageOf(tags: readonly Tag[], frame: number): readonly Placed[] {
  let stage = new Map<number, Placed>();
  let at = 1;
  for (const tag of tags) {
    if (tag.code === 1) {
      if (at === frame) break;
      at += 1;
    } else stage = afterTag(stage, tag);
  }
  return [...stage.values()].sort((one, two) => one.depth - two.depth);
}

export function afterTag(stage: Map<number, Placed>, tag: Tag): Map<number, Placed> {
  if (tag.code === 26 || tag.code === 70) {
    const depth = tag.body.readUInt16LE(tag.code === 70 ? 2 : 1);
    const placed = placedBy(tag, stage.get(depth));
    if (placed) stage.set(depth, placed);
  } else if (tag.code === 28) stage.delete(tag.body.readUInt16LE(0));
  else if (tag.code === 5) stage.delete(tag.body.readUInt16LE(2));
  return stage;
}
