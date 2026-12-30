/** The scroll of "Sách Tiến Hóa" (juanzhou_mc): a sheet between two rollers that move apart from the middle, while what is written on it comes to light with them. */
import { make } from "./dom.ts";
import { at } from "./original.ts";

const SHEET = [193, 68, 535, 407] as const;
/** Left of each roller at the end, and how far it stands from there while the scroll is shut. The right one is the same picture turned round. */
const [ROLLER_TOP, ROLLER_WIDE, ROLLER_HIGH] = [44, 75, 453] as const;
const ROLLERS = [[182, 211, ""], [659, -224, " scaleX(-1)"]] as const;
/** How much of the sheet is still hidden at the left and at the right when it begins. */
const HIDDEN = [206, 224] as const;
/** What is written shows between these two lines at the end, and between nothing at the start. */
const WRITTEN = [190, 714] as const;
const HEIGHT = 510;
/** The film has 72 frames at 60 in a second, and the rollers stand still from the 60th. */
const ROLLERS_SHARE = 60 / 72;
export const [SLOW, FAST] = [1200, 300] as const;

const picture = (name: string): HTMLImageElement => Object.assign(make("img"), { src: `/art/petBook/${name}.svg`, alt: "" });
const between = (left: number, right: number): string => `polygon(${left}px 0, ${right}px 0, ${right}px ${HEIGHT}px, ${left}px ${HEIGHT}px)`;
export class Scroll {
  readonly parts: readonly HTMLElement[];
  private readonly sheet = at(picture("sheet"), ...SHEET);
  private readonly rollers = ROLLERS.map(([left, , turned]) => { const roller = at(picture("roller"), left, ROLLER_TOP, ROLLER_WIDE, ROLLER_HIGH); roller.style.transform = turned.trim(); return roller; });
  constructor(private readonly written: HTMLElement) { this.parts = [this.sheet, ...this.rollers]; }

  /** Rolls it out from the middle once more. */
  unroll(length: number): void {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const play = (element: HTMLElement, from: Keyframe, to: Keyframe, duration: number): void => {
      for (const old of element.getAnimations()) old.cancel();
      element.animate([from, to], { duration });
    };
    const middle = (WRITTEN[0] + WRITTEN[1]) / 2;
    play(this.sheet, { clipPath: `inset(0 ${HIDDEN[1]}px 0 ${HIDDEN[0]}px)` }, { clipPath: "inset(0)" }, length * ROLLERS_SHARE);
    this.rollers.forEach((roller, index) => { const [, away, turned] = ROLLERS[index]!; play(roller, { transform: `translateX(${away}px)${turned}` }, { transform: `translateX(0)${turned}` }, length * ROLLERS_SHARE); });
    play(this.written, { clipPath: between(middle, middle) }, { clipPath: between(...WRITTEN) }, length);
  }
}
