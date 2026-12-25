/** The server side of a browser WebSocket, for text messages only. */
import { createHash } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

const GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const MAX_MESSAGE = 1 << 20;

export interface BrowserSocket {
  send(text: string): void;
  close(): void;
}

function frame(code: number, body: Buffer): Buffer {
  const { length } = body;
  const head = length < 126 ? Buffer.alloc(2) : length < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
  head[0] = 0x80 | code;
  if (length < 126) head[1] = length;
  else if (length < 65536) {
    head[1] = 126;
    head.writeUInt16BE(length, 2);
  } else {
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(length), 2);
  }
  return Buffer.concat([head, body]);
}

export function acceptSocket(request: IncomingMessage, stream: Duplex, onText: (text: string) => void, onClose: () => void): BrowserSocket {
  const key = createHash("sha1").update(`${request.headers["sec-websocket-key"]}${GUID}`).digest("base64");
  stream.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${key}\r\n\r\n`);
  let data = Buffer.alloc(0);
  let parts: Buffer[] = [];
  stream.on("data", (part: Buffer) => {
    data = Buffer.concat([data, part]);
    for (;;) {
      if (data.length < 6) return;
      const code = (data[0] ?? 0) & 15;
      const short = (data[1] ?? 0) & 127;
      const extra = short === 126 ? 2 : short === 127 ? 8 : 0;
      if (data.length < 6 + extra) return;
      const size = short === 126 ? data.readUInt16BE(2) : short === 127 ? Number(data.readBigUInt64BE(2)) : short;
      if (size > MAX_MESSAGE) return void stream.destroy();
      const from = 6 + extra;
      if (data.length < from + size) return;
      const mask = data.subarray(2 + extra, from);
      const body = Buffer.from(data.subarray(from, from + size).map((byte, index) => byte ^ (mask[index & 3] ?? 0)));
      const isLast = ((data[0] ?? 0) & 128) !== 0;
      data = data.subarray(from + size);
      if (code === 8) return void stream.end(frame(8, Buffer.alloc(0)));
      if (code === 9) stream.write(frame(10, body));
      if (code <= 1) {
        parts = [...parts, body];
        if (isLast) {
          const whole = Buffer.concat(parts).toString("utf8");
          parts = [];
          onText(whole);
        }
      }
    }
  });
  stream.on("error", () => stream.destroy());
  stream.on("close", onClose);
  return { send: (text) => void stream.write(frame(1, Buffer.from(text, "utf8"))), close: () => void stream.end(frame(8, Buffer.alloc(0))) };
}
