/** The bronze drum on the river where the chosen character stands. All movement is done by CSS with transform and opacity, and stops for players who ask for less motion. */
import { make } from "../dom.ts";
import "./choice.css";
import tallAvif from "./stage-tall.avif";
import tallWebp from "./stage-tall.webp";
import wideAvif from "./stage.avif";
import wideWebp from "./stage.webp";

const TALL = "(max-aspect-ratio: 4/5)";
const [EMBERS, GLINTS] = [14, 6];

function painting(): HTMLPictureElement {
  const source = (srcset: string, type: string, media = ""): HTMLSourceElement => Object.assign(make("source"), { srcset, type, media });
  return make("picture", "",
    source(tallAvif, "image/avif", TALL), source(tallWebp, "image/webp", TALL), source(wideAvif, "image/avif"),
    Object.assign(make("img", "stage-painting"), { src: wideWebp, alt: "", draggable: false }));
}
/** Fetches the painting while the player types. */
export function warmStage(): void {
  const fetchIt = (): void => { painting(); };
  if ("requestIdleCallback" in window) requestIdleCallback(fetchIt, { timeout: 3000 });
  else setTimeout(fetchIt, 500);
}

const many = (count: number, className: string): HTMLElement[] => Array.from({ length: count }, (_, index) => {
  const one = make("i", className);
  one.style.setProperty("--n", String(index));
  return one;
});

export class Stage {
  private readonly body = make("div", "stage-body");
  readonly view = make("div", "stage",
    make("div", "stage-scene", painting(), make("div", "stage-mist"), ...many(GLINTS, "stage-glint"), make("div", "stage-ring"), this.body),
    ...many(EMBERS, "stage-ember"));
  private shown = "";

  constructor() { this.view.ariaHidden = "true"; }
  /** Changes the figure once its picture is there, so nobody sees a half loaded one. */
  show(src: string): void {
    if (src === this.shown) return;
    this.shown = src;
    if (!src) { this.body.replaceChildren(); return; }
    const picture = Object.assign(make("img"), { src, alt: "", width: 800, height: 800, draggable: false });
    picture.decode().then(() => { if (this.shown === src) this.body.replaceChildren(make("div", "stage-shadow"), picture); }, (error: unknown) => console.warn(String(error)));
  }
}
