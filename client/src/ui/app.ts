import { problemText, text, title } from "../content/pack.ts";
import type { SocketFactory } from "../net/connection.ts";
import { Session, type SessionState } from "../session/session.ts";
import type { CreateView } from "../world/view.ts";
import { characterScreen } from "./characterScreen.ts";
import { el, setText } from "./dom.ts";
import { endedScreen } from "./endedScreen.ts";
import { noticeStack } from "./noticeStack.ts";
import type { Screen } from "./screen.ts";
import { signInScreen } from "./signInScreen.ts";
import { worldScreen } from "./worldScreen.ts";

const TOAST_MS = 4000;

export interface AppOptions {
  readonly url: string;
  readonly createView: CreateView;
  readonly createSocket?: SocketFactory;
}

interface Mounted {
  readonly kind: string;
  readonly update: (state: SessionState) => void;
  readonly destroy: () => void;
}

export function startApp(host: HTMLElement, { url, createView, createSocket }: AppOptions): Session {
  let mounted: Mounted | undefined;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const place = el("div", { className: "screen" });
  const toast = el("p", { className: "toast", attrs: { role: "status" } });
  const linkText = el("p");
  const leave = el("button", { type: "button", className: "button" }, text("common.signOut"));
  const linkNote = el("div", { className: "link-note", hidden: true, attrs: { role: "status" } }, linkText, leave);
  const notices = noticeStack();
  const age = el("p", { className: "age-rating", hidden: true });
  host.replaceChildren(place, toast, notices.root, linkNote, age);
  document.title = title;

  const say = (line: string): void => {
    clearTimeout(toastTimer);
    setText(toast, line);
    toastTimer = setTimeout(() => setText(toast, ""), TOAST_MS);
  };

  const showAge = (rating: string): void => {
    setText(age, rating);
    age.setAttribute("aria-label", text("age.label", { rating }));
    age.hidden = rating === "";
    host.classList.toggle("is-rated", rating !== "");
  };

  const mount = <S>(kind: string, screen: Screen<S>, pick: (state: SessionState) => S | undefined): Mounted => {
    mounted?.destroy();
    place.replaceChildren(screen.root);
    return {
      kind,
      update: (state) => {
        const picked = pick(state);
        if (picked !== undefined) screen.update(picked);
      },
      destroy: () => screen.destroy?.(),
    };
  };

  const screenFor = (state: SessionState): Mounted | undefined => {
    switch (state.phase) {
      case "signedOut":
        if (mounted?.kind === "signedOut") return mounted;
        return mount("signedOut", signInScreen(session), (next) => (next.phase === "signedOut" ? next : undefined));
      case "characters":
        if (mounted?.kind === "characters") return mounted;
        return mount("characters", characterScreen(session), (next) => (next.phase === "characters" ? next : undefined));
      case "ended":
        return mount("ended", endedScreen(session), (next) => (next.phase === "ended" ? next : undefined));
      case "world": {
        const kind = `world:${state.play.world.me.actor.id}`;
        if (mounted?.kind === kind) return mounted;
        return mount(kind, worldScreen(session, createView, { play: state.play, isLive: true }), (next) => {
          if (next.phase === "world") return { play: next.play, isLive: true };
          return next.phase === "reconnecting" && next.play ? { play: next.play, isLive: false } : undefined;
        });
      }
      case "reconnecting":
        return mounted;
    }
  };

  const render = (state: SessionState): void => {
    mounted = screenFor(state);
    mounted?.update(state);
    // The end screen says itself why it is over; a farewell notice would only cover it.
    if (state.phase === "ended") notices.clear();
    const isReconnecting = state.phase === "reconnecting";
    linkNote.hidden = !isReconnecting;
    place.inert = isReconnecting;
    if (!isReconnecting) return;
    if (state.queue !== undefined) return setText(linkText, text("signIn.queue", { position: state.queue }));
    setText(linkText, state.play ? text("link.lost", { attempt: state.attempt + 1 }) : text("link.connecting"));
  };

  const session = new Session(
    url,
    { onState: render, onNotice: notices.add, onAgeRating: showAge, onRefused: (code) => say(problemText(code)) },
    createSocket,
  );
  leave.addEventListener("click", () => session.signOut());
  window.addEventListener("online", () => session.retryNow());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) session.retryNow();
  });
  render(session.state);
  void session.greet();
  return session;
}
