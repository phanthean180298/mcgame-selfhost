import { text } from "../content/pack.ts";
import type { Session } from "../session/session.ts";
import { el, setText } from "./dom.ts";
import type { Screen, StateOf } from "./screen.ts";

export function endedScreen(session: Session): Screen<StateOf<"ended">> {
  const reason = el("p");
  const again = el("button", { type: "button", className: "button primary" });
  let mustReload = false;
  again.addEventListener("click", () => (mustReload ? location.reload() : session.signOut()));
  return {
    root: el(
      "main",
      { className: "centred" },
      el("section", { className: "sheet", attrs: { role: "alert" } }, el("h1", {}, text("ended.heading")), reason, again),
    ),
    update(state) {
      mustReload = state.reason === "old_client";
      setText(reason, text(`ended.${state.reason}`));
      setText(again, text(mustReload ? "ended.reload" : "ended.again"));
    },
  };
}
