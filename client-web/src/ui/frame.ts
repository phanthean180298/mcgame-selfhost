/** The shared pieces of every panel. Their look is in frame.css. */
import { make } from "./dom.ts";

const pictures = import.meta.glob<string>("./icons/*.svg", { eager: true, query: "?url", import: "default" });

export type ButtonKind = "plain" | "main" | "pay";
export type Quality = "common" | "green" | "blue" | "purple" | "orange";
export interface Item { readonly name: string; readonly picture: string; readonly quality: Quality; readonly count: number }
export interface Tab { readonly name: string; readonly body: HTMLElement }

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
  const show = (chosen: number): void => list.forEach(({ body }, index) => {
    body.hidden = index !== chosen;
    heads[index]!.ariaSelected = String(index === chosen);
    heads[index]!.tabIndex = index === chosen ? 0 : -1;
  });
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

/** One place for an item: filled, empty (undefined) or locked. */
export function slot(item: Item | "locked" | undefined, press?: () => void): HTMLButtonElement {
  const element = make("button", item === "locked" ? "slot locked" : "slot");
  element.type = "button";
  if (item === undefined || item === "locked") {
    element.ariaLabel = item ? "Ô đang khóa" : "Ô trống";
    element.disabled = !press;
  } else {
    const picture = make("img");
    Object.assign(picture, { src: item.picture, alt: "" });
    element.dataset.quality = item.quality;
    element.ariaLabel = item.count > 1 ? `${item.name}, ${item.count} cái` : item.name;
    element.append(picture, ...(item.count > 1 ? [make("b", "", String(item.count))] : []));
  }
  if (press) element.addEventListener("click", press);
  return element;
}

/** A round button with its name below, for the main screen. */
export function sign(icon: string, name: string, press: () => void): HTMLButtonElement {
  const source = pictures[`./icons/${icon}.svg`];
  if (!source) throw new Error(`No icon named ${icon}`);
  const picture = make("img", "round");
  Object.assign(picture, { src: source, alt: "" });
  const element = make("button", "sign", picture, name);
  element.type = "button";
  element.addEventListener("click", press);
  return element;
}
