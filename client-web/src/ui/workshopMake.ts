/** Making gear: the kinds at the left, their recipes, and the three materials. */
import { CLASSES } from "../game/classes.ts";
import type { Owned } from "../game/items.ts";
import { bagOf, bestFill, GROUPS, levelOf, mayUse, type Rates, type Recipe } from "../game/workshop.ts";
import { itemRow } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { label, note, sample, type Bench, type Page } from "./bench.ts";
import { at } from "./original.ts";

const PLACES = [9, 49, 90];
/** A needed material may have any level. */
const ANY = -1;
const QUALITIES = [["green", "Lục"], ["blue", "Lam"], ["purple", "Tím"], ["orange", "Cam"]] as const;

export function makePage(bench: Bench, narrow: boolean): Page {
  const { craft, session, work } = bench;
  let hero = Number(session.self.classId ?? 1);
  let group = 0;
  let type = 0;
  let recipe: Recipe | undefined;
  let placed: readonly number[] = [0, 0, 0];
  let rates: Rates | string = "";
  /** For which materials the chances were asked. */
  let asked = "";

  const tree = make("div", "work-list scroll");
  const list = make("div", "work-list scroll");
  const classes = make("select", "work-class", ...CLASSES.map(({ id, name }) => Object.assign(make("option", "", name), { value: String(id) })));
  classes.ariaLabel = "Nghề nghiệp";
  classes.value = String(hero);
  const [detail, chances] = [make("div", "area"), make("div", "area")];
  const view = narrow
    ? make("div", "work-page", at(tree, 6, 6, 150, 158), at(list, 162, 6, 196, 158), at(classes, 6, 170, 150), at(detail, 52, 200, 260, 212), at(chances, 6, 416, 352, 67))
    : make("div", "work-page", at(tree, 7, 5, 96, 307), at(list, 107, 5, 100, 205), at(classes, 107, 214, 100), at(detail, 210, 5, 253, 235), at(chances, 106, 245, 357, 67));

  const recipesOf = (kind: number): readonly Recipe[] => craft.recipes.filter(([, , one, , fits]) => one === kind && fits.includes(hero));
  const line = (words: string, isOn: boolean, press: () => void, className = ""): HTMLButtonElement => {
    const one = make("button", `work-line ${className}`, words);
    Object.assign(one, { type: "button", ariaPressed: String(isOn) });
    one.addEventListener("click", press);
    return one;
  };
  const choose = (next: Recipe | undefined): void => { [recipe, placed, rates, asked] = [next, [0, 0, 0], "", ""]; draw(); };
  const chooseType = (next: number): void => { type = next; list.scrollTop = 0; choose(undefined); };
  classes.addEventListener("change", () => { hero = Number(classes.value); chooseType(recipesOf(type).length > 0 ? type : 0); });

  const drawTree = (): void => tree.replaceChildren(...GROUPS.flatMap(([name, types], index) => [
    line(name, index === group, () => { group = index; draw(); }, "head"),
    ...(index === group ? types.filter(([one]) => recipesOf(one).length > 0).map(([one, words]) => line(words, one === type, () => chooseType(one), "inner")) : []),
  ]));
  const drawList = (): void => list.replaceChildren(...(type ? recipesOf(type).map((one) => line(`${one[1]} (${one[3]})`, one === recipe, () => choose(one))) : [make("p", "soft", "Chọn loại đồ muốn chế.")]));

  const fits = (one: Recipe, index: number) => (thing: Owned): boolean => thing.template === one[5][index]![0] && thing.count >= one[5][index]![1] && mayUse(one[3], thing);
  const materials = (one: Recipe): readonly (Owned | undefined)[] =>
    one[5].map(([, count], index) => { const thing = bench.owned(placed[index]!); return thing && count > 0 && fits(one, index)(thing) ? thing : undefined; });
  const isFull = (one: Recipe, all: readonly (Owned | undefined)[]): boolean => one[5].every(([, count], index) => count === 0 || all[index]);

  const askRates = (one: Recipe, all: readonly (Owned | undefined)[]): void => {
    const key = JSON.stringify([one[0], ...all.map((thing) => [thing?.id ?? 0, thing?.color ?? 0])]);
    if (bench.busy || key === asked) return;
    [asked, rates] = [key, "Đang tính tỷ lệ..."];
    work.rates(one[0], all).then((answer) => answer, (error: unknown) => wordsOf(error)).then((answer) => { if (key === asked) { rates = answer; drawChances(one, all); } });
  };
  const drawChances = (one: Recipe | undefined, all: readonly (Owned | undefined)[]): void => {
    const words = typeof rates === "string"
      ? [at(make("p", "soft", rates || "Đặt đủ nguyên liệu để xem tỷ lệ."), 10, 32, 270)]
      : rates.map((rate, index) => { const [quality, name] = QUALITIES[index]!; const word = at(make("p", "work-rate", `${name} ${rate}%`), 10 + index * 68, 34, 66); word.dataset.quality = quality; return word; });
    const press = (): void => bench.run(async () => {
      await work.make(one![0], all);
      asked = "";
      bench.tell(`Chế tạo thành công ${one![1]}!`);
    });
    chances.replaceChildren(label("Tỷ lệ phẩm chất", 10, 8), ...words, at(bench.action("Chế", "main", one !== undefined && isFull(one, all) && typeof rates !== "string", press), narrow ? 292 : 294, 30, 52));
  };
  const drawDetail = (one: Recipe): readonly (Owned | undefined)[] => {
    const all = materials(one);
    const lacking = note(135, 97, 112);
    void Promise.all(one[5].map(async ([template, count]) => {
      if (count === 0) return [];
      const have = bagOf(session.things, (thing) => thing.template === template).reduce((sum, thing) => sum + thing.count, 0);
      const words = make("span", have >= count ? "" : "short", `${(await itemRow(false, template))?.[0] ?? template} ${have}/${count}`);
      return [words];
    })).then((lines) => lacking.replaceChildren(...lines.flat()));
    const set = (index: number, id: number): void => { placed = placed.map((old, at) => (at === index ? id : old)); draw(); };
    detail.replaceChildren(
      label("Vật phẩm", 8, 12), bench.place("Vật phẩm", sample(true, one[0]), 9, 34, (from) => bench.show(sample(true, one[0]), from)),
      at(make("p", "", one[1], make("br"), make("small", "soft", `Cấp ${one[3]}`)), 52, 35, 190),
      label("Nguyên liệu cần", 8, 77), lacking,
      ...one[5].flatMap(([template, count], index) => (count > 0 ? [bench.place("Cần", sample(false, template, ANY, count), PLACES[index]!, 97, (from) => bench.show(sample(false, template, ANY), from))] : [])),
      label("Đặt nguyên liệu", 8, 139),
      ...one[5].flatMap(([template, count], index) => (count > 0
        ? [bench.place("Nguyên liệu", all[index], PLACES[index]!, 159, (from) => bench.pick("Đặt nguyên liệu", bagOf(session.things, (thing) => thing.template === template && fits(one, index)(thing)), from, (thing) => set(index, thing?.id ?? 0), all[index] !== undefined))]
        : [])),
      note(135, 159, 112),
      at(bench.action("Tự đặt", "plain", true, () => {
        placed = bestFill(one, session.things).map((thing) => thing?.id ?? 0);
        if (!isFull(one, materials(one))) bench.tell("Không đủ nguyên liệu trong túi.");
        draw();
      }), narrow ? 150 : 10, narrow ? 164 : 200, 99));
    const levels = all.flatMap((thing) => (thing ? [levelOf(thing)] : []));
    if (levels.length > 1 && new Set(levels).size > 1) detail.append(at(make("p", "soft", "Cấp thấp nhất quyết định phẩm chất."), narrow ? 8 : 116, narrow ? 194 : 202, narrow ? 240 : 130));
    return all;
  };
  function draw(): void {
    drawTree();
    drawList();
    if (!recipe) {
      detail.replaceChildren(at(make("p", "soft", "Chọn món đồ muốn chế trong danh sách."), 12, 14, 220));
      return drawChances(undefined, []);
    }
    const all = drawDetail(recipe);
    if (isFull(recipe, all)) askRates(recipe, all);
    else [rates, asked] = ["", ""];
    drawChances(recipe, all);
  }
  return { view, draw };
}
