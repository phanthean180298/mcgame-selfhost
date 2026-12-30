/** Changing gear: the list of the original at the left, the chosen work at the right. The chosen piece stays when the work changes. */
import type { Owned } from "../game/items.ts";
import { bagOf, DIAMOND, diamondFor, gearOf, HOLES, isGem, levelOf, readyOf, soulProblem, soulStoneFor, soulWords, takingCost, type GuideName } from "../game/workshop.ts";
import { cyan, label, sample, type Bench, type Page } from "./bench.ts";
import { PURSES } from "../game/shop.ts";
import { itemRow, number } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { at, tick } from "./original.ts";
import { GEAR_SHAPE, GEAR_STARS, middle, starWork, toolsOf, worksPage } from "./workshopParts.ts";
import { refitWorks } from "./workshopRefit.ts";
import { sublimeWorks } from "./workshopSublime.ts";

const GEMS_LEFT = [176, 226.5, 276, 326.5, 376.5];
const WORKS = ["Đục lỗ", "Thăng cấp", "Chữ ký", "Đổi ng.tố", "Đổi l.hồn", "Đổi khóa", "Phân giải", "Đổi chất lượng", "Thăng tinh", "Khảm nạm", "Thăng Hoa T.Bị", "Đổi khắc chế"];

/** The original opens the window for wings from the server only. Here the list has a line for it. */
export function gearPage(bench: Bench, narrow: boolean, openWings: () => void): Page {
  const { craft, session, work } = bench;
  let gear = 0;
  let [diamond, soulStone] = [0, 0];
  let part = false;
  /** The holes belong to one piece as it was when they were read. */
  let holes: { readonly key: string; readonly all?: readonly number[] } = { key: "" };
  let gems: ReadonlyMap<number, number> = new Map();
  let marked = 0;
  const draw = (): void => page.draw();
  const guide = (name: GuideName): HTMLElement => bench.guide(name, 115, 75, 355, 100);
  const { chosenOf, thingPlace, binding } = toolsOf(bench, draw);
  const own = (): Owned | undefined => { const thing = bench.owned(gear); return thing && gearOf(session.things, craft).includes(thing) ? thing : undefined; };
  const choose = (id: number): void => { [gear, gems, marked, diamond, soulStone] = [id, new Map(), 0, 0, 0]; draw(); };
  const gearPlace = (piece: Owned | undefined, left: number, top: number): HTMLElement =>
    bench.place("Trang bị", piece, left, top, (from) => bench.pick("Trang bị", gearOf(session.things, craft), from, (one) => choose(one?.id ?? 0), piece !== undefined));

  const readHoles = (piece: Owned): readonly number[] | undefined => {
    const key = `${piece.id}`;
    if (holes.key === key) return holes.all;
    holes = { key };
    work.holes(piece.id).then((all) => { if (holes.key === key) { holes = { key, all }; draw(); } }, (error: unknown) => { if (holes.key === key) holes = { key: "" }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  function drawHole(piece: Owned | undefined): readonly HTMLElement[] {
    const all = piece && readHoles(piece);
    const drilled = all?.filter((one) => one >= 0).length ?? 0;
    const most = piece ? craft.gear[piece.template]![0] : HOLES;
    const isFit = (one: Owned): boolean => one.template === DIAMOND && (!all || levelOf(one) >= diamondFor(drilled));
    const thing = chosenOf(diamond, isFit) ?? (all && drilled < most ? readyOf(session.things, isFit) : undefined);
    const words = !all ? "" : drilled >= most ? `Số lỗ hiện tại: ${drilled}, số lỗ đã đạt giới hạn` : `Số lỗ hiện tại: ${drilled}, cần: Kim cương cấp ${diamondFor(drilled)} trở lên`;
    const missing = !piece ? "Hãy đặt trang bị vào ô." : !piece.bound ? "Chỉ có trang bị khóa mới có thể đục lỗ!" : !all ? "Đang xem số lỗ..." : drilled >= most ? "Số lỗ đã đạt giới hạn." : !thing ? `Hãy đặt Kim cương cấp ${diamondFor(drilled)} trở lên vào ô.` : undefined;
    const press = (): void => bench.run(async () => {
      await work.dig(piece!.id, thing!.id);
      holes = { key: "" };
      bench.tell("Đục lỗ thành công!");
    });
    return [
      guide("hole"), label("Trang bị gốc", 139, 217, 76), gearPlace(piece, 160, 255), label("Kim Cương tương ứng", 370, 217, 76), thingPlace("Kim Cương", thing, 389, 255, isFit, (id) => { diamond = id; }),
      middle(words, 293, "cyan"), bench.action("Đục", missing ?? true, 269, 351, 50, press)];
  }
  function drawGems(piece: Owned | undefined): readonly HTMLElement[] {
    const all = piece && readHoles(piece);
    const used = (id: number): number => [...gems.values()].filter((one) => one === id).length;
    const left = (hole: number) => (one: Owned): boolean => isGem(one, craft) && one.count > used(one.id) - (gems.get(hole) === one.id ? 1 : 0);
    const put = (hole: number, id: number): void => { gems = new Map([...gems].filter(([other]) => other !== hole).concat(id > 0 ? [[hole, id]] : [])); draw(); };
    const remove = (hole: number): void => {
      const gem = all![hole - 1]!;
      itemRow(false, gem).then((row) => bench.ask(`Xác định dùng ${number.format(Math.round((craft.gems[gem]?.[1] ?? 0) / 5))} vàng để tháo gỡ: ${row?.[0] ?? "bảo thạch"}?`, () => bench.run(async () => {
        holes = { key: `${piece!.id}`, all: await work.takeGem(piece!.id, hole) };
        marked = 0;
        bench.tell("Tháo gỡ bảo thạch thành công.");
      }))).catch((error: unknown) => bench.tell(wordsOf(error)));
    };
    const inside = (all ?? []).filter((one) => one > 0);
    /** Not in the original: Phan asked for it on 30 Dec 2026. */
    const removeAll = (): void => bench.ask(`Tháo hết ${inside.length} bảo thạch với tổng phí ${number.format(takingCost(inside, craft))} ${PURSES[session.pay.gold]!}?`, () => bench.run(async () => {
      holes = { key: `${piece!.id}`, all: await work.takeAllGems(piece!.id) };
      marked = 0;
      bench.tell(`Đã tháo ${inside.length} bảo thạch.`);
    }));
    const places = Array.from({ length: HOLES }, (_, index) => {
      const [hole, inside, x, y] = [index + 1, all?.[index] ?? -1, GEMS_LEFT[index % 5]!, index < 5 ? 257 : 306];
      if (inside > 0) {
        const one = bench.place(`Lỗ ${hole}`, sample(false, inside), x, y, () => { if (bench.isPutting) return; marked = marked === hole ? 0 : hole; draw(); });
        one.classList.toggle("marked", marked === hole);
        return one;
      }
      const one = inside < 0 ? bench.place(`Lỗ ${hole} chưa đục`, undefined, x, y)
        : bench.place(`Lỗ ${hole}`, bench.owned(gems.get(hole) ?? 0), x, y, (from) => bench.pick("Bảo thạch", bagOf(session.things, left(hole)), from, (gem) => put(hole, gem?.id ?? 0), gems.has(hole)), left(hole));
      one.classList.toggle("shut", inside < 0);
      return one;
    });
    const chosen = [...gems].filter(([, id]) => bench.owned(id));
    const press = (): void => binding(piece!, chosen.map(([, id]) => bench.owned(id)!), "Nếu khảm nạm bảo thạch đã khóa thì trang bị khảm nạm xong cũng sẽ khóa!", () => bench.run(async () => {
      const after = await work.setGems(piece!.id, new Map(chosen), all!);
      const done = after.filter((gem, index) => gem !== all![index]).length;
      [holes, gems] = [{ key: `${piece!.id}`, all: after }, new Map()];
      bench.tell(`Khảm nạm thành công ${done} bảo thạch!`);
    }));
    const missing = !piece ? "Hãy đặt trang bị vào ô." : !all ? "Đang xem số lỗ..." : all.every((one) => one < 0) ? "Trang bị chưa có lỗ. Hãy đục lỗ trước." : undefined;
    return [
      guide("gem"), label("Nếu khảm nạm bảo thạch đã khóa thì trang bị khảm nạm xong cũng sẽ khóa!", 120, 236, 360, "red middle"),
      label("Trang bị", 266, 176, 54), gearPlace(piece, 277, 204), label("B\nT", 137, 257, 19), ...places,
      bench.action("Khảm", missing ?? (chosen.length > 0 || "Hãy đặt bảo thạch vào lỗ trống."), 190, 351, 50, press), bench.action("Tháo", missing ?? ((marked > 0 && (all?.[marked - 1] ?? 0) > 0) || "Hãy bấm vào bảo thạch muốn tháo."), 260, 351, 50, () => remove(marked)),
      bench.action("Tháo hết", missing ?? (inside.length > 0 || "Trang bị không có bảo thạch nào."), 330, 351, 70, removeAll)];
  }
  const levels = new Map<number, number>();
  function drawSoul(piece: Owned | undefined): readonly HTMLElement[] {
    if (piece && !levels.has(piece.template)) itemRow(true, piece.template).then((row) => { levels.set(piece.template, row?.[3] ?? 0); draw(); }).catch((error: unknown) => bench.tell(wordsOf(error)));
    const level = piece && levels.get(piece.template);
    const wanted = level === undefined ? 0 : soulStoneFor(level);
    const isFit = (one: Owned): boolean => one.template === wanted;
    const thing = chosenOf(soulStone, isFit) ?? bagOf(session.things, isFit)[0];
    const [problem, stones] = [piece && soulProblem(piece, craft), part ? 2 : 1];
    const press = (): void => bench.run(async () => {
      const news = await work.soul(piece!.id, thing!.id, part);
      const words = soulWords(news.kind, news.amount);
      if (news.kept) bench.tell(news.better ? `Đổi linh hồn thành công thành: ${words}` : "Kết quả thấp hơn, thuộc tính linh hồn không đổi.");
      else bench.offer("Kết quả đổi thuộc tính linh hồn:", [make("p", "", words)], (yes) => work.keepSoul(yes), `Đổi linh hồn thành công thành: ${words}`);
    });
    const missing = !piece ? "Hãy đặt trang bị vào ô." : problem ?? (!thing || thing.count < stones ? `Cần ${stones} Linh Hồn Thạch trong một ô túi.` : undefined);
    const way = (words: string, half: boolean, top: number): HTMLElement => { const one = at(tick(words, part === half, () => { part = half; draw(); }), 160, top, 90, 22); one.classList.add("cyan"); return one; };
    return [
      guide("soul"), cyan("(Trang bị trác việt tím trở lên đã khóa)", 122, 209, 235), cyan("(Linh Hồn Thạch)", 367, 209, 108),
      label("Trang bị gốc", 139, 238, 76), gearPlace(piece, 162, 267), label("Ng.liệu cần", 261, 238, 76), bench.place("Nguyên liệu cần", wanted ? sample(false, wanted, 0, stones) : undefined, 277, 267),
      label("Đặt ng.liệu", 376, 238, 76), thingPlace("Linh Hồn Thạch", thing, 389, 267, isFit, (id) => { soulStone = id; }),
      way("Đổi hết", false, 303), way("Đổi 1 phần", true, 327),
      ...(piece && !problem ? [cyan(piece.soul ? soulWords(...piece.soul) : "", 262, 314, 218)] : []),
      bench.action("Đổi", missing ?? true, 269, 351, 50, press)];
  }

  const sublime = sublimeWorks(bench, draw, gearPlace, false);
  const page: Page = worksPage(bench, narrow, WORKS, { "Đục lỗ": drawHole, "Thăng tinh": starWork(bench, draw, "star", gearPlace, GEAR_STARS), "Khảm nạm": drawGems, "Đổi l.hồn": drawSoul, ...refitWorks(bench, draw, gearPlace), "Thăng Hoa T.Bị": sublime.raise, "Đổi khắc chế": sublime.turn }, own, GEAR_SHAPE, { "Cải tạo cánh": openWings });
  return page;
}
