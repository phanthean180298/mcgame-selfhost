import type { BattleRewards, Fighter, Outcome, Side, Step } from "@protocol";
import type { Battle } from "../battle/battle.ts";
import { fighterName, itemName, itemUrl, qualityColor, text, type TextKey } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import { battleCommands } from "./battleCommands.ts";
import { battleFigure, type BattleFigure } from "./battleFigure.ts";
import { el, image, setText } from "./dom.ts";

export interface BattleScene {
  readonly root: HTMLElement;
  /** Called on every frame. */
  update(): void;
}

const ROWS = 5;
const OUTCOMES: Readonly<Record<Outcome, TextKey>> = { won: "battle.won", lost: "battle.lost", escaped: "battle.escaped" };

function summary(outcome: Outcome | undefined, rewards: BattleRewards | undefined, onClose: () => void): HTMLElement {
  const go = el("button", { type: "button", className: "button primary" }, text("battle.continue"));
  go.addEventListener("click", onClose);
  const gains = rewards && [
    ...(rewards.leveledUp ? [el("strong", {}, text("battle.levelUp"))] : []),
    ...(rewards.exp > 0 ? [el("span", {}, text("battle.exp", { exp: rewards.exp }))] : []),
    ...(rewards.money > 0 ? [el("span", {}, text("battle.money", { money: rewards.money }))] : []),
    ...rewards.items.map((loot) => {
      const line = el("span", { className: "loot" }, image(itemUrl(loot.kind), 32, 32), `${itemName(loot.kind, loot.itemId)} ×${loot.count}`);
      line.style.setProperty("--quality", qualityColor(loot.quality));
      return line;
    }),
  ];
  return el(
    "section",
    { className: "sheet summary", attrs: { role: "alert" } },
    el("h2", {}, text(outcome ? OUTCOMES[outcome] : "battle.over")),
    el("div", { className: "gains" }, ...(gains ?? [])),
    go,
  );
}

function describe(step: Step, fighters: readonly Fighter[]): string {
  const nameAt = (place: number): string => {
    const fighter = fighters.find((one) => one.place === place);
    return fighter ? fighterName(fighter) : "?";
  };
  const values = { who: nameAt(step.place), target: nameAt(step.target), amount: step.amount };
  const isAttempt = step.kind !== "defend" && step.kind !== "escape" && step.kind !== "defeated";
  return text(step.missed && isAttempt ? "step.missed" : `step.${step.kind}`, values);
}

export function battleScene(play: Play, battle: Battle): BattleScene {
  let figures: ReadonlyMap<number, BattleFigure> = new Map();
  let shownFighters: readonly Fighter[] | undefined;
  let shownAim = "";
  let shownStep: Step | undefined;
  let isSummed = false;
  const sides: Readonly<Record<Side, HTMLElement>> = {
    enemy: el("div", { className: "side enemy" }),
    ally: el("div", { className: "side ally" }),
  };
  const line = el("p", { className: "battle-line", attrs: { role: "status" } });
  const clock = el("p", { className: "battle-clock" });
  const commands = battleCommands(play, battle);
  const root = el(
    "section",
    { className: "battle", attrs: { "aria-label": text("battle.label") } },
    line,
    clock,
    el("div", { className: "field" }, sides.enemy, sides.ally),
    commands.root,
  );
  const looksOf = (actorId: string) =>
    play.world.everyone.find((track) => track.actor.id === actorId)?.actor;

  const place = (fighters: readonly Fighter[]): void => {
    const known = figures;
    figures = new Map(
      fighters.map((fighter) => [
        fighter.place,
        known.get(fighter.place) ??
          battleFigure(fighter, fighter.place === battle.ownPlace, looksOf, () => battle.aim(fighter.place)),
      ]),
    );
    for (const side of ["enemy", "ally"] as const) {
      const own = fighters.filter((fighter) => fighter.side === side);
      const rows = [...new Set(own.map((fighter) => fighter.place % ROWS))].sort((a, b) => a - b);
      const columns = [...new Set(own.map((fighter) => Math.floor(fighter.place / ROWS)))].sort((a, b) => a - b);
      sides[side].style.setProperty("--rows", String(Math.max(rows.length, 1)));
      sides[side].replaceChildren(
        ...own.map((fighter) => {
          const { root: figure } = figures.get(fighter.place)!;
          figure.style.gridRow = String(rows.indexOf(fighter.place % ROWS) + 1);
          figure.style.gridColumn = String(columns.indexOf(Math.floor(fighter.place / ROWS)) + 1);
          return figure;
        }),
      );
    }
  };
  const isSameCast = (fighters: readonly Fighter[]): boolean =>
    fighters.length === figures.size && fighters.every((fighter) => figures.has(fighter.place));

  const refreshFighters = (): void => {
    const { fighters, enemyTarget, allyTarget } = battle;
    const aim = `${enemyTarget}/${allyTarget}`;
    if (fighters === shownFighters && aim === shownAim) return;
    if (!isSameCast(fighters)) place(fighters);
    for (const fighter of fighters) {
      const target = fighter.side === "enemy" ? enemyTarget : allyTarget;
      figures.get(fighter.place)?.update(fighter, fighter.place === target);
    }
    shownFighters = fighters;
    shownAim = aim;
  };
  const refreshLines = (): void => {
    const { currentStep, phase, secondsLeft } = battle;
    if (currentStep && currentStep !== shownStep) {
      for (const figure of figures.values()) figure.play(currentStep);
      setText(line, describe(currentStep, battle.fighters));
    } else if (phase === "choosing") setText(line, text("battle.wait"));
    else if (phase === "waiting") setText(line, text("battle.sending"));
    shownStep = currentStep;
    setText(clock, phase === "choosing" && secondsLeft > 0 ? text("battle.time", { seconds: secondsLeft }) : "");
  };

  return {
    root,
    update() {
      refreshFighters();
      refreshLines();
      commands.update();
      if (battle.phase !== "done" || isSummed) return;
      isSummed = true;
      commands.root.inert = true;
      const sheet = summary(battle.outcome, battle.rewards, () => play.closeBattle());
      root.append(sheet);
      sheet.querySelector("button")?.focus({ preventScroll: true });
    },
  };
}
