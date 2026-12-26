/** Reads Flash files: the tag list, and bit-packed records inside tags. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

export interface Tag {
  readonly code: number;
  readonly body: Buffer;
}

export interface Movie {
  readonly bounds: Rect;
  readonly rate: number;
  readonly frames: number;
  readonly tags: readonly Tag[];
}

export interface Rect {
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

export interface Matrix {
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
  readonly tx: number;
  readonly ty: number;
}

export interface ColorShift {
  readonly mul: readonly [number, number, number, number];
  readonly add: readonly [number, number, number, number];
}

export const IDENTITY: Matrix = { a: 1, b: 0, c: 0, d: 1, tx: 0, ty: 0 };
export const TWIPS = 20;

export class Bits {
  private bit = 0;
  constructor(readonly data: Buffer, public at = 0) {}

  unsigned(count: number): number {
    let value = 0;
    for (let index = 0; index < count; index += 1) {
      value = value * 2 + (((this.data[this.at] ?? 0) >> (7 - this.bit)) & 1);
      this.bit += 1;
      if (this.bit === 8) {
        this.bit = 0;
        this.at += 1;
      }
    }
    return value;
  }

  signed(count: number): number {
    const value = this.unsigned(count);
    return count > 0 && value >= 2 ** (count - 1) ? value - 2 ** count : value;
  }

  align(): this {
    if (this.bit > 0) {
      this.bit = 0;
      this.at += 1;
    }
    return this;
  }

  u8(): number {
    this.align();
    return this.data[this.at++] ?? 0;
  }

  u16(): number {
    return this.u8() + this.u8() * 256;
  }

  s16(): number {
    const value = this.u16();
    return value > 32767 ? value - 65536 : value;
  }

  u32(): number {
    return this.u16() + this.u16() * 65536;
  }

  text(): string {
    const end = this.data.indexOf(0, this.at);
    const value = this.data.toString("utf8", this.at, end);
    this.at = end + 1;
    return value;
  }

  rect(): Rect {
    this.align();
    const size = this.unsigned(5);
    const [x0, x1, y0, y1] = [this.signed(size), this.signed(size), this.signed(size), this.signed(size)];
    this.align();
    return { x0: x0 / TWIPS, x1: x1 / TWIPS, y0: y0 / TWIPS, y1: y1 / TWIPS };
  }

  matrix(): Matrix {
    this.align();
    const pair = (): readonly [number, number] => {
      const size = this.unsigned(5);
      return [this.signed(size) / 65536, this.signed(size) / 65536];
    };
    const [a, d] = this.unsigned(1) ? pair() : [1, 1];
    const [b, c] = this.unsigned(1) ? pair() : [0, 0];
    const size = this.unsigned(5);
    const [tx, ty] = [this.signed(size) / TWIPS, this.signed(size) / TWIPS];
    this.align();
    return { a, b, c, d, tx, ty };
  }

  colorShift(hasAlpha: boolean): ColorShift {
    this.align();
    const hasAdd = this.unsigned(1);
    const hasMul = this.unsigned(1);
    const size = this.unsigned(4);
    const four = (rest: number, scale: number): [number, number, number, number] => [
      this.signed(size) / scale,
      this.signed(size) / scale,
      this.signed(size) / scale,
      hasAlpha ? this.signed(size) / scale : rest,
    ];
    const mul = hasMul ? four(1, 256) : ([1, 1, 1, 1] as [number, number, number, number]);
    const add = hasAdd ? four(0, 255) : ([0, 0, 0, 0] as [number, number, number, number]);
    this.align();
    return { mul, add };
  }
}

export function tagsIn(data: Buffer, from: number): readonly Tag[] {
  const tags: Tag[] = [];
  let at = from;
  while (at + 2 <= data.length) {
    const head = data.readUInt16LE(at);
    at += 2;
    let size = head & 63;
    if (size === 63) {
      size = data.readUInt32LE(at);
      at += 4;
    }
    tags.push({ code: head >> 6, body: data.subarray(at, at + size) });
    at += size;
    if (head >> 6 === 0) break;
  }
  return tags;
}

export function readMovie(file: Buffer): Movie {
  const data = file.toString("latin1", 0, 3) === "CWS" ? inflateSync(file.subarray(8)) : file.subarray(8);
  const bits = new Bits(data);
  const bounds = bits.rect();
  const rate = bits.u16() / 256;
  const frames = bits.u16();
  return { bounds, rate, frames, tags: tagsIn(data, bits.at) };
}

/** The main program is stored with each byte changed by its position. */
export function readMainMovie(path: string): Movie {
  return readMovie(Buffer.from(readFileSync(path).map((byte, index) => byte ^ (index + 1) % 3)));
}

export function assetPath(root: string, name: string): string | undefined {
  const path = `${root}/${createHash("md5").update(name).digest("hex")}`;
  return existsSync(path) ? path : undefined;
}
