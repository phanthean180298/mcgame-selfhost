/** On a narrow screen the button rows span the whole width. The map gets this much room behind them at its edges. */
export interface Trays { readonly top: number; readonly bottom: number }
/** Below this width both rows span the screen, see bars.css. */
const NARROW = 740;

export function watchTrays(ui: HTMLElement, tell: (trays: Trays) => void): void {
  const [above, below] = [ui.querySelector<HTMLElement>(".event-bar"), ui.querySelector<HTMLElement>(".main-bar")];
  const measure = (): void => {
    if (ui.clientWidth > NARROW) return tell({ top: 0, bottom: 0 });
    const [all, top, bottom] = [ui.getBoundingClientRect(), above?.getBoundingClientRect(), below?.getBoundingClientRect()];
    tell({ top: top?.height ? top.bottom - all.top : 0, bottom: bottom?.height ? all.bottom - bottom.top : 0 });
  };
  const watch = new ResizeObserver(measure);
  for (const part of [ui, above, below]) if (part) watch.observe(part);
}
