import type { ErrorCode, EventMessage, OperationName, WorldEntered } from "@protocol";

interface Request {
  id: number;
  op: OperationName;
  data: Record<string, unknown>;
}

export type Answer = { ok: true; data: unknown; before?: EventMessage[] } | { ok: false; code: ErrorCode } | "silent";
export type Rule = (request: Request) => Answer;

export const ok = (data: unknown = {}, before: EventMessage[] = []): Answer => ({ ok: true, data, before });
export const no = (code: ErrorCode): Answer => ({ ok: false, code });

export const HERO = { id: "9007199254740993", name: "Mận", level: 3, profession: 2, body: "female" } as const;

export const entered = (over: Partial<WorldEntered> = {}): WorldEntered => ({
  map: { id: 7, width: 2000, height: 1500, gates: [{ id: "g1", x: 1000, y: 500, toMapId: 8 }] },
  self: { ...HERO, x: 500, y: 500 },
  others: [{ ...HERO, id: "2", name: "Tèo", body: "male", x: 600, y: 600 }],
  ...over,
});

/** Stands in for the browser's socket and answers like the server described in docs/protocol. */
export class FakeServer {
  readonly requests: Request[] = [];
  readonly sockets: FakeSocket[] = [];
  isDown = false;
  rules: Partial<Record<OperationName, Rule>> = {
    "session.hello": () => ok({ protocol: 1, serverTime: 0 }),
    "session.ping": () => ok({ serverTime: 0 }),
    "session.sign_in": () => ok({ characters: [HERO] }),
    "character.enter": () => ok({}, [{ event: "world.entered", data: entered() }]),
    "world.move": () => ok(),
  };

  readonly createSocket = (): WebSocket => {
    const socket = new FakeSocket(this);
    this.sockets.push(socket);
    return socket as unknown as WebSocket;
  };

  get socket(): FakeSocket {
    const last = this.sockets.at(-1);
    if (!last) throw new Error("no socket yet");
    return last;
  }

  sent(op: OperationName): Request[] {
    return this.requests.filter((request) => request.op === op);
  }

  answer(socket: FakeSocket, raw: string): void {
    const request = JSON.parse(raw) as Request;
    this.requests.push(request);
    const answer = this.rules[request.op]?.(request) ?? no("unknown_op");
    if (answer === "silent") return;
    const replyTo = request.id;
    queueMicrotask(() => {
      if (!answer.ok) return socket.push({ replyTo, ok: false, error: { code: answer.code } });
      answer.before?.forEach((event) => socket.push(event));
      socket.push({ replyTo, ok: true, data: answer.data });
    });
  }
}

export class FakeSocket {
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((message: { data: unknown }) => void) | null = null;
  isClosed = false;

  constructor(private readonly server: FakeServer) {
    queueMicrotask(() => (server.isDown ? this.drop() : this.onopen?.()));
  }

  send(raw: string): void {
    this.server.answer(this, raw);
  }

  close(): void {
    this.isClosed = true;
  }

  push(message: unknown): void {
    if (!this.isClosed) this.onmessage?.({ data: typeof message === "string" ? message : JSON.stringify(message) });
  }

  drop(): void {
    this.isClosed = true;
    this.onclose?.();
  }
}
