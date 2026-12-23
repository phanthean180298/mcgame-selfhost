import type { Bag, BagItem, ItemPlace, SelfState } from "@protocol";
import { healText, itemName, itemUrl, qualityColor, text, type TextKey } from "../content/pack.ts";
import type { Play } from "../play/play.ts";
import { el, image, setText } from "./dom.ts";
import { panelFrame, type Panel } from "./panel.ts";

const PLACES: readonly ItemPlace[] = ["worn", "bag", "quest", "pet"];

function deedFor(item: BagItem): TextKey | undefined {
  if (item.place === "worn") return "bag.takeOff";
  if (item.place !== "bag") return undefined;
  if (item.kind === "equipment") return "bag.wear";
  return item.kind === "consumable" ? "bag.use" : undefined;
}

export function bagPanel(play: Play, onClose: () => void): Panel {
  let shownBag: Bag | undefined;
  let shownSelf: SelfState | undefined;
  let pickedId: string | undefined;
  const shelves = el("div", { className: "shelves" });
  const purse = el("p", { className: "purse" });
  const detail = el("p", { attrs: { role: "status" } });
  const act = el("button", { type: "button", className: "button primary", hidden: true });
  act.addEventListener("click", () => {
    const item = picked();
    if (item) void (item.place === "worn" ? play.takeOff(item) : play.use(item));
  });
  const picked = (): BagItem | undefined => play.bag.items.find((item) => item.id === pickedId);

  const cell = (item: BagItem): HTMLElement => {
    const button = el(
      "button",
      { type: "button", className: "item", ariaPressed: String(item.id === pickedId), ariaLabel: `${itemName(item.kind, item.itemId)} ×${item.count}` },
      image(itemUrl(item.kind), 36, 36),
      item.count > 1 ? el("span", {}, String(item.count)) : undefined,
    );
    button.dataset.id = item.id;
    button.style.setProperty("--quality", qualityColor(item.quality));
    button.addEventListener("click", () => {
      pickedId = item.id;
      showPicked();
    });
    return button;
  };
  const showPicked = (): void => {
    for (const button of shelves.querySelectorAll<HTMLElement>(".item")) {
      button.setAttribute("aria-pressed", String(button.dataset.id === pickedId));
    }
    const item = picked();
    const deed = item && deedFor(item);
    const facts = item && [
      itemName(item.kind, item.itemId),
      ...(healText(item) ? [healText(item)] : []),
      text("bag.quality", { quality: item.quality }),
      ...(item.bound ? [text("bag.bound")] : []),
    ];
    setText(detail, facts ? facts.join(" · ") : text("bag.pick"));
    act.hidden = !deed;
    if (deed) setText(act, text(deed));
  };
  const fill = (bag: Bag): void => {
    const groups = PLACES.map((place) => ({
      place,
      items: bag.items.filter((item) => item.place === place).sort((a, b) => a.slot - b.slot),
    })).filter(({ items }) => items.length > 0);
    const focusedId = (document.activeElement as HTMLElement | null)?.dataset.id;
    shelves.replaceChildren(
      ...(groups.length === 0 ? [el("p", {}, text("bag.empty"))] : []),
      ...groups.map(({ place, items }) =>
        el("section", {}, el("h3", {}, text(`bag.${place}`)), el("div", { className: "cells" }, ...items.map(cell))),
      ),
    );
    if (focusedId) [...shelves.querySelectorAll<HTMLElement>(".item")].find((one) => one.dataset.id === focusedId)?.focus();
    showPicked();
  };

  return {
    root: panelFrame("world.bag", "bag", onClose, purse, shelves, el("footer", {}, detail, act)),
    update() {
      act.disabled = !play.canTouchBag;
      if (play.bag !== shownBag) {
        shownBag = play.bag;
        fill(shownBag);
      }
      const { self } = play;
      if (!self || self === shownSelf) return;
      shownSelf = self;
      setText(
        purse,
        [
          text("bag.money", { money: self.money, bound: self.moneyBound }),
          text("bag.gold", { gold: self.gold, bound: self.goldBound }),
          text("bag.power", { ...self }),
        ].join("\n"),
      );
    },
  };
}
