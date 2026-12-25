/** Telling fortunes for soul gems: crystals buy a draw from the ball that is lit, and what is drawn waits in a tray of its own until it is kept or dissolved. */
import { dict, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import type { Session } from "./session.ts";

export const COSTS = [4000, 5000, 7000, 9000, 12000] as const;
export const [HIGH_DRAW, HIGH_GOLD, TRAY, LEAST_LEVEL] = [6, 200, 14, 80];
export type Drawn = ReadonlyMap<number, number>;
type Mode = "once" | "fast" | "high";

/** Place in the tray to gem. */
export const drawnOf = (self: Dict): Drawn => new Map(Object.entries(dict(self.tempSoulData)).map(([place, gem]) => [Number(place), Number(gem)] as const).filter(([, gem]) => gem > 0).sort(([one], [two]) => one - two));
/** The ball that is lit besides the first, which always is. */
export const litOf = (self: Dict): number => Math.max(1, numberOf(self, "crystalSid"));
export const isLit = (self: Dict, ball: number): boolean => ball === 1 || ball === litOf(self);
const trayWith = (self: Dict, news: Readonly<Record<number, number>>): Dict => ({ tempSoulData: { ...dict(self.tempSoulData), ...news } });

export async function draw(session: Session, ball: number, mode: Mode): Promise<readonly number[]> {
  const answer = await session.askFor(mode === "fast" ? "onPreySoulAll" : "onPreySoulSingle", "preySoul", ball, mode === "fast", mode === "high");
  const drawn = (mode === "fast" ? Object.values(dict(answer.data)).map((one) => dict(dict(one).sidObj)) : [dict(answer.sidObj)]).map((one) => [Number(one.index), Number(one.ii)] as const);
  session.learnSouls({ ...trayWith(session.self, Object.fromEntries(drawn)), crystalSid: answer.newIndex ?? 1, soulPnt: answer.point ?? 0 });
  return drawn.map(([, gem]) => gem);
}
function emptied(session: Session, places: readonly number[], kept: readonly Dict[]): Dict {
  const bag = dict(session.self.soulBagData);
  const put = Object.fromEntries(kept.map((gem) => [String(Number(gem.s)), gem]));
  return { ...trayWith(session.self, Object.fromEntries(places.map((place) => [place, 0]))), ...(kept.length ? { soulBagData: { ...bag, data: { ...dict(bag.data), ...put } } } : {}) };
}
const FULL = "Túi Mệnh Hồn đã đầy";
export async function keep(session: Session, place: number): Promise<void> {
  const answer = await session.askFor("onPutSoulToBag", "putSoulToBag", place);
  if (Number(answer.f) !== 1) throw new Error(FULL);
  session.learnSouls(emptied(session, [place], [dict(answer.soulData)]));
}
export async function keepAll(session: Session): Promise<number> {
  const all = Object.values(dict((await session.askFor("onPutAllSoulToBag", "putSoulToBag", -1, true)).data)).map(dict).filter((one) => Number(one.f) === 1);
  if (all.length === 0) throw new Error(FULL);
  session.learnSouls(emptied(session, all.map((one) => Number(one.index)), all.map((one) => dict(one.soulData))));
  return all.length;
}
const paid = ({ soulExp, chip }: Dict): Dict => ({ soulExp: soulExp ?? 0, soulChip: chip ?? 0 });
export async function dissolveDrawn(session: Session, place: number): Promise<void> {
  const answer = await session.askFor("onTransformExpInPanel", "transformExpInPanel", place, false);
  session.learnSouls({ ...emptied(session, [place], []), ...paid(answer) });
}
export async function dissolveAllDrawn(session: Session, upTo: number): Promise<number> {
  const answer = await session.askFor("onTransAllExpInPanel", "transformExpInPanel", upTo, true);
  const places = Object.keys(dict(answer.data)).map(Number);
  session.learnSouls({ ...emptied(session, places, []), ...paid(answer) });
  return places.length;
}
/** Buys a gem for shards. */
export async function exchange(session: Session, gem: number): Promise<void> {
  const answer = await session.ask("exchangeSoul", gem);
  if (Number(answer.type) === 2) throw new Error("Túi Mệnh Hồn đã đầy, không thể đổi");
  if (Number(answer.type) !== 1) throw new Error("Không đủ Mảnh Vỡ Mệnh Hồn");
  session.learnSouls({ ...emptied(session, [], [dict(answer.soulData)]), soulChip: answer.chip ?? 0 });
}
