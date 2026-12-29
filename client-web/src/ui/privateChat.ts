/** A talk of two people and the list of all of them, in the places of the original (ChatPanel, ChatPanelManager). */
import "./privateChat.css";
import { classOf } from "../game/classes.ts";
import { dict } from "../game/battle.ts";
import { numberOf } from "../game/hero.ts";
import type { PrivateChats } from "../game/privateChat.ts";
import type { Session } from "../game/session.ts";
import { portraitOf } from "../world/look.ts";
import { make } from "./dom.ts";
import { line, press, shown } from "./exact.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

export class PrivateChatWindows {
  private readonly open = new Map<string, { readonly box: HTMLElement; readonly draw: () => void }>();
  private log: HTMLElement | undefined;
  private readonly names = make("div", "chat-log scroll");
  constructor(private readonly chats: PrivateChats, private readonly session: Session, private readonly ui: HTMLElement) {
    chats.changed.add(() => { for (const { draw } of this.open.values()) draw(); this.drawLog(); });
  }

  talk(id: string, name: string): void {
    const old = this.open.get(id);
    if (old) return showWindow(this.ui, old.box);
    const [who, job, level] = [shown([119, 34.3, 88, 17], "left"), shown([119, 54, 88, 17], "left"), shown([119, 74, 88, 17], "left")];
    who.textContent = name;
    const face = at(make("div", "chat-face"), 22, 41, 47, 44.5);
    const said = make("div", "scroll chat-said");
    const input = at(Object.assign(make("textarea", "chat-input"), { ariaLabel: `Nhắn cho ${name}`, maxLength: 54 }), 22, 274, 237, 75);
    const send = (): void => { if (this.chats.send(id, input.value)) input.value = ""; input.focus({ preventScroll: true }); };
    input.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") event.stopPropagation();
      if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); send(); }
    });
    const draw = (): void => {
      const talk = this.chats.talkWith(id);
      said.replaceChildren(...(talk?.said ?? []).flatMap(({ who: from, time, words }) => [make("p", "", make("b", "", `[${from}]`), make("span", "time", `[${time}]:`)), make("p", "", words)]));
      said.scrollTop = said.scrollHeight;
    };
    const box = originalWindow("Chat", { width: 280, height: 396 }, () => this.close(id), face,
      line("Tên", [79, 34, 38, 18]), line("Nghề", [79, 54, 38, 18]), line("Cấp", [79, 74, 38, 18]), who, job, level, press("Chat log", [210, 35, 49, 20], "pay", () => this.toggleLog(), 11),
      at(make("div", "well", said), 22, 107, 237, 139), input, press("OK", [142.5, 353.5, 50, 23], "plain", send), press("Đóng", [212, 353.5, 50, 23], "plain", () => this.close(id)));
    box.classList.add("private-chat");
    this.open.set(id, { box, draw });
    this.chats.open(id, name);
    showWindow(this.ui, box);
    input.focus({ preventScroll: true });
    /** Somebody who is away has no face and no level here. */
    this.session.ask("showChaInfo", Number(id)).then((value) => {
      const data = dict(dict(value).data);
      job.textContent = classOf(numberOf(data, "classId"))?.name ?? "";
      level.textContent = numberOf(data, "level") > 0 ? String(numberOf(data, "level")) : "";
      const picture = portraitOf(String(data.iconCode ?? ""));
      if (picture) face.replaceChildren(Object.assign(make("img"), { src: picture, alt: "" }));
    }).catch(() => undefined);
  }
  private close(id: string): void {
    dropWindow(this.open.get(id)?.box);
    this.open.delete(id);
    this.chats.shut(id);
  }
  toggleLog(): void {
    if (this.log) { dropWindow(this.log); this.log = undefined; return; }
    this.log = originalWindow("Chat log", { width: 166, height: 396 }, () => this.toggleLog(), at(this.names, 15, 40, 136, 336));
    this.log.classList.add("chat-log-window");
    this.names.title = "Nhấp đôi để mở ghi chép chat";
    showWindow(this.ui, this.log);
    this.drawLog();
  }
  private drawLog(): void {
    if (!this.log) return;
    const talks = [...this.chats.talks].filter(({ said }) => said.length > 0).sort((one, two) => Number(two.isNew) - Number(one.isNew));
    this.names.replaceChildren(...talks.map(({ id, name, isNew }) => {
      const row = Object.assign(make("button", isNew ? "new" : "", name), { type: "button" });
      row.addEventListener("dblclick", () => this.talk(id, name));
      row.addEventListener("keydown", (event) => { if (event.key !== "Enter") return; event.preventDefault(); event.stopPropagation(); this.talk(id, name); });
      return row;
    }));
  }
}
