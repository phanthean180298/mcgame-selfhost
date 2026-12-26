/** Describes an animation file: its frames as placed pictures when it is made of pictures only. */
import { afterTag, Library, type Placed } from "./pictures.ts";
import { readMovie, type Matrix, type Movie, type Tag } from "./swf.ts";

const TIMELINE = 65535;
const round = (value: number): number => Math.round(value * 1000) / 1000;
const multiply = (m: Matrix, n: Matrix): Matrix => ({
  a: m.a * n.a + m.b * n.c, b: m.a * n.b + m.b * n.d, c: m.c * n.a + m.d * n.c, d: m.c * n.b + m.d * n.d,
  tx: m.tx * n.a + m.ty * n.c + n.tx, ty: m.tx * n.b + m.ty * n.d + n.ty,
});

function asClip(movie: Movie): Tag {
  const head = Buffer.alloc(4);
  head.writeUInt16LE(TIMELINE, 0);
  head.writeUInt16LE(movie.frames, 2);
  const parts = movie.tags.filter((tag) => [1, 4, 5, 26, 28, 70, 0].includes(tag.code)).flatMap((tag) => {
    const label = Buffer.alloc(6);
    label.writeUInt16LE((tag.code << 6) | 63, 0);
    label.writeUInt32LE(tag.body.length, 2);
    return [label, tag.body];
  });
  return { code: 39, body: Buffer.concat([head, ...parts]) };
}

export class Animation {
  readonly library: Library;
  readonly movie: Movie;
  constructor(file: Buffer) {
    const movie = readMovie(file);
    this.movie = { ...movie, tags: [...movie.tags, asClip(movie)] };
    this.library = new Library(this.movie);
  }

  picture(id: number): { readonly type: string; readonly data: Buffer } | undefined {
    const picture = this.library.picture(id);
    if (picture && !picture.alpha) return { type: `image/${picture.type}`, data: picture.data };
    const drawing = this.library.svg(id);
    return drawing && { type: "image/svg+xml", data: Buffer.from(drawing.source) };
  }
  frame(index: number): Buffer | undefined {
    const box = this.wholeBox();
    const drawing = this.library.svg(TIMELINE, index);
    const size = `width="${box[2]}" height="${box[3]}" viewBox="${box.join(" ")}"`;
    return Buffer.from(drawing ? drawing.source.replace(/width="[^"]*" height="[^"]*" viewBox="[^"]*"/, size) : `<svg xmlns="http://www.w3.org/2000/svg" ${size}/>`);
  }
  private wholeBox(): readonly [number, number, number, number] {
    const { bounds } = this.movie;
    const box = this.library.box(TIMELINE, 1);
    const x = Math.floor(Math.min(box?.x0 ?? 0, 0));
    const y = Math.floor(Math.min(box?.y0 ?? 0, 0));
    return [x, y, Math.ceil(Math.max(box?.x1 ?? 0, bounds.x1)) - x || 1, Math.ceil(Math.max(box?.y1 ?? 0, bounds.y1)) - y || 1];
  }

  describe(): object {
    const { movie } = this;
    const labels: { frame: number; name: string }[] = [];
    const frames: Placed[][] = [];
    let stage = new Map<number, Placed>();
    for (const tag of movie.tags) {
      if (tag.code === 43) labels.push({ frame: frames.length + 1, name: tag.body.toString("utf8", 0, tag.body.indexOf(0)) });
      else if (tag.code === 1) frames.push([...stage.values()].sort((x, y) => x.depth - y.depth));
      else stage = afterTag(stage, tag);
    }
    const about = {
      frames: Math.max(frames.length, 1), rate: movie.rate, width: movie.bounds.x1 - movie.bounds.x0, height: movie.bounds.y1 - movie.bounds.y0, labels, still: frames.length < 2,
    };
    const pictures: Record<string, [number, number]> = {};
    const boxes: number[][] = [];
    const places = frames.map((placed) => {
      const flat = placed.flatMap((each) => this.flatten(each, 0) ?? [undefined]);
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      const row = flat.map((each) => {
        if (!each) return undefined;
        const picture = this.library.picture(each.id)!;
        pictures[each.id] = [picture.width, picture.height];
        const m = each.matrix;
        for (const x of [0, picture.width]) for (const y of [0, picture.height]) {
          x0 = Math.min(x0, x * m.a + y * m.c + m.tx); x1 = Math.max(x1, x * m.a + y * m.c + m.tx);
          y0 = Math.min(y0, x * m.b + y * m.d + m.ty); y1 = Math.max(y1, x * m.b + y * m.d + m.ty);
        }
        return [each.id, round(m.a), round(m.b), round(m.c), round(m.d), round(m.tx), round(m.ty), round(each.alpha)];
      });
      boxes.push(x0 === Infinity ? [0, 0, 0, 0] : [x0, y0, x1 - x0, y1 - y0].map(round));
      return row;
    });
    if (places.some((row) => row.includes(undefined))) return { ...about, box: this.wholeBox() };
    return { ...about, box: boxes.find((box) => box[2]! > 0) ?? [0, 0, 0, 0], boxes, pictures, places };
  }
  private flatten(placed: Placed, depth: number): { id: number; matrix: Matrix; alpha: number }[] | undefined {
    if (placed.clipTo || depth > 3 || (placed.shift && (placed.shift.mul.slice(0, 3).some((part) => part !== 1) || placed.shift.add.some(Boolean)))) return undefined;
    const alpha = placed.shift?.mul[3] ?? 1;
    const fill = this.library.pictureFill(placed.id);
    if (fill) return [{ id: fill.picture, matrix: multiply(fill.matrix, placed.matrix), alpha }];
    if (this.library.kindOf(placed.id) !== 39) return undefined;
    const inner: { id: number; matrix: Matrix; alpha: number }[] = [];
    for (const child of this.library.stage(placed.id)) {
      const parts = this.flatten(child, depth + 1);
      if (!parts) return undefined;
      inner.push(...parts.map((part) => ({ ...part, matrix: multiply(part.matrix, placed.matrix), alpha: part.alpha * alpha })));
    }
    return inner;
  }
}
