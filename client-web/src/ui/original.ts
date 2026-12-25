/** Windows in the places of the original. Inside, every size is a dot of the original; whole windows are drawn larger or smaller to fit the screen. */
import { at, make } from "./dom.ts";
import { bringUp } from "./layers.ts";

/** On an upright phone a window may grow this much to fill the width. */
const ON_A_PHONE = 1.35;
const PHONE = 560;
/** The original draws one dot as one dot, and grows only on a screen with more room than this. */
const ROOMY = { width: 1440, height: 900 };
/** Below this the words are too small, so even a pair lies over each other. */
const READABLE = 1;
const EDGE = 8;
const GAP = 6;
const TIP = 214;

export interface Size { readonly width: number; readonly height: number }
export interface Place { readonly zoom: number; readonly left: number; readonly top: number }

/** Where windows that belong together stand: side by side if they stay readable, otherwise each in the middle. */
export function placesFor(windows: readonly Size[], screen: Size): readonly Place[] {
  const largest = screen.width <= PHONE ? ON_A_PHONE : Math.max(1, screen.width / ROOMY.width, screen.height / ROOMY.height);
  const fit = (width: number, height: number): number => Math.min(largest, (screen.width - 2 * EDGE) / width, (screen.height - 2 * EDGE) / height);
  const middle = (zoom: number, height: number): number => (screen.height / zoom - height) / 2;
  const across = windows.reduce((sum, { width }) => sum + width, 0) + GAP * (windows.length - 1);
  const together = fit(across, Math.max(...windows.map(({ height }) => height)));
  if (windows.length > 1 && together < READABLE) return windows.map(({ width, height }) => { const zoom = fit(width, height); return { zoom, left: (screen.width / zoom - width) / 2, top: middle(zoom, height) }; });
  const zoom = together;
  let left = (screen.width / zoom - across) / 2;
  return windows.map(({ width, height }) => {
    const place = { zoom, left, top: middle(zoom, height) };
    left += width + GAP;
    return place;
  });
}

const sizes = new WeakMap<HTMLElement, Size>();
const open = new Map<HTMLElement, Size>();
/** Windows that stand beside another one: a shop or the chest with the bag. All others lie over each other in the middle, as in the original. */
const pairs = new Map<HTMLElement, HTMLElement>();
function arrange(): void {
  for (const element of [...open.keys()]) if (!element.isConnected) open.delete(element);
  for (const [one, other] of [...pairs]) if (!open.has(one) || !open.has(other)) pairs.delete(one);
  const screen = { width: innerWidth, height: innerHeight };
  const seconds = new Set(pairs.values());
  for (const element of open.keys()) {
    if (seconds.has(element)) continue;
    const other = pairs.get(element);
    stand(other ? [element, other] : [element], screen);
  }
}
function stand(group: readonly HTMLElement[], screen: Size): void {
  const places = placesFor(group.map((element) => open.get(element)!), screen);
  const beside = group.length > 1 && places[1]!.left >= places[0]!.left + open.get(group[0]!)!.width;
  places.forEach(({ zoom, left, top }, index) => {
    const element = group[index]!;
    Object.assign(element.style, { zoom: String(zoom), left: `${left}px`, top: `${top}px` });
    const right = screen.width / zoom - left - open.get(element)!.width;
    element.dataset.tip = !beside && right >= TIP ? "after" : !beside && left >= TIP ? "before" : "over";
    for (const tip of element.querySelectorAll<HTMLElement>(":scope > .tip")) besides(element, tip);
  });
}
addEventListener("resize", arrange);

export { at };

/** The frame of the original with its title and its close button. Escape closes it too. */
export function originalWindow(title: string, size: Size, close: () => void, ...inside: readonly Node[]): HTMLElement {
  const cross = make("button", "close");
  cross.type = "button";
  cross.ariaLabel = "Đóng";
  cross.addEventListener("click", close);
  const element = make("section", "original", make("header", "", make("h2", "", title), cross), ...inside);
  Object.assign(element.style, { width: `${size.width}px`, height: `${size.height}px` });
  element.role = "dialog";
  element.ariaLabel = title;
  element.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
  });
  sizes.set(element, size);
  return element;
}
/** Shows a window over all others, or beside the one it belongs to. */
export function showWindow(ui: HTMLElement, element: HTMLElement, partner?: HTMLElement): void {
  if (!element.isConnected) ui.append(element);
  open.set(element, sizes.get(element)!);
  if (partner && open.has(partner) && partner !== element) {
    pairs.delete(element);
    pairs.set(partner, element);
    for (const one of [partner, element]) one.style.translate = "";
  }
  arrange();
  bringUp(element);
}
/** A part folds out of a window or back in. */
export function widenWindow(element: HTMLElement, width: number): void {
  const size = { ...sizes.get(element)!, width };
  sizes.set(element, size);
  element.style.width = `${width}px`;
  if (open.has(element)) open.set(element, size);
  arrange();
}
export function dropWindow(element: HTMLElement | undefined): void {
  if (!element) return;
  element.remove();
  open.delete(element);
  arrange();
}

