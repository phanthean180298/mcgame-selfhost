/** Talks of two people in a window of their own, kept while the page is open. The words travel in the form of the original, so its players read them too. */
import type { AutoAnswers } from "./autoAnswer.ts";
import type { Session } from "./session.ts";
import { plain } from "./talk.ts";

export interface Said { readonly who: string; readonly time: string; readonly words: string }
export interface Talk { readonly id: string; readonly name: string; readonly said: readonly Said[]; readonly isNew: boolean }
/** The original takes fewer signs than this at once. */
const TOO_LONG = 55;
const REFUSED = "Chữ số quá nhiều hoặc từ không hợp lệ";
const AWAY = "Người chơi không online";
const LINK = /\[@[A-Z]+\|[^\]]*\]/;
const TIME = /\[(\d{1,2}:\d{2}(?::\d{2})?)\]/;

export const wrapped = (id: string, name: string, time: string, words: string): string => `[@PID|${id}|${name}|0|0|0]<font color='#00ff00'>[${time}]:</font><p><br>${words}<p><br>`;
export function saidIn(message: string, who: string): Said {
  const rest = message.replace(LINK, "");
  const time = TIME.exec(rest)?.[1] ?? "";
  return { who, time, words: plain(rest.replace(/^.*?\]:<\/font>/s, "")).trim() };
}
const now = (): string => new Date().toLocaleTimeString("vi-VN", { hour12: false });

export class PrivateChats {
  talks: readonly Talk[] = [];
  readonly changed = new Set<() => void>();
  /** Who is being read, so that the words of this person are not new. */
  private readonly read = new Set<string>();
  constructor(private readonly session: Session, private readonly isShut: (name: string) => boolean, private readonly tell: (words: string) => void, private readonly answers?: AutoAnswers) {
    session.listen("onP2pWisper", (message, id, name) => this.hear(String(message ?? ""), String(id), String(name ?? "")));
    session.listen("onP2pWisperError", () => tell(AWAY));
  }
  talkWith(id: string): Talk | undefined { return this.talks.find((one) => one.id === id); }
  open(id: string, name: string): void {
    this.read.add(id);
    this.put(id, name, [], false);
  }
  shut(id: string): void { this.read.delete(id); }
  /** Tells whether the words went out. */
  send(id: string, words: string): boolean {
    const { session } = this;
    const talk = this.talkWith(id);
    const clean = words.replace(/[<>[\]|]/g, "").trim();
    if (!talk || !clean) return false;
    if (clean.length >= TOO_LONG) { this.tell(REFUSED); return false; }
    const [own, time] = [String(session.self.name ?? ""), now()];
    session.askQuiet("p2pWisper", wrapped(session.me, own, time, clean), Number(session.me), Number(id)).catch(() => this.tell("Chưa gửi được, hãy thử lại."));
    this.put(id, talk.name, [{ who: own, time, words: clean }], false);
    return true;
  }
  private hear(message: string, id: string, name: string): void {
    if (this.isShut(name)) return;
    const said = saidIn(message, name);
    if (!said.words) return;
    const isNew = !this.read.has(id);
    this.put(id, name, [said], isNew);
    const answer = this.answers?.answerFor(id);
    if (answer) this.send(id, answer);
    if (isNew) this.tell(`${name} gửi cho bạn một tin chat riêng. Mở Giao lưu, Chat log để xem.`);
  }
  private put(id: string, name: string, more: readonly Said[], isNew: boolean): void {
    const talk = this.talkWith(id);
    this.talks = [...this.talks.filter((one) => one.id !== id), { id, name: name || talk?.name || "", said: [...(talk?.said ?? []), ...more], isNew }];
    for (const draw of this.changed) draw();
  }
}
