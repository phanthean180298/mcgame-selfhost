/** Feathers: five for one better, into the holes of a wing, and mixed by a formula. */
import type { Owned } from "../game/items.ts";
import { bagOf, HOLES } from "../game/workshop.ts";
import { canRaise, FEATHERS_UP, featherMixRate, fitsHole, raiseRate, removeCost, WingStuff, type WingWorkshop } from "../game/workshopWing.ts";
import { label, sample, stepper, type Bench } from "./bench.ts";
import { itemRow, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at } from "./original.ts";
import { middle, toolsOf, type Draw, type GearPlace } from "./workshopParts.ts";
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
    const words = !row ? `Đặt ô có từ ${FEATHERS_UP} lông vũ giống nhau.` : !enough ? "Không đủ Lông Vũ Chúc Phúc." : luckUp.value() > most ? `Chỉ cần ${most} Lông Vũ Chúc Phúc là đạt 100%.` : "Thất bại thì 5 lông vũ và Lông Vũ Chúc Phúc sẽ mất.";
    return [
      bench.guide("featherUp", 144, 10), middle(words, 90, row && enough ? "" : "short"), label("Lông Vũ", 45, 137, 94), thingPlace("Lông Vũ", thing, 75, 161, fits, (id) => { feather = id; }),
      ...(row ? [at(make("p", "work-arrow", "→"), 118, 163, 30), bench.place("Thành phẩm", sample(false, row[2]), 155, 161, (from) => bench.show(sample(false, row[2]), from))] : []),
      label("Lông Vũ Chúc Phúc", 215, 137, 124), thingPlace("Lông Vũ Chúc Phúc", lucky, 220, 161, only(WingStuff.luck), (id) => { luck = id; }), at(luckUp.view, 264, 165),
      label("Tỷ lệ thành công", 95, 220, 110), at(make("p", "work-big", row ? `${raiseRate(row, count).rate}%` : "-"), 215, 217, 50),
      at(bench.action("Thăng cấp", "main", row !== undefined && enough, press(false)), 80, 284, 90), at(bench.action("Thăng cấp toàn bộ", "plain", row !== undefined && enough, press(true)), 185, 284, 130)];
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
      const [hole, now, x, y] = [index + 1, all?.[index] ?? -1, 78 + Math.floor(index / 2) * 52, 176 + (index % 2) * 44];
      const one = now > 0 ? bench.place(`Lỗ ${hole}`, sample(false, now), x, y, () => { marked = marked === hole ? 0 : hole; draw(); })
        : now < 0 ? bench.place(`Lỗ ${hole} chưa đục`, undefined, x, y) : bench.place(`Lỗ ${hole}`, bench.owned(chosen.get(hole) ?? 0), x, y, (from) => bench.pick("Lông Vũ", bagOf(session.things, fits(hole)), from, (thing) => set(hole, thing?.id ?? 0), chosen.has(hole)));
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
    const words = !wing ? "Đặt cánh vào ô." : !all ? "Đang xem số lỗ..." : all.every((one) => one < 0) ? "Cánh chưa có lỗ. Hãy đục lỗ trước." : "Bấm lỗ trống để đặt lông vũ, bấm lông đã khảm rồi bấm Bỏ để gỡ.";
    return [
      bench.guide("featherSet", 144, 10), middle("Màu của lông vũ không được cao hơn màu của cánh.", 60, "warm"), middle(words, 80), label("Cánh", 137, 105, 94), wingPlace(wing, 167, 128),
      label("Nhân vật", 14, 186, 60), label("Pet", 14, 230, 60), ...places,
      at(bench.action("Khảm nạm", "main", all !== undefined && chosen.size > 0, press), 90, 284, 86), at(bench.action("Bỏ", "plain", away > 0 && craft.feathers[away] !== undefined, remove), 196, 284, 64)];
  };

  const formulas = Object.entries(craft.formulas).map(([id, row]) => [Number(id), row] as const);
  let formula = formulas[0]?.[0] ?? 0;
  let picks: readonly [number, number, number] = [0, 0, 0];
  const names = new Map<number, string>();
  Promise.all(formulas.map(async ([, [makes]]) => names.set(makes, (await itemRow(false, makes))?.[0] ?? ""))).then(draw, (error: unknown) => console.warn("The names of the feathers could not be read.", error));
  const list = at(make("div", "work-list scroll"), 0, 42, 122, 262);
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
    const ready = have.every((one) => one !== undefined) && !twice && (count === 0 || (lucky?.count ?? 0) >= count);
    const pieces = [...have, ...(count > 0 ? [lucky] : [])] as readonly Owned[];
    const mix = (): void => bench.run(async () => { bench.tell((await wings.mix(have[0]!.id, [have[1]!.id, have[2]!.id], lucky?.id ?? -1, count)) ? "Dung hợp thành công" : "Dung hợp thất bại"); });
    const press = (): void => (pieces.some(({ bound }) => bound) && !pieces.every(({ bound }) => bound) ? bench.ask("Có nguyên liệu đã khóa nên lông vũ nhận được cũng sẽ khóa, có dung hợp không?", "Dung hợp", mix) : mix());
    const setPick = (index: number) => (id: number): void => { picks = picks.map((old, one) => (one === index ? id : old)) as unknown as typeof picks; };
    return [
      bench.guide("featherMix", 144, 10), list, label("Thành phẩm", 150, 44, 94), bench.place("Thành phẩm", sample(false, row[0]), 236, 38, (from) => bench.show(sample(false, row[0]), from)),
      label("Nguyên liệu cần thiết", 136, 80), ...wanted.map((template, index) => bench.place("Cần", sample(false, template), 150 + index * 75, 98, (from) => bench.show(sample(false, template), from))),
      label("Đặt nguyên liệu", 136, 138), ...wanted.map((template, index) => thingPlace(index === 0 ? "Công thức" : "Lông Vũ", have[index], 150 + index * 75, 156, only(template), setPick(index))),
      label("Lông Vũ Chúc Phúc Cao Cấp", 136, 198), thingPlace("Lông Vũ Chúc Phúc Cao Cấp", lucky, 150, 216, only(WingStuff.mixLuck), (id) => { mixLuck = id; }), at(luckMix.view, 200, 220),
      at(make("p", "work-label", `Tỷ lệ thành công: ${featherMixRate(craft, row, count).rate}%`), 136, 260), at(bench.action("Dung hợp", "main", ready, press), 200, 284, 84)];
  };
  return { "Thăng cấp lông vũ": drawRaise, "Khảm nạm lông vũ": drawSet, "Dung hợp Lông Vũ": drawMix };
}
