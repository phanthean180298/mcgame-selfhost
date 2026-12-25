/** The form for a new character: class, sex and name. The large picture and the buttons below belong to heroes.ts. */
import { CLASSES, classOf, faceOf, type HeroClass } from "../game/classes.ts";
import { make } from "./dom.ts";

export interface Wish { readonly name: string; readonly kind: HeroClass; readonly isWoman: boolean }

function choice(group: string, value: string, isChecked: boolean, ...inside: readonly (Node | string)[]): HTMLElement {
  const input = Object.assign(make("input"), { type: "radio", name: group, value, defaultChecked: isChecked });
  return make("label", "choice-pick", input, make("span", "", ...inside));
}
export class NewHero {
  readonly name = Object.assign(make("input"), { name: "name", maxLength: 12, autocomplete: "off", spellcheck: false, placeholder: "Tên, tối đa 12 ký tự", ariaLabel: "Tên nhân vật" });
  private readonly faces = CLASSES.map((one) => Object.assign(make("img"), { alt: "", width: 44, height: 44, src: faceOf(one, true) }));
  readonly view = make("form", "choice-new",
    this.group("Giới tính", "choice-sexes", choice("sex", "woman", true, "Nữ"), choice("sex", "man", false, "Nam")),
    this.group("Nghề", "choice-classes", ...CLASSES.map((one, index) => choice("kind", String(one.id), index === 0, this.faces[index]!, one.name))),
    this.name);

  constructor(changed: () => void, submit: () => void) {
    this.view.id = "new-hero";
    this.view.noValidate = true;
    this.view.addEventListener("change", () => {
      const { isWoman } = this.wish;
      CLASSES.forEach((one, index) => { this.faces[index]!.src = faceOf(one, isWoman); });
      changed();
    });
    this.view.addEventListener("submit", (event) => { event.preventDefault(); submit(); });
  }
  private group(words: string, className: string, ...inside: readonly HTMLElement[]): HTMLElement {
    return make("fieldset", className, make("legend", "", words), ...inside);
  }
  get wish(): Wish {
    const data = new FormData(this.view);
    return { name: this.name.value.trim().normalize("NFC"), kind: classOf(Number(data.get("kind"))) ?? CLASSES[0]!, isWoman: data.get("sex") === "woman" };
  }
}
