import type { Actor, Fighter, Step } from "@protocol";
import { bodyUrl, fighterName, monsterUrl, petUrl, text } from "../content/pack.ts";
import { el, image, setText } from "./dom.ts";

const FLOAT_MS = 1100;

export type LooksOf = (actorId: string) => Actor | undefined;

export interface BattleFigure {
  readonly root: HTMLButtonElement;
  update(fighter: Fighter, isAimed: boolean): void;
  /** Moves for one step, as the one who acts, the one it lands on, or both. */
  play(step: Step): void;
}

function artOf(fighter: Fighter, looksOf: LooksOf): string {
  if (fighter.kind === "monster") return monsterUrl(fighter.monsterId);
  if (fighter.kind === "pet") return petUrl();
  const looks = looksOf(fighter.actorId);
  return bodyUrl(looks?.body ?? "male", looks?.profession ?? 1);
}

function numberOf(step: Step): string {
  if (step.missed) return text("step.miss");
  const amount = String(step.amount);
  if (step.kind === "heal" || step.kind === "item") return `+${amount}`;
  if (step.critical) return text("step.critical", { amount });
  return step.blocked ? text("step.blocked", { amount }) : `-${amount}`;
}

const partOf = (value: number, max: number): string => String(max > 0 ? Math.min(value / max, 1) : 0);

const LANDS: readonly Step["kind"][] = ["attack", "skill", "heal", "item", "effect"];

export function battleFigure(first: Fighter, isMe: boolean, looksOf: LooksOf, onAim: () => void): BattleFigure {
  const hpFigure = isMe ? el("b") : undefined;
  const mpFigure = el("b");
  const health = el("span", { className: "bar hp" }, el("i"), hpFigure);
  const mana = el("span", { className: "bar mp" }, el("i"), mpFigure);
  const name = el("span", { className: "fighter-name" }, fighterName(first));
  const picture = image(artOf(first, looksOf), 96, 110);
  const root = el(
    "button",
    { type: "button", className: `fighter ${first.side}${isMe ? " is-me" : ""}${first.boss ? " is-boss" : ""}` },
    picture,
    el("span", { className: "fighter-plate" }, name, health, isMe ? mana : undefined),
  );
  root.addEventListener("click", onAim);

  const restart = (className: string): void => {
    root.classList.remove("acts", "is-hit");
    void root.offsetWidth;
    root.classList.add(className);
  };
  return {
    root,
    update(fighter, isAimed) {
      const values = { name: fighterName(fighter), level: fighter.level, hp: fighter.hp, hpMax: fighter.hpMax };
      const label = text(fighter.hp > 0 ? "battle.aim" : "battle.down", values);
      if (root.getAttribute("aria-label") !== label) root.setAttribute("aria-label", label);
      root.setAttribute("aria-pressed", String(isAimed));
      root.classList.toggle("is-down", fighter.hp <= 0);
      health.style.setProperty("--part", partOf(fighter.hp, fighter.hpMax));
      if (!hpFigure) return;
      mana.style.setProperty("--part", partOf(fighter.mp, fighter.mpMax));
      setText(hpFigure, `${fighter.hp}/${fighter.hpMax}`);
      setText(mpFigure, `${fighter.mp}/${fighter.mpMax}`);
    },
    play(step) {
      if (step.place === first.place && step.kind !== "defeated" && step.kind !== "effect") restart("acts");
      if (step.target !== first.place || !LANDS.includes(step.kind)) return;
      const isGood = step.kind === "heal" || step.kind === "item";
      if (!isGood && !step.missed) restart("is-hit");
      const float = el("span", { className: `float${isGood ? " good" : ""}${step.critical ? " strong" : ""}`, ariaHidden: "true" });
      setText(float, numberOf(step));
      root.append(float);
      setTimeout(() => float.remove(), FLOAT_MS);
    },
  };
}
