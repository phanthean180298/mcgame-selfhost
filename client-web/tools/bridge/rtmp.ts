/** One connection to the game server in its original protocol (RTMP without encryption). */
import { randomBytes } from "node:crypto";
import { connect, type Socket } from "node:net";
import { decodeAll, encode, NamedList, type Value } from "./amf.ts";

const HAND = 1536;
const CONNECT_TIMEOUT_MS = 10_000;

export interface RemoteEvents {
  /** The server calls a function of the client. */
  onCall(name: string, args: readonly Value[]): void;
  onReply(id: number, isGood: boolean, value: Value): void;
  onClose(): void;
}

interface Chunk {
  time: number;
  size: number;
  type: number;
  hasLongTime: boolean;
  parts: Buffer[];
  got: number;
}

export class Remote {
  private readonly socket: Socket;
  private data = Buffer.alloc(0);
  private phase: "hello" | "answer" | "open" = "hello";
  private inSize = 4096;
  private received = 0;
  private acknowledged = 0;
  private window = 2_500_000;
  private readonly chunks = new Map<number, Chunk>();

  constructor(
    host: string,
    port: number,
    private readonly app: string,
    private readonly credentials: readonly Value[],
    private readonly events: RemoteEvents,
  ) {
    this.socket = connect({ host, port, noDelay: true });
    this.socket.setTimeout(CONNECT_TIMEOUT_MS, () => this.phase !== "open" && this.socket.destroy());
    this.socket.on("connect", () => this.socket.write(Buffer.concat([Buffer.from([3, 0, 0, 0, 0, 0, 0, 0, 0]), randomBytes(HAND - 8)])));
    this.socket.on("data", (part) => {
      this.data = Buffer.concat([this.data, part]);
      this.received += part.length;
      try {
        this.advance();
      } catch (error) {
        console.error("bridge: could not read what the server sent", error);
        this.socket.destroy();
      }
    });
    this.socket.on("error", (error) => console.error("bridge:", error.message));
    this.socket.on("close", () => events.onClose());
  }

  call(id: number, name: string, args: readonly Value[]): void {
    this.command(name, id, [null, ...args]);
  }

  close(): void {
    this.socket.end();
  }

  private command(name: string, id: number, rest: readonly (Value | NamedList)[]): void {
    this.send(3, 20, Buffer.concat([encode(name), encode(id), ...rest.map(encode)]));
  }

  private send(channel: number, type: number, body: Buffer): void {
    const head = Buffer.alloc(12);
    head[0] = channel;
    head.writeUIntBE(body.length, 4, 3);
    head[7] = type;
    const parts: Buffer[] = [head];
    for (let at = 0; at < body.length || at === 0; at += 128) {
      if (at > 0) parts.push(Buffer.from([0xc0 | channel]));
      parts.push(body.subarray(at, at + 128));
    }
    this.socket.write(Buffer.concat(parts));
  }

  private advance(): void {
    if (this.phase === "hello") {
      if (this.data.length < 1 + HAND) return;
      this.socket.write(this.data.subarray(1, 1 + HAND));
      this.data = this.data.subarray(1 + HAND);
      this.phase = "answer";
    }
    if (this.phase === "answer") {
      if (this.data.length < HAND) return;
      this.data = this.data.subarray(HAND);
      this.phase = "open";
      const url = `rtmp://127.0.0.1:1935/${this.app}`;
      this.command("connect", 1, [
        { app: this.app, flashVer: "MAC 32,0,0,465", tcUrl: url, fpad: false, capabilities: 239, audioCodecs: 3575, videoCodecs: 252, videoFunction: 1, objectEncoding: 0 },
        new NamedList(this.credentials),
      ]);
    }
    while (this.readChunk());
    if (this.received - this.acknowledged > this.window / 2) {
      this.acknowledged = this.received;
      const body = Buffer.alloc(4);
      body.writeUInt32BE(this.received >>> 0);
      this.send(2, 3, body);
    }
  }

  private readChunk(): boolean {
    const { data } = this;
    if (data.length < 1) return false;
    const first = data[0] ?? 0;
    const low = first & 63;
    const idSize = low === 0 ? 1 : low === 1 ? 2 : 0;
    let at = 1 + idSize;
    const headSize = [11, 7, 3, 0][first >> 6] ?? 0;
    if (data.length < at + headSize + 4 && data.length < at + headSize) return false;
    const id = low === 0 ? 64 + (data[1] ?? 0) : low === 1 ? 64 + (data[1] ?? 0) + (data[2] ?? 0) * 256 : low;
    const chunk = this.chunks.get(id) ?? { time: 0, size: 0, type: 0, hasLongTime: false, parts: [], got: 0 };
    let { size, type, hasLongTime } = chunk;
    if (headSize >= 3) hasLongTime = data.readUIntBE(at, 3) === 0xffffff;
    if (headSize >= 7) {
      size = data.readUIntBE(at + 3, 3);
      type = data[at + 6] ?? 0;
    }
    at += headSize + (hasLongTime ? 4 : 0);
    const part = Math.min(this.inSize, size - chunk.got);
    if (data.length < at + part) return false;
    const next = { ...chunk, size, type, hasLongTime, parts: [...chunk.parts, data.subarray(at, at + part)], got: chunk.got + part };
    this.data = data.subarray(at + part);
    if (next.got >= size) {
      this.chunks.set(id, { ...next, parts: [], got: 0 });
      this.message(type, Buffer.concat(next.parts));
    } else this.chunks.set(id, next);
    return true;
  }

  private message(type: number, body: Buffer): void {
    if (type === 1) this.inSize = body.readUInt32BE(0) & 0x7fffffff;
    else if (type === 5) this.window = body.readUInt32BE(0);
    else if (type === 4 && body.readUInt16BE(0) === 6) this.send(2, 4, Buffer.concat([Buffer.from([0, 7]), body.subarray(2)]));
    else if (type === 20 || type === 17) {
      const [name, id, , ...args] = decodeAll(type === 17 ? body.subarray(1) : body);
      if (name === "_result" || name === "_error") this.events.onReply(Number(id), name === "_result", args[0] ?? null);
      else this.events.onCall(String(name), args);
    }
  }
}
