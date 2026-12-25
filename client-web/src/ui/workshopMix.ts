/** Two pages of one kind: materials become better materials, and gems become better gems. */
import type { Owned } from "../game/items.ts";
import { bagOf, canGrow, canMix, growRate, mixRate } from "../game/workshop.ts";
import { label, sample, stepper, type Bench, type Page } from "./bench.ts";
import { make } from "./dom.ts";
import { at } from "./original.ts";

export function mixPage(bench: Bench, narrow: boolean, what: "material" | "gem"): Page {
  const { craft, session, work } = bench;
  const isGem = what === "gem";
  const shift = narrow ? -52 : 0;
  let chosen = 0;
  const count = stepper(isGem ? "Số bảo thạch" : "Số nguyên liệu", 5, 2, 5, () => draw());
  const view = make("div", "work-page");
  const fits = (thing: Owned): boolean => (isGem ? canGrow(thing, craft) : canMix(thing));
  const result = (thing: Owned): Owned => (isGem ? sample(false, craft.gems[thing.template]![0]) : sample(false, thing.template, thing.color + 1));

  function draw(): void {
    const own = bench.owned(chosen);
    const thing = own && fits(own) ? own : undefined;
    const pieces = count.value();
    const rate = thing ? (isGem ? growRate(pieces) : mixRate(thing.color, pieces)) : 0;
    const press = (all: boolean) => (): void => bench.run(async () => {
      const { won, made } = await work.mix(what, all, thing!.id, pieces);
      const [name, done, failed] = isGem ? ["bảo thạch", "Thăng cấp thành công", "Thăng cấp bảo thạch thất bại!"] : ["nguyên liệu", "Dung hợp thành công", "Dung hợp nguyên liệu thất bại!"];
      bench.tell(won ? `${done} ${made || 1} ${name}!` : failed);
    });
    const pick = (from: HTMLElement): void => bench.pick(isGem ? "Bảo thạch gốc" : "Nguyên liệu", bagOf(session.things, fits), from, (one) => { chosen = one?.id ?? 0; draw(); }, thing !== undefined);
    const ready = thing !== undefined && thing.count >= pieces;
    const short = thing && !ready ? [at(make("p", "work-center short", `Cần ít nhất ${pieces} viên cùng loại trong một ô.`), 0, 90, narrow ? 364 : 470)] : [];
    view.replaceChildren(
      bench.guide(isGem ? "grow" : "mix", 10, 10), ...short,
      label(isGem ? "Bảo thạch gốc" : "Nguyên liệu", 82 + shift, 143, 94), bench.place(isGem ? "Bảo thạch gốc" : "Nguyên liệu", thing, 112 + shift, 165, pick),
      at(make("p", "work-arrow", "➜"), 217 + shift, 168, 36),
      label("Thành phẩm", 295 + shift, 143, 94), bench.place("Thành phẩm", thing && result(thing), 325 + shift, 165, thing && ((from) => bench.show(result(thing), from))),
      label("Số n.liệu", 82 + shift, 217, 94), at(count.view, 87 + shift, 238),
      label("Tỷ lệ thành công", 287 + shift, 217, 110), at(make("p", "work-center work-big", thing ? `${rate}%` : "-"), 287 + shift, 238, 110),
      at(bench.action(isGem ? "Thăng hết" : "Hợp hết", "plain", ready, press(true)), 145 + shift, 286, 86),
      at(bench.action(isGem ? "Thăng" : "Hợp", "main", ready, press(false)), 251 + shift, 286, 66));
  }
  return { view, draw };
}
