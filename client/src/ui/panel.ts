import { text, type TextKey } from "../content/pack.ts";
import { el } from "./dom.ts";

export interface Panel {
  readonly root: HTMLElement;
  /** Called on every frame while the panel is open. */
  update(): void;
}

/** A sheet over the map with a title and a way to close it. */
export function panelFrame(titleKey: TextKey, className: string, onClose: () => void, ...content: HTMLElement[]): HTMLElement {
  const close = el("button", { type: "button", className: "button quiet" }, text("panel.close"));
  close.addEventListener("click", onClose);
  const heading = el("h2", {}, text(titleKey));
  const root = el("section", { className: `panel ${className}`, attrs: { "aria-label": text(titleKey) } }, el("header", {}, heading, close), ...content);
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") onClose();
  });
  return root;
}
