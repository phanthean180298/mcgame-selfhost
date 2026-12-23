import type { Body } from "@protocol";
import { bodyUrl, iconUrl, professionIds, professionOf, text } from "../content/pack.ts";
import type { Session } from "../session/session.ts";
import { el, image, setText } from "./dom.ts";

export interface CreateForm {
  readonly root: HTMLFormElement;
  update(isBusy: boolean, canCreateAt: number): void;
  destroy(): void;
}

const NAME_LIMIT = 32;

function choice(group: string, value: string, name: string, isChecked: boolean, icon?: HTMLElement): HTMLElement {
  const input = el("input", { type: "radio", name: group, value, defaultChecked: isChecked });
  return el("label", { className: "choice" }, input, el("span", {}, icon, name));
}

export function createForm(session: Session, onBack: () => void): CreateForm {
  let isBusy = false;
  let canCreateAt = 0;
  const name = el("input", { id: "character-name", required: true, maxLength: NAME_LIMIT, autocomplete: "off" });
  const submit = el("button", { type: "submit", className: "button primary" });
  const back = el("button", { type: "button", className: "button" }, text("characters.back"));
  back.addEventListener("click", onBack);
  const preview = image(bodyUrl("female", 1), 96, 136);
  preview.className = "preview";

  const root = el(
    "form",
    { className: "sheet create-form" },
    el("h2", {}, text("create.heading")),
    preview,
    el(
      "div",
      { className: "fields" },
      el("div", { className: "name-field" }, el("label", { htmlFor: "character-name" }, text("create.name")), name),
      el(
        "fieldset",
        { className: "bodies" },
        el("legend", {}, text("create.body")),
        choice("body", "female", text("create.female"), true),
        choice("body", "male", text("create.male"), false),
      ),
      el(
        "fieldset",
        { className: "professions" },
        el("legend", {}, text("create.profession")),
        ...professionIds.map((id, index) =>
          choice("profession", String(id), professionOf(id).name, index === 0, image(iconUrl(id), 28, 28)),
        ),
      ),
    ),
    el("div", { className: "actions" }, back, submit),
  );
  const chosen = (): { body: Body; profession: number } => {
    const data = new FormData(root);
    return { body: data.get("body") === "male" ? "male" : "female", profession: Number(data.get("profession")) };
  };
  root.addEventListener("change", () => {
    const { body, profession } = chosen();
    preview.src = bodyUrl(body, profession);
  });
  root.addEventListener("submit", (event) => {
    event.preventDefault();
    const { body, profession } = chosen();
    if (!submit.disabled) void session.createCharacter(name.value.trim(), profession, body);
  });

  const refresh = (): void => {
    const seconds = Math.ceil((canCreateAt - Date.now()) / 1000);
    submit.disabled = isBusy || seconds > 0;
    setText(submit, isBusy ? text("common.busy") : seconds > 0 ? text("create.wait", { seconds }) : text("create.submit"));
  };
  const timer = setInterval(refresh, 250);
  refresh();
  return {
    root,
    update(nextBusy, nextCreateAt) {
      isBusy = nextBusy;
      canCreateAt = nextCreateAt;
      refresh();
    },
    destroy: () => clearInterval(timer),
  };
}
