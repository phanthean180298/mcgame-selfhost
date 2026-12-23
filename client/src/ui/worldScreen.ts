import { text } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import type { Session } from "../session/session.ts";
import type { CreateView, WorldView } from "../world/view.ts";
import { bagPanel } from "./bagPanel.ts";
import { battleScene, type BattleScene } from "./battleScene.ts";
import { chatPanel } from "./chatPanel.ts";
import { el } from "./dom.ts";
import { hud } from "./hud.ts";
import type { Panel } from "./panel.ts";
import type { Screen } from "./screen.ts";
import { worldInput } from "./worldInput.ts";

/** Keeps the last points going out when the browser stops drawing a hidden page. */
const HIDDEN_TICK_MS = 500;

export interface WorldScreenState {
  readonly play: Play;
  readonly isLive: boolean;
}

export function worldScreen(session: Session, createView: CreateView, first: WorldScreenState): Screen<WorldScreenState> {
  let state = first;
  let view: WorldView | undefined;
  let panel: Panel | undefined;
  let scene: BattleScene | undefined;
  let shownBattle: Play["battle"];
  let isGone = false;
  let frame = 0;
  const stage = el("div", { className: "stage", tabIndex: 0, attrs: { role: "application", "aria-label": text("world.label") } });

  const closePanel = (): void => {
    panel?.root.remove();
    panel = undefined;
    stage.focus({ preventScroll: true });
  };
  const openPanel = (make: (play: Play, onClose: () => void) => Panel): void => {
    panel?.root.remove();
    panel = make(state.play, closePanel);
    root.append(panel.root);
    panel.root.querySelector("button")?.focus({ preventScroll: true });
  };
  const display = hud(first.play, {
    onBag: () => openPanel(bagPanel),
    onChat: () => openPanel(chatPanel),
    onChangeCharacter: () => session.changeCharacter(),
    onSignOut: () => session.signOut(),
  });
  const map = el("div", { className: "map-layer" }, stage, ...display.parts);
  const root = el("main", { className: "world" }, map);
  const input = worldInput(stage, () => state.play.world, () => view);

  const followBattle = (): void => {
    const { battle } = state.play;
    if (battle !== shownBattle) {
      shownBattle = battle;
      scene?.root.remove();
      scene = battle && battleScene(state.play, battle);
      map.inert = battle !== undefined;
      if (scene) {
        if (panel) closePanel();
        root.append(scene.root);
      } else stage.focus({ preventScroll: true });
    }
    scene?.update();
  };
  const tick = (now: number): void => {
    const { play, isLive } = state;
    if (isLive) {
      if (!play.battle && !play.isDefeated) input.steer(now);
      play.tick();
    }
    followBattle();
    display.update(play, isLive);
    panel?.update();
    if (!play.battle) view?.draw(play.world, now);
    frame = requestAnimationFrame(tick);
  };
  const hiddenTimer = setInterval(() => {
    if (document.hidden && state.isLive) state.play.tick();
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
