/** Feathers: five for one better, into the holes of a wing, and mixed by a formula. */
import type { Owned } from "../game/items.ts";
import { bagOf, HOLES } from "../game/workshop.ts";
import { canRaise, FEATHERS_UP, featherMixRate, fitsHole, raiseRate, removeCost, WingStuff, type WingWorkshop } from "../game/workshopWing.ts";
import { label, sample, stepper, type Bench } from "./bench.ts";
import { itemRow, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at } from "./original.ts";
import { toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";
import type { Holes } from "./workshopWing.ts";

const [MOST_LUCK_UP, MOST_LUCK_MIX] = [9, 7];

export function featherWorks(bench: Bench, wings: WingWorkshop, holes: Holes, draw: () => void, wingPlace: GearPlace): Readonly<Record<string, Draw>> {
  const { craft, session } = bench;
  const { chosenOf, thingPlace, binding } = toolsOf(bench, draw);
  const only = (template: number) => (one: Owned): boolean => one.template === template;
  const first = (id: number, fits: (one: Owned) => boolean): Owned | undefined => chosenOf(id, fits) ?? bagOf(session.things, fits)[0];
  let [feather, luck, mixLuck] = [0, 0, 0];
  const luckUp = stepper("Lông Vũ Chúc Phúc", 0, 0, MOST_LUCK_UP, draw);
  const luckMix = stepper("Lông Vũ Chúc Phúc Cao Cấp", 0, 0, MOST_LUCK_MIX, draw);

  const drawRaise: Draw = () => {
    const fits = (one: Owned): boolean => canRaise(one, craft);
    const thing = chosenOf(feather, fits);
    const row = thing && craft.feathers[thing.template]!;
    const lucky = first(luck, only(WingStuff.luck));
    const most = row ? raiseRate(row, 0).most : 0;
    const count = Math.min(luckUp.value(), most);
    const enough = count === 0 || (lucky?.count ?? 0) >= count;
    const press = (all: boolean) => (): void => binding(thing!, count > 0 ? [lucky!] : [], "Dùng Lông Vũ Chúc Phúc khóa thì lông vũ nhận được cũng khóa, có thăng cấp không?", () => bench.run(async () => {
      const made = await wings.raise(thing!.id, lucky?.id ?? -1, count, all);
      bench.tell(made > 0 ? `Thành công thăng cấp ${made} Lông Vũ!` : "Thăng cấp lông vũ thất bại");
    }));
    const missing = !row ? `Hãy đặt ô có từ ${FEATHERS_UP} lông vũ giống nhau.` : enough || "Không đủ Lông Vũ Chúc Phúc.";
    const next = row && sample(false, row[2]);
    return [
      bench.guide("featherUp", 10, 7, 377, 95), label("Đặt Lông Vũ", 77, 144, 60), thingPlace("Lông Vũ", thing, 89, 170, fits, (id) => { feather = id; }), ...(next ? [at(make("i", "work-arrow"), 128, 180), bench.place("Thành phẩm", next, 146, 170, (from) => bench.show(next, from))] : []),
      label("Lông Vũ Chúc Phúc", 182, 144, 90), thingPlace("Lông Vũ Chúc Phúc", lucky, 194, 170, only(WingStuff.luck), (id) => { luck = id; }), at(luckUp.view, 247, 183),
      label("Tỷ lệ thành công", 205, 218, 65), label(row ? `${raiseRate(row, count).rate}%` : "", 278, 218, 40, "middle"),
      bench.action("Thăng cấp toàn bộ", missing, 151, 265, 80, press(true)), bench.action("Thăng cấp", missing, 257, 265, 51, press(false))];
  };

  let put: { readonly wing: number; readonly all: ReadonlyMap<number, number> } = { wing: 0, all: new Map() };
  let marked = 0;
  const drawSet: Draw = (wing) => {
    if (put.wing !== (wing?.id ?? 0)) [put, marked] = [{ wing: wing?.id ?? 0, all: new Map() }, 0];
    const all = wing && holes.of(wing);
    const chosen = new Map([...put.all].filter(([, id]) => bench.owned(id)));
    const inside = Array.from({ length: HOLES }, (_, index) => bench.owned(chosen.get(index + 1) ?? 0)?.template ?? all?.[index] ?? -1);
    const used = (id: number, hole: number): number => [...chosen].filter(([other, one]) => one === id && other !== hole).length;
    const fits = (hole: number) => (one: Owned): boolean => { const row = craft.feathers[one.template]; return row !== undefined && one.count > used(one.id, hole) && fitsHole(row, hole, inside, wing!, craft); };
    const set = (hole: number, id: number): void => { put = { ...put, all: new Map([...chosen].filter(([other]) => other !== hole).concat(id > 0 ? [[hole, id]] : [])) }; draw(); };
    const places = Array.from({ length: HOLES }, (_, index) => {
      const [hole, now, x, y] = [index + 1, all?.[index] ?? -1, 70 + Math.floor(index / 2) * 56, 177 + (index % 2) * 43];
      const one = now > 0 ? bench.place(`Lỗ ${hole}`, sample(false, now), x, y, () => { if (bench.isPutting) return; marked = marked === hole ? 0 : hole; draw(); })
        : now < 0 ? bench.place(`Lỗ ${hole} chưa đục`, undefined, x, y) : bench.place(`Lỗ ${hole}`, bench.owned(chosen.get(hole) ?? 0), x, y, (from) => bench.pick("Lông Vũ", bagOf(session.things, fits(hole)), from, (thing) => set(hole, thing?.id ?? 0), chosen.has(hole)), fits(hole));
      one.classList.toggle("marked", now > 0 && marked === hole);
      one.classList.toggle("shut", now < 0);
      return one;
    });
    const press = (): void => binding(wing!, [...chosen.values()].map((id) => bench.owned(id)!), "Lông vũ khảm nạm khóa sẽ làm biến đổi cánh thành cánh khóa, có muốn tiếp tục khảm nạm lông vũ không?", () => bench.run(async () => {
      const after = await wings.set(wing!.id, chosen, all!);
      const done = after.filter((one, index) => one !== all![index]).length;
      holes.set(wing!, after);
      put = { wing: wing!.id, all: new Map() };
      bench.tell(`Khảm nạm thành công ${done} Lông Vũ!`);
    }));
    const away = all?.[marked - 1] ?? 0;
    const remove = (): void => {
      const hole = marked;
      itemRow(false, away).then((row) => bench.ask(`Xác nhận mất ${number.format(removeCost(craft.feathers[away]!))} bạc để bỏ: ${row?.[0] ?? "lông vũ"} (sau khi bỏ sẽ thành khóa)?`, "Bỏ", () => bench.run(async () => {
        holes.set(wing!, await wings.take(wing!.id, hole));
        marked = 0;
        bench.tell("Bỏ lông vũ thành công");
      }))).catch((error: unknown) => bench.tell(wordsOf(error)));
    };
    const missing = !wing ? "Hãy đặt cánh vào ô." : !all ? "Đang xem số lỗ..." : all.every((one) => one < 0) ? "Cánh chưa có lỗ. Hãy đục lỗ trước." : undefined;
    return [
      bench.guide("featherSet", 10, 7, 377, 95), label("Đặt cánh", 172, 110, 60), wingPlace(wing, 182, 136), label("Đặt\nLông\nVũ\nVào", 36, 185, 28), label("Nhân vật", 333, 187, 50), label("Pet", 333, 229, 50), ...places,
      bench.action("Bỏ chọn", missing ?? ((away > 0 && craft.feathers[away] !== undefined) || "Hãy bấm vào lông vũ muốn bỏ."), 280, 265, 51, remove), bench.action("Khảm nạm", missing ?? (chosen.size > 0 || "Hãy đặt lông vũ vào lỗ trống."), 336, 265, 48, press)];
  };

  const formulas = Object.entries(craft.formulas).map(([id, row]) => [Number(id), row] as const);
  let formula = formulas[0]?.[0] ?? 0;
  let picks: readonly [number, number, number] = [0, 0, 0];
  const names = new Map<number, string>();
  Promise.all(formulas.map(async ([, [makes]]) => names.set(makes, (await itemRow(false, makes))?.[0] ?? ""))).then(draw, (error: unknown) => console.warn("The names of the feathers could not be read.", error));
  const list = at(make("div", "work-list scroll framed"), 7, 5, 115, 280);
  const drawMix: Draw = () => {
    const row = craft.formulas[formula];
    if (!row) return [];
    list.replaceChildren(...formulas.map(([id, [makes]]) => {
      const one = make("button", "work-line", names.get(makes) ?? "...");
      Object.assign(one, { type: "button", ariaPressed: String(id === formula) });
      one.addEventListener("click", () => { [formula, picks] = [id, [0, 0, 0]]; bench.closeTip(); draw(); });
      return one;
    }));
    const wanted = [formula, row[1], row[2]] as const;
    const have = wanted.map((template, index) => first(picks[index]!, only(template)));
    const lucky = first(mixLuck, only(WingStuff.mixLuck));
    const { most } = featherMixRate(craft, row, 0);
    const count = Math.min(luckMix.value(), most);
    /** Both feathers may be of one kind, and then one pile needs two. */
    const twice = have[1] !== undefined && have[1] === have[2] && have[1].count < 2;
    const ready = have.some((one) => one === undefined) || twice ? "Chưa đủ nguyên liệu trong túi." : count === 0 || (lucky?.count ?? 0) >= count || "Không đủ Lông Vũ Chúc Phúc Cao Cấp.";
    const pieces = [...have, ...(count > 0 ? [lucky] : [])] as readonly Owned[];
    const mix = (): void => bench.run(async () => { bench.tell((await wings.mix(have[0]!.id, [have[1]!.id, have[2]!.id], lucky?.id ?? -1, count)) ? "Dung hợp thành công" : "Dung hợp thất bại"); });
    const press = (): void => (pieces.some(({ bound }) => bound) && !pieces.every(({ bound }) => bound) ? bench.ask("Có nguyên liệu đã khóa nên lông vũ nhận được cũng sẽ khóa, có dung hợp không?", "Dung hợp", mix) : mix());
    const setPick = (index: number) => (id: number): void => { picks = picks.map((old, one) => (one === index ? id : old)) as unknown as typeof picks; };
    const [LEFTS, x, y] = [[30, 110, 190], 130, 52] as const;
    const made = sample(false, row[0]);
    return [
      list, bench.place("Thành phẩm", made, 233, 10, (from) => bench.show(made, from)), at(make("div", "area"), x, y, 250, 233),
      label("Nguyên liệu cần thiết:", x + 10, y + 10), ...wanted.map((template, index) => bench.place("Cần", sample(false, template), x + LEFTS[index]!, y + 28, (from) => bench.show(sample(false, template), from))),
      label("Đặt nguyên liệu:", x + 10, y + 70), ...wanted.map((template, index) => thingPlace(index === 0 ? "Công thức" : "Lông Vũ", have[index], x + LEFTS[index]!, y + 96, only(template), setPick(index))),
      label("Lông Vũ Chúc Phúc Cao Cấp", x + 10, y + 138), at(luckMix.view, x + 12, y + 170), thingPlace("Lông Vũ Chúc Phúc Cao Cấp", lucky, x + 70, y + 164, only(WingStuff.mixLuck), (id) => { mixLuck = id; }),
      bench.action("Tự động đặt Lông Vũ", true, x + 130, y + 164, 99, () => { picks = [0, 0, 0]; mixLuck = 0; draw(); }, "pay"),
      label("Tỷ lệ thành công", x + 10, y + 205, 65), label(`${featherMixRate(craft, row, count).rate}%`, x + 75, y + 205, 40, "middle"), bench.action("Dung hợp", ready, x + 173, y + 203, 51, press)];
  };
  return { "Thăng cấp lông vũ": drawRaise, "Khảm nạm lông vũ": drawSet, "Dung hợp Lông Vũ": drawMix };
}