function besides(element: HTMLElement, tip: HTMLElement): void {
  tip.classList.toggle("before", element.dataset.tip === "before");
  tip.classList.toggle("over", element.dataset.tip === "over");
}
/** Explains the chosen thing beside the window. Over the window it keeps away from the chosen thing. Nothing puts it away. */
export function tipOf(element: HTMLElement, words: HTMLElement | undefined, chosen?: Element | null, away?: () => void): HTMLElement | undefined {
  element.querySelector(":scope > .tip")?.remove();
  if (!words) return undefined;
  const tip = make("div", "tip scroll", words);
  besides(element, tip);
  if (away) {
    const cross = make("button", "close");
    cross.type = "button";
    cross.ariaLabel = "Cất lời giải thích";
    cross.addEventListener("click", away);
    tip.prepend(cross);
  }
  if (chosen) {
    const [own, whole] = [chosen.getBoundingClientRect(), element.getBoundingClientRect()];
    tip.classList.toggle("high", own.top + own.height / 2 > whole.top + whole.height / 2);
  }
  element.append(tip);
  return tip;
}

const [LIST_WIDE, LIST_TALL, LIST_LEAST] = [214, 190, 90] as const;
/** A list to choose from stands right under its place, or above it where the screen ends. A press elsewhere puts it away. */
export function listUnder(element: HTMLElement, words: HTMLElement, chosen: Element, away: () => void): void {
  const tip = tipOf(element, words, undefined, away)!;
  const [own, whole] = [chosen.getBoundingClientRect(), element.getBoundingClientRect()];
  const zoom = whole.width / element.offsetWidth || 1;
  const [below, above] = [(innerHeight - own.bottom) / zoom - EDGE, own.top / zoom - EDGE];
  const isAbove = below < LIST_LEAST && above > below;
  tip.classList.add("under");
  Object.assign(tip.style, {
    left: `${Math.max(EDGE, Math.min((own.left - whole.left) / zoom - 6, element.offsetWidth - LIST_WIDE - EDGE))}px`,
    top: isAbove ? "auto" : `${(own.bottom - whole.top) / zoom + 3}px`,
    bottom: isAbove ? `${(whole.bottom - own.top) / zoom + 3}px` : "auto",
    width: `${LIST_WIDE}px`,
    maxHeight: `${Math.min(LIST_TALL, isAbove ? above : below)}px`,
  });
  const elsewhere = ({ target }: Event): void => {
    if (tip.isConnected && target instanceof Node && (tip.contains(target) || chosen.contains(target))) return;
    removeEventListener("pointerdown", elsewhere, true);
    if (tip.isConnected) away();
  };
  addEventListener("pointerdown", elsewhere, true);
}

/** The row "<  2  >" below a list with several pages. */
export function pager(turn: (step: number) => void): { readonly view: HTMLElement; show(page: number, pages: number): void } {
  const [back, on] = ([["<", "Trang trước", -1], [">", "Trang sau", 1]] as const).map(([sign, name, step]) => {
    const button = make("button", "", sign);
    button.type = "button";
    button.ariaLabel = name;
    button.addEventListener("click", () => turn(step));
    return button;
  }) as [HTMLButtonElement, HTMLButtonElement];
  const words = make("output");
  return {
    view: make("div", "pager", back, words, on),
    show(page, pages) {
      words.textContent = pages < 100 ? `${page + 1} / ${pages}` : `${page + 1}/${pages}`;
      back.disabled = page === 0;
      on.disabled = page >= pages - 1;
    },
  };
}
/** A box that is on or off. */
export function tick(words: string, on: boolean, press: () => void): HTMLButtonElement {
  const element = make("button", "tick", words);
  element.type = "button";
  element.ariaPressed = String(on);
  element.addEventListener("click", press);
  return element;
}
