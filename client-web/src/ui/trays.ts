/** On a narrow screen the button rows span the whole width. The map gets this much room behind them at its edges. */
export interface Trays { readonly top: number; readonly bottom: number }
/** Below this width both rows span the screen, see bars.css. */
const NARROW = 740;

export function watchTrays(ui: HTMLElement, tell: (trays: Trays) => void): void {
  const [above, below] = [ui.querySelector<HTMLElement>(".event-bar"), ui.querySelector<HTMLElement>(".main-bar")];
  const measure = (): void => tell(ui.clientWidth > NARROW ? { top: 0, bottom: 0 } : {
    top: above?.offsetHeight ? above.offsetTop + above.offsetHeight : 0,
    bottom: below?.offsetHeight ? ui.clientHeight - below.offsetTop : 0,
  });
  const watch = new ResizeObserver(measure);
  for (const part of [ui, above, below]) if (part) watch.observe(part);
}
