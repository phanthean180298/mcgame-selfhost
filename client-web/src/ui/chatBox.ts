/** The chat box of the original, bottom left: the lines lie on the map, below them the row of channels and the bar to write in. */
import "./chatBox.css";
import { FACES, type Line, type OpenRoom, type Room } from "../game/chat.ts";
import { partsOf, shownAs, withCodes, type ChatLink } from "../game/chatLinks.ts";
import { petNamed, thingNamed } from "../game/namedInChat.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { achievements } from "./data.ts";
import { deedTip } from "./deedCard.ts";
import { make } from "./dom.ts";
import { face, withFaces } from "./faces.ts";
import { hint } from "./hover.ts";
import { QUALITIES, see } from "./itemView.ts";
import { petTip } from "./tips.ts";

type Shown = "all" | Room;
const TABS: readonly (readonly [shown: Shown, name: string])[] = [["all", "Toàn Bộ"], ["world", "Thế Giới"], ["local", "Hiện tại"], ["guild", "Bang Hội"], ["team", "Nhóm"], ["whisper", "Mật Ngữ"], ["personal", "Chỉ Thị"], ["system", "Hệ thống"], ["event", "Sự việc"]];
const NAMES = new Map(TABS);
/** These two are called otherwise in front of a line than on their button. */
const SIGNS: Partial<Readonly<Record<Room, string>>> = { personal: "Thông báo", event: "Sự kiện" };
const WRITE: readonly OpenRoom[] = ["local", "world", "guild", "team"];
/** The server takes one line in this time. */
const PAUSE = 1100;
const LONGEST = 100;
/** Of the lines alone: the original has 21 dots more for the row of channels. */
const [LOWEST, HIGHEST, HEIGHT_STEP] = [119, 479, 20];
const NEAR_END = 24;
const small = matchMedia("(max-width: 959px), (max-height: 480px)");

function tool(className: string, name: string, words: string, act: () => void): HTMLButtonElement {
  const element = make("button", className, words);
  Object.assign(element, { type: "button", ariaLabel: name, title: name });
  element.addEventListener("click", act);
  return element;
}

