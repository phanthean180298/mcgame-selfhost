/** Two pages of one kind: materials become better materials, and gems become better gems. */
import { numberOf } from "../game/hero.ts";
import type { Owned } from "../game/items.ts";
import { bagOf, canGrow, canMix, growRate, mixRate } from "../game/workshop.ts";
import { label, sample, stepper, type Bench, type Page } from "./bench.ts";
import { make } from "./dom.ts";
import { at } from "./original.ts";
import { BODY } from "./workshopParts.ts";

/** A phone is narrower than the page, so the places move into its middle. */
const NARROW_SHIFT = -68;

export function mixPage(bench: Bench, narrow: boolean, what: "material" | "gem"): Page {
  const { craft, session, work } = bench;
  const isGem = what === "gem";
  let chosen = 0;
  const count = stepper(isGem ? "Số bảo thạch" : "Số nguyên liệu", 5, 2, 5, () => draw());
  const inside = at(make("div", "work-window"), narrow ? NARROW_SHIFT : -BODY.left, -BODY.top);
  const fits = (thing: Owned): boolean => (isGem ? canGrow(thing, craft) : canMix(thing));
  const result = (thing: Owned): Owned => (isGem ? sample(false, craft.gems[thing.template]![0]) : sample(false, thing.template, thing.color + 1));

  function draw(): void {
    const own = bench.owned(chosen);
    const thing = own && fits(own) ? own : undefined;
    const pieces = count.value();
    const rate = thing ? `${isGem ? growRate(pieces) : mixRate(thing.color, pieces, numberOf(session.self, "pmLevel"))}%` : "";
    const press = (all: boolean) => (): void => bench.run(async () => {
      const { won, made } = await work.mix(what, all, thing!.id, pieces);
      const [name, done, failed] = isGem ? ["bảo thạch", "Thăng cấp thành công", "Thăng cấp bảo thạch thất bại!"] : ["nguyên liệu", "Dung hợp thành công", "Dung hợp nguyên liệu thất bại!"];
      bench.tell(won ? `${done} ${made || 1} ${name}!` : failed);
    });
    const pick = (from: HTMLElement): void => bench.pick(isGem ? "Bảo thạch gốc" : "Nguyên liệu", bagOf(session.things, fits), from, (one) => { chosen = one?.id ?? 0; draw(); }, thing !== undefined);
    const ready = !thing ? `Hãy đặt ${isGem ? "bảo thạch" : "nguyên liệu"} vào ô.` : thing.count >= pieces || `Cần ít nhất ${pieces} viên cùng loại trong một ô.`;
    const guide = narrow ? bench.guide(isGem ? "grow" : "mix", 74, 70, 352, 100) : bench.guide(isGem ? "grow" : "mix", 25, 70, 450, 100);
    inside.replaceChildren(guide, ...(isGem ? [
      label("Bảo thạch gốc", 101, 203, 83), bench.place("Bảo thạch gốc", thing, 127, 242, pick, fits), label("Thành phẩm", 325, 203, 76), bench.place("Thành phẩm", thing && result(thing), 340, 241, thing && ((from) => bench.show(result(thing), from))),
      label("Số n.liệu", narrow ? 85 : 71, 330, 65), at(count.view, 143, 328), bench.resting("Thăng hết", ready, 208, 317, 80, press(true)), bench.resting("Thăng", ready, 224, 356, 50, press(false)),
      label("Tỷ lệ thành công", 296, 329, 97), label(rate, 397, 329, 38, "middle"),
    ] : [
      bench.place("Nguyên liệu", thing, 232, 180, pick, fits), label("Nguyên liệu", 213, 218, 71), label("Số n.liệu", 180, 287, 65), at(count.view, 180, 306),
      label("Tỷ lệ thành công", 265, 286, 163), label(rate, 282, 309, 38, "middle"), bench.resting("Hợp hết", ready, 145, 356, 80, press(true)), bench.resting("Hợp", ready, 275, 356, 50, press(false)),
    ]));
  }
  return { view: make("div", "work-page", inside), draw };
}
