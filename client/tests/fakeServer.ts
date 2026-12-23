import type { BattleRound, BattleStarted, ErrorCode, EventMessage, Fighter, OperationName, Step, WorldEntered } from "@protocol";

interface Request {
  id: number;
  op: OperationName;
  data: Record<string, unknown>;
}

export type Answer = { ok: true; data: unknown; before?: EventMessage[] } | { ok: false; code: ErrorCode; position?: number } | "silent";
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

export const fighter = (over: Partial<Fighter>): Fighter => ({
  place: 0, side: "enemy", kind: "monster", actorId: "", ownerId: "", monsterId: 4, name: "", boss: false,
  level: 1, hp: 50, hpMax: 50, mp: 0, mpMax: 0, ...over,
});
export const ME = fighter({ place: 12, side: "ally", kind: "player", actorId: HERO.id, name: HERO.name, hp: 100, hpMax: 100, mp: 20, mpMax: 20 });
export const battleStart = (over: Partial<BattleStarted> = {}): BattleStarted => ({
  resumed: false, round: 1, ownPlace: 12, turnSeconds: 30, fighters: [fighter({}), fighter({ place: 3 }), ME], ...over,
});
export const step = (over: Partial<Step>): Step => ({
  kind: "attack", place: 12, target: 0, skillId: 0, amount: 10, critical: false, missed: false, blocked: false, targetHp: 40, ...over,
});
export const battleRound = (over: Partial<BattleRound> = {}): BattleRound => ({
  round: 1, steps: [step({})], fighters: [fighter({ hp: 40 }), fighter({ place: 3 }), ME], ended: false, outcome: "", ...over,
});

/** Stands in for the browser's socket and answers like the server described in docs/protocol. */
export class FakeServer {
  readonly requests: Request[] = [];
  readonly sockets: FakeSocket[] = [];
  isDown = false;
  rules: Partial<Record<OperationName, Rule>> = {
    "session.hello": () => ok({ protocol: 1, serverTime: 0, ageRating: "16+" }),
    "session.ping": () => ok({ serverTime: 0 }),
    "session.sign_in": () => ok({ characters: [HERO], limit: 4 }),
    "character.enter": () => ok({}, [{ event: "world.entered", data: entered() }]),
    "world.move": () => ok(),
    "battle.skills": () => ok({ skills: [{ id: 5, level: 1, mpCost: 8, target: "self" }] }),
    "bag.list": () => ok({ items: [] }),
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
      if (!answer.ok) return socket.push({ replyTo, ok: false, error: { code: answer.code, position: answer.position } });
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
