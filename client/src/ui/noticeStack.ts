import { text } from "../content/pack.ts";
import { el } from "./dom.ts";

/** Long enough to be read after a battle round has been watched. */
const NOTICE_MS = 15_000;
const MOST_NOTICES = 3;

export interface NoticeStack {
  readonly root: HTMLElement;
  readonly add: (line: string) => void;
  readonly clear: () => void;
}

/** Lines from the server, such as the health warning. They stay above every screen until read or closed. */
export function noticeStack(): NoticeStack {
  const root = el("div", { className: "notices" });

  const add = (line: string): void => {
    const close = el("button", { type: "button", className: "button", attrs: { "aria-label": text("panel.close") } }, "×");
    const notice = el("div", { className: "notice", attrs: { role: "alert" } }, el("p", {}, line), close);
    const expire = (): void => {
      if (document.hidden) setTimeout(expire, NOTICE_MS);
      else notice.remove();
    };
    close.addEventListener("click", () => notice.remove());
    for (const old of [...root.children]) if (old.querySelector("p")?.textContent === line) old.remove();
    root.append(notice);
    while (root.children.length > MOST_NOTICES) root.firstElementChild?.remove();
    setTimeout(expire, NOTICE_MS);
  };

  return { root, add, clear: () => root.replaceChildren() };
}
