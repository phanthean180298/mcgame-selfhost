/** More heads of pages than fit in a row: some of them show, and an arrow at each side brings the others. */
import "./tabStrip.css";
import { make } from "./dom.ts";

/** Puts the first heads of a row, each as wide as the others, behind a window that shows a few of them. Heads after those stay in sight. */
export function tabStrip(row: HTMLElement, count: number, width: number, shown: number): HTMLElement {
  const heads = [...row.children].slice(0, count) as HTMLElement[];
  const inner = make("div", "strip-heads", ...heads);
  inner.style.width = `${width * shown}px`;
  const arrow = (words: string, step: number): HTMLElement => {
    const button = Object.assign(make("button", step < 0 ? "strip-back" : "strip-on"), { type: "button", ariaLabel: words });
    button.addEventListener("click", () => inner.scrollBy({ left: step * width * shown }));
    /** A thing that is dragged can reach the other pages too. */
    button.addEventListener("dragenter", () => inner.scrollBy({ left: step * width * shown }));
    return button;
  };
  const [back, on] = [arrow("Các trang trước", -1), arrow("Các trang sau", 1)] as const;
  const mark = (): void => {
    back.toggleAttribute("disabled", inner.scrollLeft < 1);
    on.toggleAttribute("disabled", inner.scrollLeft > width * (count - shown) - 1);
  };
  inner.addEventListener("scroll", mark, { passive: true });
  inner.addEventListener("wheel", (event) => { event.preventDefault(); inner.scrollBy({ left: Math.sign(event.deltaY || event.deltaX) * width }); });
  mark();
  row.prepend(back, inner, on);
  row.classList.add("strip");
  return row;
}
