/** Refining a second magic weapon: three lines that are opened one after the other, locked, and rolled again. */
import type { Owned } from "../game/items.ts";
import { numberOf } from "../game/hero.ts";
import { bagOf } from "../game/workshop.ts";
import { LINES, lockAt, OPEN_COST, refineProblem, refineStones, Stone, type Lines, type MagicWorkshop } from "../game/workshopMagic.ts";
import { BatchRefine } from "./batchRefine.ts";
import { label, type Bench } from "./bench.ts";
import { make, wordsOf } from "./dom.ts";
import { at, tick } from "./original.ts";
import { AUTO_BUY, AUTO_BUY_TIP, DROPS_BATCH, NO_STONES, ONE_OPEN, ONLY_VIP, refinedLine, SURE_KEEP } from "./refineLines.ts";
import { type Draw, type GearPlace } from "./workshopParts.ts";

const [OLD_TOP, NEW_TOPS] = [175, [261, 285, 311]];
const NONE = Array.from({ length: LINES }, () => false);

export function refineWork(bench: Bench, magic: MagicWorkshop, draw: () => void, weaponPlace: GearPlace): Draw {
  let known: { readonly weapon: number; readonly now?: Lines } = { weapon: 0 };
  let news: Lines | undefined;
  let locks: readonly boolean[] = NONE;
  let buys = false;
  const read = (piece: Owned): Lines | undefined => {
    if (known.weapon === piece.id) return known.now;
    known = { weapon: piece.id };
    [news, locks] = [undefined, NONE];
    magic.lines(piece.id).then((now) => { if (known.weapon === piece.id) { known = { weapon: piece.id, now }; draw(); } }, (error: unknown) => { known = { weapon: 0 }; bench.tell(wordsOf(error)); });
    return undefined;
  };
  const keep = (piece: Owned, option: number, chosen: Lines): void => bench.run(async () => {
    await magic.keepLines(option);
    [known, news] = [{ weapon: piece.id, now: chosen }, undefined];
    bench.tell("Đã lưu thuộc tính mới.");
  });
  const stonesLeft = (): number => bagOf(bench.session.things, (one) => one.template === Stone.refine).reduce((sum, { count }) => sum + count, 0);
  const batch = new BatchRefine(bench, magic, stonesLeft, {
    pending: () => news !== undefined,
    drop: () => { news = undefined; draw(); },
    kept: (weapon, now) => { if (known.weapon === weapon) { [known, news] = [{ weapon, now }, undefined]; draw(); } },
  });

  return (piece) => {
    const problem = piece ? refineProblem(piece, bench.craft) : "Đặt thần khí phụ vào";
    const now = piece && !problem ? read(piece) : undefined;
    const have = stonesLeft();
    const stones = now ? refineStones(now, locks) : 0;
    const sent = locks.map((lock, index) => lock || !now?.[index]);
    const box = (inside: HTMLElement | undefined, top: number): HTMLElement => at(make("div", "field work-line-box", ...(inside ? [inside] : [])), 204, top, 220, 20);
    const line = (index: number): readonly HTMLElement[] => {
      const [old, fresh, top] = [now?.[index], news?.[index], OLD_TOP + index * 24];
      const open = (): void => bench.ask(`Cần ${OPEN_COST} vàng để kích hoạt chức năng này, xác nhận kích hoạt？`, "Đồng ý", () => bench.run(async () => { await magic.open(piece!.id, index); known = { weapon: 0 }; }));
      const side = !now ? [] : old ? [at(tick("Khóa", locks[index]!, () => { const next = lockAt(now, locks, index); if (!next) return bench.tell(ONE_OPEN); [locks, news] = [next, undefined]; draw(); }), 428, top, 52, 20)]
        : [bench.action("Kích hoạt", index === 0 || Boolean(now[index - 1]) || "Cần kích hoạt 1 dòng thuộc tính", 428, top, 45, open)];
      return [box(old && refinedLine(old, true), top), ...side, box(fresh && refinedLine(fresh, true), NEW_TOPS[index]!)];
    };
    const roll = (): void => {
      const go = (): void => bench.run(async () => { news = await magic.refine(piece!.id, sent, buys); batch.drop(); });
      if (batch.pending(piece!.id)) bench.ask(DROPS_BATCH, "Đồng ý", go);
      else go();
    };
    const lacks = problem ?? (now ? undefined : "Đang xem thuộc tính...");
    const buy = at(tick(AUTO_BUY, buys, () => { buys = !buys; draw(); }), 114, 351, 104, 26);
    buy.classList.add("white", "small");
    buy.title = AUTO_BUY_TIP;
    return [
      bench.guide("magicRefine", 115, 70, 355, 100), label("Th.Tính Gốc", 113, 176, 80, "light"), weaponPlace(piece, 117, 210), ...Array.from({ length: LINES }, (_, index) => line(index)).flat(), label("Thuộc tính mới", 113, 266, 87, "light"),
      label(`Đá Tẩy Luyện:${have}`, 137, 332), label(now ? `Cần ${stones} Đá Tẩy Luyện` : "", 270, 332), buy,
      bench.action("Lưu", news !== undefined || "Không có thuộc tính lưu lại", 221, 354, 40, () => bench.ask(SURE_KEEP, "Đồng ý", () => keep(piece!, 0, news!))),
      bench.action("Tẩy", lacks ?? (stones === 0 ? "Không có thuộc tính để tẩy luyện" : buys || have >= stones || NO_STONES), 306, 354, 40, roll),
      bench.action("Tẩy H.Loạt", numberOf(bench.session.self, "pmLevel") > 0 ? lacks ?? true : ONLY_VIP, 395, 354, 70, () => batch.show(piece!, now!))];
  };
}
