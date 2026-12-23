import type { ChatMessage, ChatScope } from "@protocol";
import { text } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import { el } from "./dom.ts";
import { panelFrame, type Panel } from "./panel.ts";

const LONGEST_LINE = 200;

export const chatLine = (message: ChatMessage): HTMLElement =>
  el(
    "p",
    { className: `chat-line ${message.scope}` },
    message.scope === "world" ? el("span", { className: "scope" }, text("chat.world")) : undefined,
    el("strong", {}, `${message.name}: `),
    message.text,
  );

export function chatPanel(play: Play, onClose: () => void): Panel {
  let scope: ChatScope = "map";
  let shown: readonly ChatMessage[] | undefined;
  const log = el("div", { className: "chat-log", tabIndex: 0, attrs: { role: "log" } });
  const hint = el("p", { className: "hint", hidden: true }, text("chat.worldHint"));
  const scopes = (["map", "world"] as const).map((value) => {
    const input = el("input", { type: "radio", name: "scope", value, defaultChecked: value === scope });
    input.addEventListener("change", () => {
      scope = value;
      hint.hidden = scope !== "world";
    });
    return el("label", { className: "choice" }, input, el("span", {}, text(`chat.${value}`)));
  });
  const line = el("input", { maxLength: LONGEST_LINE, autocomplete: "off", ariaLabel: text("chat.input"), placeholder: text("chat.input"), enterKeyHint: "send" });
  const send = el("button", { type: "submit", className: "button primary" }, text("chat.send"));
  const form = el(
    "form",
    { className: "chat-form" },
    el("fieldset", { ariaLabel: text("chat.scope") }, ...scopes),
    line,
    send,
  );
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const words = line.value.trim();
    if (!words || !play.canSay) return;
    void play.say(scope, words).then((isTaken) => {
      if (isTaken && line.value.trim() === words) line.value = "";
    });
  });
  return {
    root: panelFrame("world.chat", "chat", onClose, log, hint, form),
    update() {
      send.disabled = !play.canSay;
      if (shown === play.chat) return;
      const isAtEnd = shown === undefined || log.scrollHeight - log.scrollTop - log.clientHeight < 40;
      shown = play.chat;
      log.replaceChildren(...(shown.length > 0 ? shown.map(chatLine) : [el("p", {}, text("chat.empty"))]));
      if (isAtEnd) log.scrollTop = log.scrollHeight;
    },
  };
}