/** The name of a thing in a line. Its explanation shows under the mouse, or after a long press. */
function linked(link: ChatLink, session: Session): HTMLElement {
  if ("pet" in link) {
    const name = make("span", "chat-link", shownAs(link));
    name.dataset.quality = QUALITIES[link.rank] ?? "common";
    return hint(name, async () => { const pet = await petNamed(session, link.pet); return pet && petTip(pet); });
  }
  if ("thing" in link) {
    const name = make("span", "chat-link", shownAs(link));
    name.dataset.quality = QUALITIES[link.rank] ?? "common";
    return hint(name, async () => { const thing = await thingNamed(session, link); return thing && (await see(thing)).item.tip?.(); });
  }
  if ("achievement" in link) {
    const name = make("span", "chat-link", shownAs(link));
    const deed = achievements().then((all) => all.find(({ id }) => id === link.achievement));
    deed.then((one) => { name.dataset.quality = QUALITIES[one?.color ?? 0] ?? "common"; }).catch((error: unknown) => console.warn("The colour of an achievement could not be read.", error));
    return hint(name, async () => { const one = await deed; return one && deedTip(one); });
  }
  const thing = { id: 0, equipment: link.equipment, template: link.template, place: 0, count: 1, color: 0, stars: 0, prefix: 0, bound: false, bonuses: [] };
  const name = make("span", "chat-link", shownAs(link));
  const seen = see(thing);
  seen.then(({ item }) => { name.dataset.quality = item.quality; }).catch((error: unknown) => console.warn("The colour of a thing could not be read.", error));
  return hint(name, async () => (await seen).item.tip?.());
}
/** Answers with a way to start a talk with one person. */
export function showChat(ui: HTMLElement, session: Session, tell: (words: string) => void): (name: string) => void {
  let shown: Shown = "all";
  let room: OpenRoom = "local";
  let height = 219;
  let locked = false;
  let cleared: Line | undefined;
  let last = -PAUSE;
  let links: readonly ChatLink[] = [];
  const lines = make("div", "chat-lines");
  lines.role = "log";
  lines.tabIndex = 0;
  const draw = (): void => {
    const atEnd = lines.scrollHeight - lines.scrollTop - lines.clientHeight < NEAR_END;
    const from = cleared ? session.said.indexOf(cleared) + 1 : 0;
    lines.replaceChildren(...session.said.slice(from).filter((line) => shown === "all" || line.room === shown).map(({ room: channel, who, words, thing }) => {
      const line = make("p", "", make("b", "", `[${SIGNS[channel] ?? NAMES.get(channel)}] `), ...(who ? [make("strong", "", `${who}: `)] : []), ...partsOf(words).flatMap((part) => (typeof part === "string" ? withFaces(part) : [linked(part, session)])));
      line.dataset.room = channel;
      if (thing) {
        const name = make("span", "chat-thing", thing.name);
        name.dataset.quality = QUALITIES[thing.color] ?? "common";
        line.append(name, ...(thing.count > 1 ? [` x${thing.count}`] : []));
      }
      return line;
    }));
    if (!locked && atEnd) lines.scrollTop = lines.scrollHeight;
  };
  const heads = TABS.map(([name, words]) => {
    const head = tool("", words, words, () => {
      shown = name;
      heads.forEach((other, index) => { other.ariaPressed = String(TABS[index]![0] === shown); });
      draw();
      lines.scrollTop = lines.scrollHeight;
    });
    head.ariaPressed = String(name === shown);
    return head;
  });
  const resize = (step: number): void => {
    height = Math.min(HIGHEST, Math.max(LOWEST, height + step * HEIGHT_STEP));
    lines.style.height = `${height}px`;
    lines.scrollTop = lines.scrollHeight;
  };
  const lock = tool("chat-tool lock", "Khóa khung chat để cuộn xem lại", "", () => {
    locked = !locked;
    lock.ariaPressed = String(locked);
    lines.classList.toggle("held", locked);
    if (!locked) lines.scrollTop = lines.scrollHeight;
  });
  lock.ariaPressed = "false";
  const sheet = make("div", "chat-sheet", lines, make("div", "chat-head", make("div", "chat-tabs", ...heads),
    tool("chat-tool wipe", "Xóa khung chat", "", () => { cleared = session.said.at(-1); draw(); }), tool("chat-tool", "Mở rộng khung chat", "+", () => resize(1)), tool("chat-tool", "Thu nhỏ khung chat", "−", () => resize(-1)), lock));

  const word = Object.assign(make("input"), { type: "text", maxLength: LONGEST, placeholder: "Nhập nội dung rồi bấm Enter", ariaLabel: "Nội dung chat", autocomplete: "off", enterKeyHint: "send" } as const);
  const rooms = make("div", "chat-rooms");
  rooms.hidden = true;
  const channel = tool("chat-room", "Kênh đang nói", "", () => { rooms.hidden = !rooms.hidden; faces.hidden = true; });
  const choose = (next: OpenRoom): void => { room = next; channel.textContent = `${NAMES.get(next)} ↑`; rooms.hidden = true; };
  rooms.append(...WRITE.map((name) => tool("", NAMES.get(name)!, NAMES.get(name)!, () => { choose(name); word.focus(); })));
  const faces = make("div", "chat-faces", ...FACES.map((code) => { const key = tool("", code, "", () => { faces.hidden = true; speak(`${code} `); }); key.append(face(code)); return key; }));
  faces.hidden = true;
  const smile = tool("chat-face", "Biểu cảm", "", () => { faces.hidden = !faces.hidden; rooms.hidden = true; });
  smile.append(face("/smile"));
  const send = Object.assign(make("button", "chat-send", "Gửi"), { type: "submit" } as const);
  const form = make("form", "chat-bar", channel, word, send, smile);
  const speak = (words: string): boolean => {
    if (performance.now() - last < PAUSE) { tell("Bạn nói nhanh quá, đợi một giây nhé."); return false; }
    last = performance.now();
    void attempt(session, tell, session.say(room, words), "Chưa gửi được lời nhắn.");
    return true;
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const words = word.value.trim();
    if (!words) return word.blur();
    if (!speak(withCodes(words, links))) return;
    word.value = "";
    links = [];
  });
  document.addEventListener("chat-link", (event) => {
    const link = (event as CustomEvent<ChatLink>).detail;
    open(true);
    if (word.value.length + shownAs(link).length > LONGEST) return tell("Lời nhắn đã đủ dài, không thêm được nữa.");
    links = [...links, link];
    word.value += `${shownAs(link)} `;
    word.focus();
  });
  const body = make("div", "chat-body", sheet, form, rooms, faces);
  const fold = tool("chat-fold", "Ẩn khung chat", "", () => open(body.hidden === true));
  const open = (on: boolean): void => {
    body.hidden = !on;
    fold.ariaExpanded = String(on);
    fold.ariaLabel = fold.title = on ? "Ẩn khung chat" : "Hiện khung chat";
    if (on) { draw(); lines.scrollTop = lines.scrollHeight; }
  };
  const box = make("aside", "chat", body, fold);
  box.ariaLabel = "Khung chat";
  small.addEventListener("change", () => open(!small.matches));
  session.chatChanged.add(draw);
  /** Enter starts to write, as in the original. */
  addEventListener("keydown", ({ key, target }) => { if (key === "Enter" && target === document.body && !body.hidden) word.focus(); });
  ui.append(box);
  choose(room);
  resize(0);
  open(!small.matches);
  return (name) => { open(true); word.value = `/w ${name} `; word.focus(); };
}
