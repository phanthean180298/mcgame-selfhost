/** "H.Đổi P.Văn": all runes of the first level in a tree with how many of each the pieces make, and the bag of the pieces (RuneChipBag). */
import { chipItem } from "./decoThings.ts";
import { heading, Places, type Host, type Page, well } from "./decoParts.ts";
import { line, press } from "./exact.ts";
import { QUALITIES } from "./itemView.ts";
import { Tree, type Twig } from "./tree.ts";
import { BAGS } from "./decoVessel.ts";

const QUALITY_NAMES = ["Phù văn trắng", "Phù văn lục", "Phù văn lam", "Phù văn tím", "Phù văn cam"] as const;

export class ChipsPage implements Page {
  private readonly tree = new Tree("Phù văn", [15, 10, 299, 300], () => undefined);
  private readonly bag = new Places({ columns: 5, rows: 5, across: 38, down: 40, size: 34 });

  private twigs({ data, calls }: Host): readonly Twig[] {
    const have = new Map<number, number>();
    for (const { id, count } of calls.chips) have.set(id, (have.get(id) ?? 0) + count);
    const all = Object.entries(data.chips).flatMap(([id, { rune, count }]) => { const row = data.runes[rune]; return row ? [{ id, name: row[0], kind: row[1], quality: row[2], ready: Math.floor((have.get(Number(id)) ?? 0) / count) }] : []; });
    const noted = (ready: number): { readonly note?: string } => (ready > 0 ? { note: `(${ready})` } : {});
    const sum = (some: typeof all): number => some.reduce((total, { ready }) => total + ready, 0);
    return BAGS.map((words, kind) => {
      const own = all.filter((one) => one.kind === kind + 1);
      const kids = QUALITY_NAMES.flatMap((name, index) => {
        const some = own.filter(({ quality }) => quality === index + 1);
        return some.length === 0 ? [] : [{ id: `${kind}-${index}`, words: name, quality: QUALITIES[index]!, ...noted(sum(some)), kids: some.map((one) => ({ id: one.id, words: one.name, quality: QUALITIES[index]!, ...noted(one.ready) })) }];
      });
      return { id: String(kind), words, ...noted(sum(own)), kids };
    });
  }
  draw(host: Host): readonly HTMLElement[] {
    const { data, calls } = host;
    this.tree.fill(this.twigs(host));
    return [
      well([5, 8, 320, 310]), this.tree.element, well([331, 8, 215, 310]), ...heading("Mảnh Vỡ Phù Văn", [331, 14, 215], { wide: 200, edge: 10 }), line("Mảnh vỡ có thể đổi 1 Phù văn cấp 1 tương ứng", [336, 38, 206, 18]),
      ...this.bag.draw(host, 341, 60, [364, 294, 149, 20], calls.chips, ({ id, count }) => chipItem(data, id, count)), Object.assign(press("Đổi tất cả", [409.5, 266, 70, 23], "plain", () => host.act(async () => { await calls.exchange(); await calls.loadRunes(); })), { disabled: host.isBusy }),
    ];
  }
}
