import type { BagItem } from "@protocol";
import type { Battle } from "../battle/battle.ts";
import { healText, itemName, itemUrl, skillName, text, type TextKey } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import { el, image } from "./dom.ts";

export interface BattleCommands {
  readonly root: HTMLElement;
  update(): void;
}

type Menu = "main" | "skills" | "items";

const isUsable = (item: BagItem): boolean => item.usableInBattle && item.place === "bag";

export function battleCommands(play: Play, battle: Battle): BattleCommands {
  let menu: Menu = "main";
  let canChoose: boolean | undefined;
  let builtFrom: unknown;
  const root = el("div", { className: "commands", attrs: { role: "group" } });

  const command = (key: TextKey, onPress: () => void, className = ""): HTMLButtonElement => {
    const button = el("button", { type: "button", className: `button ${className}` }, text(key));
    button.addEventListener("click", onPress);
    return button;
  };
  const open = (next: Menu): void => {
    menu = next;
    build();
    root.querySelector("button")?.focus({ preventScroll: true });
  };
  const back = (): HTMLButtonElement => command("battle.back", () => open("main"));
  const order = (send: () => Promise<void>): void => {
    void send();
    menu = "main";
    build();
  };

  const mainMenu = (): HTMLElement[] => [
    command("battle.attack", () => order(() => battle.attack()), "primary"),
    command("battle.skill", () => open("skills")),
    command("battle.item", () => open("items")),
    command("battle.defend", () => order(() => battle.defend())),
    command("battle.escape", () => order(() => battle.escape()), "quiet"),
  ];
  const skillMenu = (): HTMLElement[] => {
    const choices = play.skills.map((skill) => {
      const button = el(
        "button",
        { type: "button", className: "button two-line" },
        skillName(skill.id),
        el("small", {}, text("battle.skillInfo", { level: skill.level, cost: skill.mpCost })),
      );
      button.dataset.cost = String(skill.mpCost);
      button.addEventListener("click", () => order(() => battle.useSkill(skill)));
      return button;
    });
    return [back(), ...(choices.length > 0 ? choices : [el("p", {}, text("battle.noSkills"))])];
  };
  const itemMenu = (): HTMLElement[] => {
    const choices = play.bag.items.filter(isUsable).map((item) => {
      const button = el(
        "button",
        { type: "button", className: "button with-icon" },
        image(itemUrl(item.kind), 28, 28),
        el("span", { className: "two-line" }, `${itemName(item.kind, item.itemId)} ×${item.count}`, el("small", {}, healText(item))),
      );
      button.addEventListener("click", () => order(() => battle.useItem(item.id)));
      return button;
    });
    return [back(), ...(choices.length > 0 ? choices : [el("p", {}, text("battle.noItems"))])];
  };
  const disable = (): void => {
    const mp = battle.me?.mp ?? 0;
    for (const button of root.querySelectorAll("button")) {
      button.disabled = !canChoose || Number(button.dataset.cost ?? 0) > mp;
    }
  };
  function build(): void {
    builtFrom = menu === "skills" ? play.skills : menu === "items" ? play.bag : undefined;
    root.replaceChildren(...(menu === "skills" ? skillMenu() : menu === "items" ? itemMenu() : mainMenu()));
    disable();
  }

  return {
    root,
    update() {
      const isStale = (menu === "skills" && builtFrom !== play.skills) || (menu === "items" && builtFrom !== play.bag);
      const nextCanChoose = battle.phase === "choosing";
      if (canChoose === undefined || isStale) {
        canChoose = nextCanChoose;
        build();
      } else if (canChoose !== nextCanChoose) {
        canChoose = nextCanChoose;
        disable();
      }
    },
  };
}
