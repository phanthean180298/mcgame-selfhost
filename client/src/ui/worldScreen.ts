import { iconUrl, mapName, professionOf, text } from "../content/pack.ts";
import type { Session } from "../session/session.ts";
import type { CreateView, WorldView } from "../world/view.ts";
import type { World } from "../world/world.ts";
import { el, image, setText } from "./dom.ts";
import type { Screen } from "./screen.ts";
import { worldInput } from "./worldInput.ts";

/** Keeps the last points going out when the browser stops drawing a hidden page. */
const HIDDEN_TICK_MS = 500;

export interface WorldScreenState {
  readonly world: World;
  readonly isLive: boolean;
}

export function worldScreen(
  session: Session,
  createView: CreateView,
  first: WorldScreenState,
): Screen<WorldScreenState> {
  let state = first;
  let view: WorldView | undefined;
  let isGone = false;
  let frame = 0;
  const stage = el("div", { className: "stage", tabIndex: 0, attrs: { role: "application", "aria-label": text("world.label") } });
  const place = el("strong");
  const company = el("span");
  const gateButton = el("button", { type: "button", className: "button primary gate-button", hidden: true });
  const menu = el("details", { className: "menu" });
  const change = el("button", { type: "button", className: "button" }, text("world.changeCharacter"));
  const signOut = el("button", { type: "button", className: "button quiet" }, text("common.signOut"));
  menu.append(el("summary", { className: "button" }, text("world.menu")), el("div", {}, change, signOut));
  change.addEventListener("click", () => session.changeCharacter());
  signOut.addEventListener("click", () => session.signOut());
  gateButton.addEventListener("click", () => {
    const gate = state.world.gateInReach;
    if (gate && state.isLive) state.world.passGate(gate.id);
  });

  const { actor } = first.world.me;
  const root = el(
    "main",
    { className: "world" },
    stage,
    el(
      "div",
      { className: "badge me" },
      image(iconUrl(actor.profession), 32, 32),
      el("div", {}, el("strong", {}, actor.name), el("span", {}, `${text("characters.level", { level: actor.level })} · ${professionOf(actor.profession).name}`)),
    ),
    el("div", { className: "badge place" }, place, company),
    menu,
    gateButton,
  );
  const input = worldInput(stage, () => state.world, () => view);

  const refreshHud = (): void => {
    const { world, isLive } = state;
    const count = world.otherCount;
    const gate = isLive ? world.gateInReach : undefined;
    setText(place, mapName(world.map.id));
    setText(company, count > 0 ? text("world.others", { count }) : text("world.alone"));
    gateButton.hidden = !gate;
    if (gate) setText(gateButton, text("world.gate", { map: mapName(gate.toMapId) }));
  };
  const tick = (now: number): void => {
    if (state.isLive) {
      input.steer(now);
      state.world.tick();
    }
    refreshHud();
    view?.draw(state.world, now);
    frame = requestAnimationFrame(tick);
  };
  const hiddenTimer = setInterval(() => {
    if (document.hidden && state.isLive) state.world.tick();
  }, HIDDEN_TICK_MS);

  createView(stage)
    .then((made) => {
      if (isGone) made.destroy();
      else view = made;
    })
    .catch((error: unknown) => console.error("could not start the drawing engine", error));
  frame = requestAnimationFrame(tick);

  return {
    root,
    update(next) {
      state = next;
    },
    destroy() {
      isGone = true;
      cancelAnimationFrame(frame);
      clearInterval(hiddenTimer);
      input.destroy();
      view?.destroy();
    },
  };
}
