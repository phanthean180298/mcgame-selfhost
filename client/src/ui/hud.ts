import type { ChatMessage, SelfState } from "@protocol";
import { iconUrl, mapName, professionOf, text, type TextKey } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import { chatLine } from "./chatPanel.ts";
import { el, image, setText } from "./dom.ts";

const RECENT_LINES = 3;

export interface HudActions {
  onBag(): void;
  onChat(): void;
  onChangeCharacter(): void;
  onSignOut(): void;
}

export interface Hud {
  readonly parts: readonly HTMLElement[];
  /** Called on every frame. */
  update(play: Play, isLive: boolean): void;
}

function bar(kind: "hp" | "mp" | "exp"): { root: HTMLElement; set(value: number, max: number): void } {
  const root = el("span", { className: `bar ${kind}`, attrs: { role: "meter", "aria-label": text(`self.${kind}`) } }, el("i"), kind === "exp" ? undefined : el("b"));
  return {
    root,
    set(value, max) {
      root.style.setProperty("--part", String(max > 0 ? Math.min(value / max, 1) : 0));
      for (const [name, number] of [["aria-valuenow", value], ["aria-valuemax", max]] as const) root.setAttribute(name, String(number));
      const figure = root.querySelector("b");
      if (figure) setText(figure, `${value}/${max}`);
    },
  };
}

export function hud(first: Play, actions: HudActions): Hud {
  let play = first;
  let shownSelf: SelfState | undefined;
  let shownChat: readonly ChatMessage[] | undefined;
  const { actor } = first.world.me;
  const button = (key: TextKey, onPress: () => void, className = ""): HTMLButtonElement => {
    const made = el("button", { type: "button", className: `button ${className}` }, text(key));
    made.addEventListener("click", onPress);
    return made;
  };
  const goSafe = (): void => void play.world.goSafe();

  const rank = el("span", {}, `${text("characters.level", { level: actor.level })} · ${professionOf(actor.profession).name}`);
  const [hp, mp, exp] = [bar("hp"), bar("mp"), bar("exp")];
  const me = el(
    "div",
    { className: "badge me" },
    image(iconUrl(actor.profession), 32, 32),
    el("div", {}, el("strong", {}, actor.name), rank, hp.root, mp.root, exp.root),
  );
  const place = el("strong");
  const company = el("span");
  const menuList = el("div");
  const menu = el("details", { className: "menu" }, el("summary", { className: "button" }, text("world.menu")), menuList);
  const fromMenu = (key: TextKey, onPress: () => void, className = ""): HTMLButtonElement =>
    button(key, () => {
      menu.open = false;
      onPress();
    }, className);
  menuList.append(
    fromMenu("world.goSafe", goSafe),
    fromMenu("world.changeCharacter", actions.onChangeCharacter),
    fromMenu("common.signOut", actions.onSignOut, "quiet"),
  );
  const gateButton = button("world.gate", () => {
    const gate = play.world.gateInReach;
    if (gate) play.world.passGate(gate.id);
  }, "primary gate-button");
  const recent = el("div", { className: "recent" });
  const tools = el("div", { className: "tools" }, button("world.bag", actions.onBag), button("world.chat", actions.onChat));
  const fallen = el(
    "div",
    { className: "sheet fallen", hidden: true, attrs: { role: "alert" } },
    el("p", {}, text("world.defeated")),
    button("world.goSafe", goSafe, "primary"),
  );

  return {
    parts: [me, el("div", { className: "badge place" }, place, company), recent, menu, tools, gateButton, fallen],
    update(next, isLive) {
      play = next;
      const { world, self, chat, isDefeated } = play;
      const count = world.otherCount;
      const gate = isLive && !isDefeated ? world.gateInReach : undefined;
      setText(place, mapName(world.map.id));
      setText(company, count > 0 ? text("world.others", { count }) : text("world.alone"));
      gateButton.hidden = !gate;
      if (gate) setText(gateButton, text("world.gate", { map: mapName(gate.toMapId) }));
      fallen.hidden = !isDefeated;
      if (self && self !== shownSelf) {
        shownSelf = self;
        setText(rank, `${text("characters.level", { level: self.level })} · ${professionOf(actor.profession).name}`);
        hp.set(self.hp, self.hpMax);
        mp.set(self.mp, self.mpMax);
        exp.set(self.exp, self.expToNext);
      }
      if (chat !== shownChat) {
        shownChat = chat;
        recent.replaceChildren(...chat.slice(-RECENT_LINES).map(chatLine));
      }
    },
  };
}
