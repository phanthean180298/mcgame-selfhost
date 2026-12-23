import {
  PROTOCOL_VERSION,
  type ErrorCode,
  type EventMessage,
  type HelloReply,
  type OperationName,
  type Operations,
  type ReplyMessage,
} from "@protocol";

const PING_EVERY_MS = 20_000;
const REPLY_TIMEOUT_MS = 15_000;

export class RefusedError extends Error {
  constructor(
    readonly op: OperationName,
    readonly code: ErrorCode,
    /** Place in the waiting line, only with `server_full`. */
    readonly position?: number,
  ) {
    super(`${op} refused: ${code}`);
  }
}

export class LostError extends Error {
  constructor() {
    super("connection lost");
  }
}

export interface ConnectionHandlers {
  onEvent(message: EventMessage): void;
  /** Called once, unless `close()` was called first. */
  onLost(): void;
}

export type SocketFactory = (url: string) => WebSocket;

interface Waiting {
  op: OperationName;
  resolve(data: unknown): void;
  reject(error: Error): void;
  timer: ReturnType<typeof setTimeout>;
}

function parseMessage(raw: unknown): ReplyMessage | EventMessage | undefined {
  if (typeof raw !== "string") return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return undefined;
    if ("event" in value && typeof value.event === "string" && "data" in value) return value as EventMessage;
    if ("replyTo" in value && typeof value.replyTo === "number" && "ok" in value) return value as ReplyMessage;
  } catch {
    return undefined;
  }
  return undefined;
}

/** One socket: matches replies to requests, keeps the line alive and reports when it drops. */
export class Connection {
  /** Settles when the server has accepted this client's protocol version. */
  readonly ready: Promise<HelloReply>;
  private readonly socket: WebSocket;
  private readonly waiting = new Map<number, Waiting>();
  private nextId = 1;
  private isClosed = false;
  private pingTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    url: string,
    private readonly handlers: ConnectionHandlers,
    createSocket: SocketFactory = (address) => new WebSocket(address),
  ) {
    this.socket = createSocket(url);
    const opened = new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => this.lose(), REPLY_TIMEOUT_MS);
      this.socket.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      this.socket.onclose = () => {
        clearTimeout(timer);
        reject(new LostError());
        this.lose();
      };
    });
    this.socket.onmessage = (message) => this.receive(message.data);
    this.ready = opened.then(async () => {
      const hello = await this.request("session.hello", { protocol: PROTOCOL_VERSION });
      if (this.isClosed) return hello;
      this.pingTimer = setInterval(() => {
        this.request("session.ping", {}).catch(() => undefined);
      }, PING_EVERY_MS);
      return hello;
    });
    this.ready.catch(() => undefined);
  }

  get isOpen(): boolean {
    return !this.isClosed;
  }

  request<K extends OperationName>(op: K, data: Operations[K]["request"]): Promise<Operations[K]["reply"]> {
    if (this.isClosed) return Promise.reject(new LostError());
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.lose(), REPLY_TIMEOUT_MS);
      this.waiting.set(id, { op, resolve: (reply) => resolve(reply as Operations[K]["reply"]), reject, timer });
      this.socket.send(JSON.stringify({ id, op, data }));
    });
  }

  close(): void {
    this.shut();
  }

  private receive(raw: unknown): void {
    if (this.isClosed) return;
    const message = parseMessage(raw);
    if (!message) {
      console.warn("unreadable message from the server");
      return;
    }
    if ("event" in message) {
      this.handlers.onEvent(message);
      return;
    }
    const waiting = this.waiting.get(message.replyTo);
    if (!waiting) {
      console.warn("reply to an unknown request", message.replyTo);
      return;
    }
    this.waiting.delete(message.replyTo);
    clearTimeout(waiting.timer);
    if (message.ok) waiting.resolve(message.data);
    else waiting.reject(new RefusedError(waiting.op, message.error.code, message.error.position));
  }

  private lose(): void {
    if (this.shut()) this.handlers.onLost();
  }

  private shut(): boolean {
    if (this.isClosed) return false;
    this.isClosed = true;
    clearInterval(this.pingTimer);
    for (const { reject, timer } of this.waiting.values()) {
      clearTimeout(timer);
      reject(new LostError());
    }
    this.waiting.clear();
    this.socket.close();
    return true;
  }
}
