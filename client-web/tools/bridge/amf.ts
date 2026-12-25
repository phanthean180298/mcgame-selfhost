/** The value format of the original protocol (AMF0), to and from plain JavaScript values. */

export type Value = null | boolean | number | string | readonly Value[] | { readonly [key: string]: Value };

/** Written as a list with named places, the way the original client sends its sign-in details. */
export class NamedList {
  constructor(readonly items: readonly Value[]) {}
}

function name(text: string): Buffer {
  const body = Buffer.from(text, "utf8");
  const head = Buffer.alloc(2);
  head.writeUInt16BE(body.length);
  return Buffer.concat([head, body]);
}

const END = Buffer.from([0, 0, 9]);

export function encode(value: Value | NamedList | undefined): Buffer {
  if (value === null || value === undefined) return Buffer.from([5]);
  if (typeof value === "boolean") return Buffer.from([1, value ? 1 : 0]);
  if (typeof value === "number") {
    const out = Buffer.alloc(9);
    out.writeDoubleBE(value, 1);
    return out;
  }
  if (typeof value === "string") {
    const body = Buffer.from(value, "utf8");
    if (body.length < 65536) return Buffer.concat([Buffer.from([2]), name(value)]);
    const head = Buffer.alloc(5);
    head[0] = 12;
    head.writeUInt32BE(body.length, 1);
    return Buffer.concat([head, body]);
  }
  const count = Buffer.alloc(5);
  if (value instanceof NamedList) {
    count[0] = 8;
    count.writeUInt32BE(value.items.length, 1);
    return Buffer.concat([count, ...value.items.flatMap((item, index) => [name(String(index)), encode(item)]), END]);
  }
  if (Array.isArray(value)) {
    count[0] = 10;
    count.writeUInt32BE(value.length, 1);
    return Buffer.concat([count, ...value.map(encode)]);
  }
  return Buffer.concat([Buffer.from([3]), ...Object.entries(value).flatMap(([key, item]) => [name(key), encode(item)]), END]);
}

export function decodeAll(data: Buffer): Value[] {
  let at = 0;
  const seen: Value[] = [];
  const text = (size: number): string => {
    at += size;
    return data.toString("utf8", at - size, at);
  };
  const short = (): number => {
    at += 2;
    return data.readUInt16BE(at - 2);
  };
  const long = (): number => {
    at += 4;
    return data.readUInt32BE(at - 4);
  };
  const fields = (): Value => {
    const out: Record<string, Value> = {};
    seen.push(out);
    for (;;) {
      const key = text(short());
      if (data[at] === 9) {
        at += 1;
        return out;
      }
      out[key] = read();
    }
  };
  const read = (): Value => {
    const kind = data[at] ?? 5;
    at += 1;
    switch (kind) {
      case 0: {
        at += 8;
        const value = data.readDoubleBE(at - 8);
        return Number.isFinite(value) ? value : null;
      }
      case 1:
        at += 1;
        return data[at - 1] !== 0;
      case 2:
        return text(short());
      case 3:
        return fields();
      case 5:
      case 6:
        return null;
      case 7:
        return seen[short()] ?? null;
      case 8:
        long();
        return fields();
      case 10: {
        const size = long();
        const list: Value[] = [];
        seen.push(list);
        for (let index = 0; index < size; index += 1) list.push(read());
        return list;
      }
      case 11:
        at += 10;
        return data.readDoubleBE(at - 10);
      case 12:
      case 15:
        return text(long());
      case 16:
        text(short());
        return fields();
      default:
        throw new Error(`unknown value kind ${kind} at ${at}`);
    }
  };
  const values: Value[] = [];
  while (at < data.length) values.push(read());
  return values;
}
