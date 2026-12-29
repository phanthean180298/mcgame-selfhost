/** One connection to the game server. Calls and answers have the names and the order of the original program. */
export type Value = null | boolean | number | string | readonly Value[] | { readonly [key: string]: Value };
type Listener = (...args: readonly Value[]) => void;
type Incoming = { readonly call: string; readonly args: readonly Value[] } | { readonly id: number; readonly ok: boolean; readonly value: Value };

const CONNECT_REPLY = 1;
const LONGEST_WAIT = 15_000;

export class Channel {
  private readonly socket: WebSocket;
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly waiting = new Map<number, { readonly done: (value: Value) => void; readonly fail: (error: Error) => void }>();
  private lastId = CONNECT_REPLY;
  readonly ready: Promise<Value>;
  onClose: () => void = () => undefined;

  constructor(app: string, args: readonly Value[]) {
    this.socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/remote`);
    this.ready = this.reply(CONNECT_REPLY);
    this.socket.onopen = () => this.socket.send(JSON.stringify({ app, connect: args }));
    this.socket.onmessage = ({ data }) => this.receive(JSON.parse(String(data)) as Incoming);
    this.socket.onclose = () => {
      for (const { fail } of this.waiting.values()) fail(new Error("Mất kết nối với máy chủ."));
      this.waiting.clear();
      this.onClose();
    };
  }

  on(call: string, listener: Listener): void {
    this.listeners.set(call, new Set([...(this.listeners.get(call) ?? []), listener]));
  }
  /** Waits for the next time the server makes this call. */
  next(call: string): Promise<readonly Value[]> {
    return new Promise((done, fail) => {
      const stop = (): void => void this.listeners.get(call)?.delete(listener);
      const timer = setTimeout(() => { stop(); fail(new Error("Máy chủ trả lời quá lâu.")); }, LONGEST_WAIT);
      const listener: Listener = (...args) => { clearTimeout(timer); stop(); done(args); };
      this.on(call, listener);
    });
  }
  send(call: string, ...args: readonly Value[]): void {
    this.ask(call, ...args).catch((error: unknown) => console.warn(`${call}: ${String(error)}`));
  }
  /** Like send, for calls where the player must hear about a refusal. */
  ask(call: string, ...args: readonly Value[]): Promise<Value> {
    if (!this.isOpen) return Promise.reject(new Error("Mất kết nối với máy chủ."));
    this.lastId += 1;
    const answer = this.reply(this.lastId);
    this.socket.send(JSON.stringify({ id: this.lastId, call, args }));
    return answer;
  }
  get isOpen(): boolean { return this.socket.readyState === WebSocket.OPEN; }
  close(): void {
    this.onClose = () => undefined;
    this.socket.close();
  }

  private reply(id: number): Promise<Value> {
    return new Promise((done, fail) => this.waiting.set(id, { done, fail }));
  }
  private receive(message: Incoming): void {
    if ("call" in message) {
      for (const listener of [...(this.listeners.get(message.call) ?? [])]) listener(...message.args);
      return;
    }
    const waiting = this.waiting.get(message.id);
    this.waiting.delete(message.id);
    if (message.ok) waiting?.done(message.value);
    else waiting?.fail(refusalOf(message.value));
  }
}
const REASONS: Readonly<Record<string, string>> = {
  ERR_LOGIN_FAILED: "Sai tài khoản hoặc mật khẩu.",
  ERR_LOGIN_BANNED: "Tài khoản này đang bị khóa.",
  ERR_IP_BAN: "Địa chỉ mạng này đang bị chặn.",
  SERVER_NOT_READY: "Máy chủ đang khởi động lại, hãy thử lại sau ít phút.",
  ERR_LOGINED: "Tài khoản này đang được dùng ở nơi khác.",
};
/** The account is still in the game somewhere, or its last connection has not ended yet. */
export class StillPlaying extends Error {}
export function refusalOf(value: Value): Error {
  const { application, description } = (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Record<string, Value>;
  const text = [application, description].find((part) => typeof part === "string" && part.length > 0);
  const words = text ? REASONS[String(text)] ?? String(text) : "Máy chủ từ chối kết nối.";
  return text === "ERR_LOGINED" ? new StillPlaying(words) : new Error(words);
}
