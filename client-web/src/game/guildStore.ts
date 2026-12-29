/** The store of a guild: places for the materials its people gave, thirty on a page. */
import type { Value } from "../net/channel.ts";
import { dict } from "./battle.ts";
import { ownedOf, thingsOf, type Things } from "./items.ts";
import type { Session } from "./session.ts";

export const [STORE_PAGES, ON_PAGE, FIRST] = [4, 30, 501];
/** Plain, rare and special materials, in the order of the costs of a building. */
const MATERIALS = [2026, 2027, 2039] as const;

export const storePlaces = (page: number): readonly number[] => Array.from({ length: ON_PAGE }, (_, index) => FIRST + page * ON_PAGE + index);
export const materialsIn = (things: Things): readonly number[] => MATERIALS.map((kind) => [...things.values()].filter(({ template }) => template === kind).reduce((sum, { count }) => sum + count, 0));

const without = (all: Things, id: number): Things => new Map([...all].filter(([other]) => other !== id));
const renewed = (all: Things, id: number, news: { readonly place?: number; readonly count?: number }): Things => {
  const one = all.get(id);
  return one ? new Map([...all, [id, { ...one, ...news }]]) : all;
};
/** What each message of the server does to the store. */
export const STORE_CHANGES: Readonly<Record<string, (all: Things, ...parts: readonly Value[]) => Things>> = {
  onAddGuildSlot: (all, value) => { const one = ownedOf(value!); return one.id > 0 ? new Map([...all, [one.id, one]]) : all; },
  onDelGuildSlot: (all, id) => without(all, Number(id)),
  onMoveGuildItem: (all, value) => { const { sId, tSid } = dict(value); return renewed(all, Number(sId), { place: Number(tSid) }); },
  onStackGuildItemInto: (all, value) => { const { sId, tId, tStackNum } = dict(value); return renewed(without(all, Number(sId)), Number(tId), { count: Number(tStackNum) }); },
  onStackGuildItem: (all, value) => { const { sId, sStackNum, tId, tStackNum } = dict(value); return renewed(renewed(all, Number(sId), { count: Number(sStackNum) }), Number(tId), { count: Number(tStackNum) }); },
  onUpGuildSlotStackNum: (all, value) => { const { id, value: left } = dict(value); return renewed(all, Number(id), { count: Number(left) }); },
};

export class GuildStore {
  things: Things = new Map();
  readonly changed = new Set<() => void>();
  constructor(private readonly session: Session) {
    for (const [call, change] of Object.entries(STORE_CHANGES)) session.listen(call, (...parts) => this.keep(change(this.things, ...parts)));
  }
  async load(): Promise<void> { this.keep(thingsOf(await this.session.askPlain("getInitGuildSlot"))); }
  move(from: number, to: number): void { this.session.sendOnly("moveGuildItem", from, to); }
  drop(thing: number): void { this.session.sendOnly("dropGuildItem", thing); }
  private keep(things: Things): void {
    this.things = things;
    for (const draw of this.changed) draw();
  }
}
