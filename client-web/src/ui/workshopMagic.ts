/** Magic weapons, with the list of the original: level, dismantling, repair, refining, skills, moving and rolling numbers, and rank 8. */
import type { Bonus, Owned } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import { bagOf } from "../game/workshop.ts";
import { BAGS, chargeOf, levelProblem, MagicWorkshop, magicOf, moveCost, moveProblem, numbersOf, rankOf, refund, RESET, resetProblem, spiritFor, Stone, topOf, type Kind } from "../game/workshopMagic.ts";
import { choiceInput } from "./ask.ts";
import { label, numbers, type Bench, type Page } from "./bench.ts";
import { itemRow, number, skillRow } from "./data.ts";
import { wordsOf } from "./dom.ts";
import { at } from "./original.ts";
import { middle, toolsOf, worksPage, type Draw } from "./workshopParts.ts";
import { refineWork } from "./workshopRefine.ts";

const WORKS = ["Thăng cấp", "Phân giải", "Sửa chữa", "Tẩy luyện thần khí", "Tái thiết kỹ năng", "Chuyển thuộc tính", "Tái lập thuộc tính", "Tăng Vòng Thần Khí"];
type Skills = readonly (readonly [place: number, skill: number, name: string])[];

export function magicPage(bench: Bench, narrow: boolean): Page {
  const { craft, session } = bench;
  const magic = new MagicWorkshop(bench.work, session);
  let [weapon, target, stone, bag, place] = [0, 0, 0, 0, 0];
  let rolled: { readonly weapon: number; readonly news: readonly Bonus[] } | undefined;
  let known: { readonly weapon: number; readonly all?: Skills } = { weapon: 0 };
  const draw = (): void => page.draw();
  const { chosenOf, thingPlace } = toolsOf(bench, draw);
  const own = (): Owned | undefined => magicOf(session.things, craft, "any").find(({ id }) => id === weapon);
  const only = (thing: Owned | undefined, kind: Kind): Owned | undefined => (thing && magicOf(session.things, craft, kind).includes(thing) ? thing : undefined);
  const weaponPlace = (kind: Kind, thing: Owned | undefined, left: number, top: number, set = (id: number): void => { [weapon, place, rolled] = [id, 0, undefined]; }): HTMLElement =>
    bench.place("Thần khí", thing, left, top, (from) => bench.pick("Thần khí", magicOf(session.things, craft, kind), from, (one) => { set(one?.id ?? 0); draw(); }, thing !== undefined));
  const isStone = (template: number) => (one: Owned): boolean => one.template === template;
  const pile = (template: number): Owned | undefined => chosenOf(stone, isStone(template)) ?? [...bagOf(session.things, isStone(template))].sort((one, two) => two.count - one.count)[0];
  const stonePlace = (name: string, template: number, left: number, top: number): HTMLElement => thingPlace(name, pile(template), left, top, isStone(template), (id) => { stone = id; });
  const spirit = (): number => numberOf(session.self, "spirituality");
  const spiritWords = (cost: number, top: number): HTMLElement => middle(`Thần tu: ${number.format(spirit())} · Điểm thần tu cần: ${number.format(cost)}`, top, spirit() < cost ? "short" : "soft");
  const short = (count: number, template: number): string | undefined => ((pile(template)?.count ?? 0) < count ? `Cần ${count} viên trong một ô túi.` : undefined);
  const rankWords = (thing: Owned): string => {
    const row = craft.magic[thing.template]!;
    const [life, speed] = numbersOf(thing);
    return `Vòng ${rankOf(life, row[2])} (HP) · Vòng ${rankOf(speed, row[3])} (tốc độ)`;
  };

  const drawLevel: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const cost = piece ? spiritFor(piece.stars) : 0;
    const problem = piece ? levelProblem(piece) : "Đặt thần khí chính đã khóa vào ô.";
    return [
      bench.guide("magicLevel", 144, 10), middle(problem ?? `Cấp ${piece!.stars} lên cấp ${piece!.stars + 1}. ${rankWords(piece!)}`, 100, problem ? "short" : ""),
      label("Trang bị thăng", 137, 147, 94), weaponPlace("main", piece, 167, 173), middle("(Thần khí phải khóa)", 213, "soft"), spiritWords(cost, 250),
      at(bench.action("Thăng", "main", !problem && spirit() >= cost, () => bench.run(async () => { bench.tell(`Thăng cấp thần khí thành công lên cấp ${await magic.raise(piece!.id)}!`); })), 151, 284, 66)];
  };
  const drawApart: Draw = (piece) => {
    const isBag = (one: Owned): boolean => BAGS.has(one.template);
    const bags = chosenOf(bag, isBag);
    const press = (thing: Owned, words: string, bagged: boolean) => (): void => bench.askSecond(words, "Phân giải", (second) => bench.run(async () => {
      const [template, count] = await magic.dismantle(thing.id, bagged, second);
      [weapon, bag] = bagged ? [weapon, 0] : [0, bag];
      bench.tell(`Phân giải thành công, nhận ${count} ${(await itemRow(false, template))?.[0] ?? "viên đá"}!`);
    }));
    const isMain = only(piece, "main") !== undefined;
    const gives = !piece ? "Phân giải xong thần khí sẽ mất." : isMain ? `Nhận ${number.format(refund(piece.stars))} điểm thần tu và 1 Thâm Lam Tinh hoặc Thâm Hồng Tinh.` : "Nhận 1 Thâm Lam Tinh.";
    return [
      bench.guide("magicApart", 144, 10), middle(gives, 70), label("Trang bị gốc", 55, 107, 94), weaponPlace("any", piece, 85, 130),
      at(bench.action("Giải", "main", piece !== undefined, press(piece!, "Xác nhận phân giải trang bị này? Thần khí sẽ mất.", false)), 238, 136, 60),
      middle("Phân giải túi thần khí phụ", 192, "warm"), middle("Mỗi túi cho 1 Thâm Lam Tinh, giải hết cả ô.", 209, "soft"), thingPlace("Túi thần khí phụ", bags, 85, 236, isBag, (id) => { bag = id; }),
      at(bench.action("Giải", "main", bags !== undefined, press(bags!, `Phân giải cả ${bags?.count ?? 0} túi trong ô này?`, true)), 238, 242, 60)];
  };
  const drawRepair: Draw = (piece) => [
    bench.guide("magicRepair", 144, 10), middle(piece ? short(1, Stone.repair) ?? "Mỗi lần sửa tốn 1 Thâm Lam Tinh." : "Đặt thần khí cần sửa vào ô.", 100),
    label("Thần khí sửa", 55, 152, 94), weaponPlace("any", piece, 85, 178), label("Thâm Lam Tinh", 218, 152, 94), stonePlace("Thâm Lam Tinh", Stone.repair, 248, 178),
    at(bench.action("Sửa", "main", piece !== undefined && !short(1, Stone.repair), () => bench.run(async () => { await magic.repair(piece!.id, pile(Stone.repair)!.id); bench.tell("Sửa thần khí thành công!"); })), 155, 284, 60)];

  const readSkills = (piece: Owned): Skills | undefined => {
    if (known.weapon === piece.id) return known.all;
    known = { weapon: piece.id };
    magic.skills(piece.id).then((all) => Promise.all(all.map(async ([at_, skill]) => [at_, skill, (await skillRow(skill))?.[0] ?? `Kỹ năng ${skill}`] as const)))
      .then((all) => { if (known.weapon === piece.id) { known = { weapon: piece.id, all }; draw(); } }, (error: unknown) => { known = { weapon: 0 }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  const drawSkill: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const all = piece && readSkills(piece);
    const now = all?.find(([one]) => one === place) ?? all?.[0];
    const problem = !piece ? "Đặt thần khí chính vào ô." : !all ? "Đang xem kỹ năng..." : !now ? "Thần khí này chưa có kỹ năng trưởng thành." : short(1, Stone.skill);
    const choice = choiceInput("Kỹ năng tái thiết", (all ?? []).map(([one, , name]) => [String(one), name]));
    choice.className = "work-class";
    if (now) choice.value = String(now[0]);
    choice.addEventListener("change", () => { place = Number(choice.value); });
    const press = (): void => bench.ask(`Xác nhận tái thiết lập kỹ năng thần khí: ${(all?.find(([one]) => one === Number(choice.value)) ?? now!)[2]}?`, "Tái thiết", () => bench.run(async () => {
      const skill = await magic.rollSkill(piece!.id, pile(Stone.skill)!.id, Number(choice.value));
      known = { weapon: 0 };
      bench.tell(`Tái thiết lập kỹ năng thần khí thành công, nhận được kỹ năng: ${(await skillRow(skill))?.[0] ?? skill}`);
    }));
    return [
      bench.guide("magicSkill", 144, 10), middle(problem ?? "Kỹ năng đã chọn sẽ mất, nhận ngẫu nhiên một kỹ năng mới cấp 1.", 100, problem ? "short" : ""),
      label("Thần khí", 55, 152, 94), weaponPlace("main", piece, 85, 178), label("Thâm Hồng Tinh", 218, 152, 94), stonePlace("Thâm Hồng Tinh", Stone.skill, 248, 178),
      label("Kỹ năng tái thiết", 40, 240, 100), ...(now ? [at(choice, 150, 235, 170)] : []), at(bench.action("T.thiết", "main", !problem, press), 151, 284, 66)];
  };
  const drawMove: Draw = (chosen) => {
    const from = only(chosen, "main");
    const to = only(bench.owned(target), "main");
    const cost = from ? moveCost(from.stars) : 0;
    const problem = !from || !to ? "Đặt hai thần khí chính cùng loại vào hai ô." : moveProblem(from, to) ?? short(1, Stone.move);
    const press = (): void => bench.askSecond("Sau khi chuyển thuộc tính thì thần khí bên trái sẽ mất, thần khí bên phải sẽ khóa, xác nhận tiến hành chuyển thuộc tính thần khí?", "Chuyển", (second) => bench.run(async () => {
      await magic.move(from!.id, to!.id, pile(Stone.move)!.id, second);
      [weapon, target] = [target, 0];
      bench.tell("Hoán chuyển thành công");
    }));
    return [
      bench.guide("magicMove", 144, 10), middle(problem ?? "Thần khí bên trái sẽ mất, thần khí bên phải nhận hai thuộc tính của nó.", 100, problem ? "short" : "warm"),
      label("Thần khí gốc", 38, 152, 94), weaponPlace("main", from, 68, 178), label("H.T.Thạch", 137, 152, 94), stonePlace("Hoán Thần Thạch", Stone.move, 167, 178),
      label("Thần khí mục tiêu", 232, 152, 104), weaponPlace("main", to, 267, 178, (id) => { target = id; }), spiritWords(cost, 244),
      at(bench.action("Chuyển", "main", !problem && spirit() >= cost, press), 149, 284, 70)];
  };
  const drawNumbers: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const problem = !piece ? "Đặt thần khí chính vào ô." : resetProblem(piece) ?? short(RESET.stones, Stone.reset);
    if (piece && rolled?.weapon === piece.id) {
      const { news } = rolled;
      return [
        bench.guide("magicReset", 144, 10), middle("Kết quả khôi phục thuộc tính", 70), weaponPlace("main", piece, 167, 100), numbers("Hiện tại", piece.bonuses, 60, 150), numbers("Mới", news, 210, 150),
        at(bench.action("Áp dụng", "main", true, () => bench.run(async () => { rolled = undefined; await magic.keepNumbers(); bench.tell("Đã áp dụng thuộc tính mới."); })), 85, 264, 90),
        at(bench.action("Hủy", "plain", true, () => { rolled = undefined; draw(); }), 190, 264, 90)];
    }
    return [
      bench.guide("magicReset", 144, 10), middle(problem ?? rankWords(piece!), 60, problem ? "short" : ""), ...(piece ? [numbers("Hiện tại", piece.bonuses, 60, 86), numbers("Cao nhất", topOf(craft.magic[piece.template]!), 210, 86)] : []),
      label("Thần khí", 85, 152, 94), weaponPlace("main", piece, 115, 178), label("Tinh Hồn Thạch", 178, 152, 94), stonePlace("Tinh Hồn Thạch", Stone.reset, 208, 178),
      middle(`Số Tinh Hồn Thạch cần: ${RESET.stones}`, 226, "soft"), spiritWords(RESET.spirit, 246),
      at(bench.action("Tái lập", "main", !problem && spirit() >= RESET.spirit, () => bench.run(async () => { rolled = { weapon: piece!.id, news: await magic.rollNumbers(piece!.id, pile(Stone.reset)!.id) }; })), 151, 284, 66)];
  };
  const drawRank: Draw = (chosen) => {
    const piece = only(chosen, "main");
    const charge = piece && chargeOf(piece, craft);
    const next = typeof charge === "object" ? charge : undefined;
    const [life, speed] = piece ? numbersOf(piece) : [0, 0];
    const problem = !piece ? "Đặt thần khí chính vào ô." : typeof charge === "string" ? charge : short(next![2], Stone.rank);
    return [
      bench.guide("magicRank", 144, 10), middle(problem ?? rankWords(piece!), 60, problem ? "short" : ""), label("Thần khí", 85, 88, 94), weaponPlace("main", piece, 115, 112),
      label("Pha Lê Thần Giới", 173, 88, 104), stonePlace("Pha Lê Thần Giới", Stone.rank, 208, 112),
      ...(next ? [numbers("Thuộc tính", [[1, life], [11, speed]], 60, 156), numbers("Thuộc tính sau", [[1, next[0]], [11, Math.max(speed, next[1])]], 210, 156), middle(`Số Pha Lê Thần Giới cần: ${next[2]} · Tỉ lệ thành công: ${next[4]}%`, 218), spiritWords(next[3], 240)]
        : [middle("Điều kiện: thần khí chính vòng 7, cấp 20, đã khóa, thuộc tính đạt tối đa.", 170, "soft")]),
      at(bench.action("Bổ sung", "main", next !== undefined && !problem && spirit() >= next[3], () => bench.run(async () => { bench.tell(await magic.charge(piece!.id, pile(Stone.rank)!.id)); })), 147, 284, 74)];
  };
  const refine = refineWork(bench, magic, draw, (thing, left, top) => weaponPlace("sub", thing, left, top));
  const page: Page = worksPage(bench, narrow, WORKS, {
    "Thăng cấp": drawLevel, "Phân giải": drawApart, "Sửa chữa": drawRepair, "Tẩy luyện thần khí": (piece) => refine(only(piece, "sub")), "Tái thiết kỹ năng": drawSkill,
    "Chuyển thuộc tính": drawMove, "Tái lập thuộc tính": drawNumbers, "Tăng Vòng Thần Khí": drawRank,
  }, own);
  return page;
}
