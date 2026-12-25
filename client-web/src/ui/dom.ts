/** Makes an element. Text is always set as text, never as HTML, because names come from other players. */
export function make<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className = "", ...inside: readonly (Node | string)[]): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...inside);
  return element;
}
export const wordsOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
/** Puts something at a place of the original. */
export function at<Kind extends HTMLElement>(element: Kind, left: number, top: number, width?: number, height?: number): Kind {
  Object.assign(element.style, { position: "absolute", left: `${left}px`, top: `${top}px`, ...(width === undefined ? {} : { width: `${width}px` }), ...(height === undefined ? {} : { height: `${height}px` }) });
  return element;
}
