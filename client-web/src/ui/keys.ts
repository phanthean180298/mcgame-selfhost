/** The keys of the original (MINIMAPCANVAS_S, SYSTEMBARCANVAS_S and BATTLESETTINGPANEL of its words). They go by the place of the key, so a Vietnamese keyboard does not change them. */
import { isCovered } from "./entry/splash.ts";
export type Keys = Readonly<Record<string, () => void>>;
export interface Pressed { readonly code: string; readonly ctrlKey: boolean; readonly metaKey: boolean; readonly altKey: boolean; readonly repeat: boolean; readonly writes: boolean }

/** What a pressed key does: nothing while somebody writes, holds the key or uses it together with another. */
export function deedOf({ code, ctrlKey, metaKey, altKey, repeat, writes }: Pressed, keys: Keys): (() => void) | undefined {
  return ctrlKey || metaKey || altKey || repeat || writes ? undefined : keys[code];
}
const WRITING = "input, textarea, select, [contenteditable]";

/** Ctrl with an arrow rolls the lines of the chat, also while somebody writes there. */
const CHAT_STEP = 60;
function rollChat(ui: HTMLElement, down: number): void {
  ui.querySelector(".chat-lines")?.scrollBy(0, down * CHAT_STEP);
}

export function watchKeys(ui: HTMLElement, inFight: () => boolean, world: Keys, fight: Keys): void {
  addEventListener("keydown", (event) => {
    if (isCovered()) return;
    const { code, key, ctrlKey, metaKey, altKey, repeat, target } = event;
    if (ctrlKey && (key === "ArrowUp" || key === "ArrowDown")) {
      event.preventDefault();
      return rollChat(ui, key === "ArrowUp" ? -1 : 1);
    }
    if (key === "Escape") {
      if (!closeAll(ui)) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const writes = event.isComposing || (target instanceof Element && target.matches(WRITING));
    const deed = deedOf({ code, ctrlKey, metaKey, altKey, repeat, writes }, inFight() ? fight : world);
    if (!deed) return;
    event.preventDefault();
    deed();
  }, true);
}
/** One Escape puts every window away, the last one first. A window without a close button stays. */
function closeAll(ui: HTMLElement): boolean {
  const crosses = [...ui.querySelectorAll<HTMLElement>(':scope > [role="dialog"] > header .close')].reverse();
  for (const cross of crosses) if (cross.isConnected) cross.click();
  return crosses.length > 0;
}
