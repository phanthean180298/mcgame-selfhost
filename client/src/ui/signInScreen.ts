import { coverUrl, problemText, text, title } from "../content/pack.ts";
import type { Session } from "../session/session.ts";
import { el, image, setText } from "./dom.ts";
import type { Screen, StateOf } from "./screen.ts";

export function signInScreen(session: Session): Screen<StateOf<"signedOut">> {
  const username = el("input", { id: "username", required: true, autocomplete: "username", spellcheck: false });
  username.setAttribute("autocapitalize", "none");
  const password = el("input", { id: "password", type: "password", required: true, autocomplete: "current-password" });
  const problem = el("p", { className: "problem", attrs: { role: "alert" } });
  const submit = el("button", { type: "submit", className: "button primary" });
  const takeOver = el("button", { type: "button", className: "button", hidden: true }, text("signIn.takeOver"));
  const queue = el("p", { hidden: true, attrs: { role: "status" } });
  const leaveQueue = el("button", { type: "button", className: "button", hidden: true }, text("signIn.leaveQueue"));
  leaveQueue.addEventListener("click", () => session.signOut());
  const send = (isTakeOver: boolean): void =>
    void session.signIn(username.value.trim(), password.value, isTakeOver);

  const form = el(
    "form",
    { className: "sheet sign-in-form" },
    el("h2", {}, text("signIn.heading")),
    el("label", { htmlFor: "username" }, text("signIn.username")),
    username,
    el("label", { htmlFor: "password" }, text("signIn.password")),
    password,
    problem,
    queue,
    takeOver,
    leaveQueue,
    submit,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!submit.disabled) send(false);
  });
  takeOver.addEventListener("click", () => {
    if (form.reportValidity()) send(true);
  });

  const cover = image(coverUrl(), 640, 640);
  cover.className = "cover";
  const root = el(
    "main",
    { className: "sign-in" },
    el(
      "section",
      { className: "poster" },
      cover,
      el("div", { className: "nameplate" }, el("h1", {}, title), el("p", {}, text("title.temporary"))),
    ),
    form,
  );
  return {
    root,
    update(state) {
      const isQueued = state.queue !== undefined;
      setText(queue, isQueued ? text("signIn.queue", { position: state.queue ?? 1 }) : "");
      queue.hidden = !isQueued;
      leaveQueue.hidden = !isQueued;
      submit.hidden = isQueued;
      submit.disabled = state.isBusy;
      takeOver.disabled = state.isBusy;
      setText(submit, text(state.isBusy ? "signIn.busy" : "signIn.submit"));
      setText(problem, state.problem === "too_fast" ? text("signIn.crowded") : state.problem ? problemText(state.problem) : "");
      takeOver.hidden = state.problem !== "already_online";
    },
  };
}
