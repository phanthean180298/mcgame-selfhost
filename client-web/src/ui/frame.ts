/** The shared pieces of every panel. Their look is in frame.css. */
import type { ChatLink } from "../game/chatLinks.ts";
import { make } from "./dom.ts";
import { hint, type Tell } from "./hover.ts";
import { namesInChat } from "./nameInChat.ts";
import sheet from "./icons.json";
import sheetPicture from "./icons.webp";

export type IconName = keyof typeof sheet.icons;
const worded: ReadonlySet<string> = new Set(sheet.worded);

/** plain: large and teal; main: large and gold; pay, blue and green: the small ones of the original. */
export type ButtonKind = "plain" | "main" | "pay" | "blue" | "green";
export type Quality = "common" | "green" | "blue" | "purple" | "orange" | "red";
export interface Item { readonly name: string; readonly picture: string; readonly quality: Quality; /** The rim of its place, when that is not the colour of the name. */ readonly rim?: Quality; readonly count: number; readonly tip?: Tell; /** How Shift and a press name it in the chat. */ readonly link?: ChatLink }
export interface Tab { readonly name: string; readonly body: HTMLElement; readonly shown?: () => void; /** Tells why the page may not open now, and true keeps it shut. */ readonly refuses?: () => boolean }

export function button(words: string, kind: ButtonKind, press: () => void): HTMLButtonElement {
  const element = make("button", kind === "plain" ? "btn" : `btn ${kind}`, words);
  element.type = "button";
  element.addEventListener("click", press);
  return element;
}

/** A panel with a title and a close button. Escape closes it too. */
export function panel(title: string, close: () => void, ...inside: readonly Node[]): HTMLElement {
  const cross = make("button", "close");
  cross.type = "button";
  cross.ariaLabel = "Đóng";
  cross.addEventListener("click", close);
  const element = make("section", "panel", make("header", "", make("h2", "", title), cross), ...inside);
  element.role = "dialog";
  element.ariaLabel = title;
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
  });
  return element;
}

/** A row of tabs with their bodies below. The arrow keys move between tabs. */
export function tabs(list: readonly Tab[]): DocumentFragment {
  const heads = list.map(({ name }) => {
    const head = make("button", name.length > 1 ? "word" : "", name);
    head.type = "button";
    head.role = "tab";
    return head;
  });
  const show = (chosen: number): void => {
    if (list[chosen]!.refuses?.()) return;
    list.forEach(({ body }, index) => {
      body.hidden = index !== chosen;
      heads[index]!.ariaSelected = String(index === chosen);
      heads[index]!.tabIndex = index === chosen ? 0 : -1;
    });
    list[chosen]!.shown?.();
  };
  heads.forEach((head, index) => {
    head.addEventListener("click", () => show(index));
    head.addEventListener("keydown", ({ key }) => {
      const step = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const next = (index + step + heads.length) % heads.length;
      show(next);
      heads[next]!.focus();
    });
  });
  const row = make("div", "tabs", ...heads);
  row.role = "tablist";
  for (const { name, body } of list) {
    body.role = "tabpanel";
    body.ariaLabel = name;
  }
  show(0);
  const all = document.createDocumentFragment();
  all.append(row, ...list.map(({ body }) => body));
  return all;
}

/** One place for an item: filled, empty (undefined) or locked. Its tip shows under the mouse. */
export function slot(item: Item | "locked" | undefined, press?: (event: MouseEvent) => void): HTMLButtonElement {
  const element = make("button", item === "locked" ? "slot locked" : "slot");
  element.type = "button";
  if (item === undefined || item === "locked") {
    element.ariaLabel = item ? "Ô đang khóa" : "Ô trống";
    element.disabled = !press;
  } else {
    const picture = make("img");
    Object.assign(picture, { src: item.picture, alt: "" });
    element.dataset.quality = item.rim ?? item.quality;
    element.ariaLabel = item.count > 1 ? `${item.name}, ${item.count} cái` : item.name;
    element.append(picture, ...(item.count > 1 ? [make("b", "", String(item.count))] : []));
  }
  if (typeof item === "object" && item.link) namesInChat(element, item.link);
  if (press) element.addEventListener("click", press);
  if (typeof item === "object" && item.tip) hint(element, item.tip);
  return element;
}

/** A picture button for the main screen. Its name stands below, unless the picture carries its own words ("worded" in icons.json). All icons come from one sheet, so a new set only replaces icons.webp and icons.json. */
export function sign(icon: IconName, name: string, press: () => void): HTMLButtonElement {
  const [x, y, width, height] = sheet.icons[icon].map((size) => size / sheet.scale) as [number, number, number, number];
  const picture = make("span", "icon");
  Object.assign(picture.style, {
    width: `${width}px`,
    height: `${height}px`,
    backgroundImage: `url("${sheetPicture}")`,
    backgroundPosition: `${-x}px ${-y}px`,
    backgroundSize: `${sheet.width / sheet.scale}px ${sheet.height / sheet.scale}px`,
  });
  const element = make("button", "sign", picture, ...(worded.has(icon) ? [] : [name]));
  element.type = "button";
  element.ariaLabel = name;
  element.addEventListener("click", press);
  return element;
}
