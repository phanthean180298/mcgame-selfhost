import type { CharacterSummary } from "@protocol";
import { bodyUrl, problemText, professionOf, text } from "../content/pack.ts";
import type { Session } from "../session/session.ts";
import { createForm } from "./createForm.ts";
import { el, image, setText } from "./dom.ts";
import type { Screen, StateOf } from "./screen.ts";

function card(character: CharacterSummary, isBusy: boolean, onEnter: () => void): HTMLElement {
  const profession = professionOf(character.profession);
  const button = el(
    "button",
    { type: "button", className: "character", disabled: isBusy },
    image(bodyUrl(character.body, character.profession), 96, 136),
    el("strong", {}, character.name),
    el("span", {}, `${text("characters.level", { level: character.level })} · ${profession.name}`),
    el("span", { className: "enter" }, text("characters.enter")),
  );
  button.style.setProperty("--robe", profession.color);
  button.addEventListener("click", onEnter);
  return el("li", {}, button);
}

export function characterScreen(session: Session): Screen<StateOf<"characters">> {
  let isCreating = false;
  let count: number | undefined;
  let latest: StateOf<"characters"> | undefined;
  const problem = el("p", { className: "problem", attrs: { role: "alert" } });
  const list = el("ul", { className: "characters" });
  const empty = el("p", {}, text("characters.empty"));
  const create = el("button", { type: "button", className: "button" }, text("characters.new"));
  const full = el("p", { hidden: true });
  const signOut = el("button", { type: "button", className: "button quiet" }, text("common.signOut"));
  const chooser = el(
    "section",
    { className: "chooser" },
    el("header", {}, el("h1", {}, text("characters.heading")), full, create, signOut),
    empty,
    list,
  );
  const show = (nextCreating: boolean): void => {
    isCreating = nextCreating;
    chooser.hidden = isCreating;
    form.root.hidden = !isCreating;
  };
  const form = createForm(session, () => {
    setText(problem, "");
    show(false);
  });
  create.addEventListener("click", () => {
    setText(problem, "");
    show(true);
  });
  signOut.addEventListener("click", () => session.signOut());
  show(false);

  return {
    root: el("main", { className: "character-screen" }, problem, chooser, form.root),
    update(state) {
      if (state === latest) return;
      latest = state;
      const { characters, limit } = state.list;
      const isFull = characters.length >= limit;
      if (count !== undefined && characters.length > count) {
        form.root.reset();
        form.root.dispatchEvent(new Event("change"));
        show(false);
      }
      count = characters.length;
      empty.hidden = count > 0;
      create.disabled = state.isBusy;
      create.hidden = isFull;
      full.hidden = !isFull;
      setText(full, text("characters.full", { limit }));
      list.replaceChildren(
        ...characters.map((character) => card(character, state.isBusy, () => void session.enter(character.id))),
      );
      setText(problem, state.problem ? problemText(state.problem) : "");
      form.update(state.isBusy, state.canCreateAt);
    },
    destroy: () => form.destroy(),
  };
}
