/** Rows of tabs and tables inside the original windows. */
import { make } from "./dom.ts";

const UPRIGHT = "(max-width: 560px)";
/** An upright phone gets a narrow shape, because the wide original would be too small to read. */
export const isUpright = (): boolean => matchMedia(UPRIGHT).matches;

/** Tabs whose content is drawn by the window. A shut one only tells why, and one that opens another window leaves the page as it is. */
export function tabRow(name: string, all: readonly { readonly name: string; readonly shut?: () => void; readonly opens?: () => void }[], show: (index: number) => void): HTMLElement {
  const buttons = all.map(({ name: words, shut, opens }, index) => {
    const button = make("button", shut ? "shut" : "", words);
    Object.assign(button, { type: "button", role: "tab", ariaSelected: "false" });
    button.addEventListener("click", () => {
      const other = shut ?? opens;
      if (other) return other();
      choose(index);
      show(index);
    });
    return button;
  });
  const choose = (chosen: number): void => buttons.forEach((button, index) => { button.ariaSelected = String(index === chosen); });
  choose(all.findIndex(({ shut }) => !shut));
  const row = make("div", "tabs", ...buttons);
  row.role = "tablist";
  row.ariaLabel = name;
  row.addEventListener("keydown", ({ key }) => {
    const step = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0;
    const now = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (step && now >= 0) buttons[(now + step + buttons.length) % buttons.length]!.focus();
  });
  return row;
}
export function table(names: readonly string[], lines: readonly HTMLTableRowElement[]): HTMLTableElement {
  return make("table", "", make("thead", "", make("tr", "", ...names.map((name) => Object.assign(make("th", "", name), { scope: "col" })))), make("tbody", "", ...lines));
}
