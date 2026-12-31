/** The faces of all fighters at the lower edge while an order is awaited, as in the original (BattleTargetCanvas.as): a press on a face is a press on that fighter. */
import "./targetList.css";
import { facePlaces } from "../game/targetPlaces.ts";
import { make } from "./dom.ts";
import { hint } from "./hover.ts";

export interface Face { readonly place: number; readonly name: string; readonly picture: string | undefined; /** The colour of the fighter, as a filter of CSS. */ readonly tint: string; readonly may: boolean; readonly fallen: boolean }
export interface TargetEvents { pick(place: number): void; look(place: number | undefined): void }

export class TargetList {
  private readonly element = make("section", "target-list");

  constructor(ui: HTMLElement, private readonly events: TargetEvents) {
    this.element.ariaLabel = "Danh sách mục tiêu";
    this.element.addEventListener("pointerleave", () => this.events.look(undefined));
    this.hide();
    ui.append(this.element);
  }
  show(faces: readonly Face[], guest: boolean): void {
    this.element.replaceChildren(...facePlaces(guest).flatMap(({ place, left, top }) => {
      const face = faces.find((one) => one.place === place);
      return face ? [this.faceOf(face, left, top)] : [];
    }));
    this.element.hidden = false;
  }
  hide(): void {
    this.element.hidden = true;
    this.element.replaceChildren();
  }
  remove(): void { this.element.remove(); }

  private faceOf({ place, name, picture, tint, may, fallen }: Face, left: number, top: number): HTMLElement {
    const face = make("button", `target-face${may ? "" : " barred"}${fallen ? " fallen" : ""}`, picture ? Object.assign(make("img"), { src: picture, alt: "" }) : name.slice(0, 1));
    face.type = "button";
    face.ariaLabel = name;
    face.style.setProperty("--left", String(left));
    face.style.setProperty("--top", String(top));
    if (!fallen) face.style.setProperty("--tint", tint || "none");
    face.addEventListener("click", () => this.events.pick(place));
    for (const kind of ["pointerenter", "focus"]) face.addEventListener(kind, () => this.events.look(place));
    face.addEventListener("blur", () => this.events.look(undefined));
    return hint(face, name);
  }
}
