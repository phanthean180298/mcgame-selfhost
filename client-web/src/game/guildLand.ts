/** The land of a guild, by the rules of the original: places for buildings, what stands there, what may be built or raised, and which skills the academy has opened. */
import type { Value } from "../net/channel.ts";
import { dict, listOf } from "./battle.ts";
import type { Someone } from "./people.ts";
import type { Session } from "./session.ts";

export interface Kind {
  readonly id: number; readonly name: string; readonly family: string; readonly level: number; readonly group: number; readonly look: string; readonly picture: string; readonly words: string;
  /** Money, experience, plain, rare and special materials. */
  readonly costs: readonly number[]; readonly care: number; readonly gains: readonly (readonly [prop: number, amount: number])[]; readonly needs: readonly number[];
}
export interface GuildSkill { readonly name: string; readonly picture: string; readonly steps: readonly (readonly [id: number, exp: number, money: number])[] }
export interface LandData { readonly kinds: Readonly<Record<string, Kind>>; readonly builders: Readonly<Record<string, number>>; readonly skills: readonly GuildSkill[] }
/** One place on the land. An empty one has no number of a building, and stands lower than the people. */
export interface Site { readonly place: number; readonly building: number; readonly kind: number; readonly next: number; readonly group: number; readonly x: number; readonly y: number; readonly dir: number }

export const COSTS = ["Tiền vàng bang hội", "Kinh nghiệm bang hội", "Nguyên liệu thường bang hội", "Vật liệu bang hội hiếm", "Vật liệu bang hội đặc biệt"] as const;
export const GAINS: Readonly<Record<number, string>> = { 1: "Giới hạn thành viên", 2: "Giới hạn tiền vàng", 3: "Tiêu hao ngày", 4: "Cấp độ công trình", 5: "Kho bang", 6: "Sản xuất mỗi ngày" };
/** What stands while the first level is being built. */
export const IN_WORK = 10;
const [NEW, RAISED] = [2, 1];
const EMPTY = 1;
/** The builder with tools in hand, and at rest. */
const [AT_WORK, AT_REST] = ["2060090000101", "2060090000100"];
export const MAP = 49;
export const SITE = "site";

const count = (value: Value | undefined): number => Number(value ?? 0) || 0;
export function siteOf(value: Value | undefined): Site {
  const about = dict(value);
  const isBuilt = about.extendId !== undefined;
  return {
    place: count(isBuilt ? about.extendId : about.id), building: isBuilt ? count(about.id) : 0, kind: count(about.tid) || EMPTY, next: count(about.buildState),
    group: count(about.buildType), x: count(about.posX), y: count(about.posY), dir: count(about.posDir),
  };
}
/** Buildings of the first level for an empty place. */
export const firstKinds = ({ kinds }: LandData, group: number): readonly Kind[] => Object.values(kinds).filter((kind) => kind.level === 1 && kind.group === (group || 1));
export function nextKind({ kinds }: LandData, own: number): Kind | undefined {
  const now = kinds[own];
  return now && Object.values(kinds).find(({ family, level }) => family === now.family && level === now.level + 1);
}
export interface CostLine { readonly name: string; readonly has: number; readonly needs: number }
/** What the next step asks for, beside what the guild has. */
export const costLines = ({ costs }: Kind, has: readonly number[]): readonly CostLine[] => COSTS.map((name, at) => ({ name, has: has[at] ?? 0, needs: costs[at] ?? 0 })).filter(({ needs }) => needs > 0);
export const isPaid = (all: readonly CostLine[]): boolean => all.every(({ has, needs }) => has >= needs);

export interface SkillRow { readonly skill: GuildSkill; /** 0 while nothing is open. */ readonly level: number }
/** The server names the last opened level of each skill. */
export function skillRows({ skills }: LandData, opened: Value | undefined): readonly SkillRow[] {
  const ids = new Set(Object.keys(dict(opened)).map(Number));
  return skills.map((skill) => ({ skill, level: skill.steps.findLastIndex(([id]) => ids.has(id)) + 1 }));
}

const POINTS: Readonly<Record<number, string>> = { 1: "điểm quyên góp", 2: "điểm cống hiến" };
const FUNDS: Readonly<Record<number, string>> = { 3: "tiền bang", 4: "kinh nghiệm bang" };
/** What the original writes in the chat when points or funds change. */
export function newsOf(value: Value | undefined): string | undefined {
  const { name, type, num } = dict(value);
  const [change, points, funds] = [count(num), POINTS[count(type)], FUNDS[count(type)]];
  const what = points ?? funds;
  if (!what || change === 0) return undefined;
  return `${points ? String(name ?? "") : "Bang hội"} ${change > 0 ? "nhận" : "mất"} ${Math.abs(change)} ${what}`;
}

export interface LandEvents {
  /** Draws a place anew, whatever stood there. */
  show(one: Someone): void;
  hide(id: string): void;
  dress(id: string, look: string): void;
  has(id: string): boolean;
  /** A line for the chat. */
  say(words: string): void;
}

/** Keeps the places of the map of the guild as the server tells them. */
export class GuildLand {
  private sites: ReadonlyMap<number, Site> = new Map();
  /** Builders at work. The people of the map may come after this news. */
  private working: ReadonlySet<number> = new Set();
  constructor(private readonly session: Session, private readonly events: LandEvents, private readonly data: () => Promise<LandData>, private readonly fail: (error: unknown) => void) {
    session.listen("onCreateGuildBuildings", (rows) => this.fresh(listOf(rows).map(siteOf)));
    session.listen("onCreateBuild", (row) => this.put(siteOf(row)));
    session.listen("reloadBuild", (row) => this.put(siteOf(row)));
    session.listen("onCancelUpgrade", (value) => { const site = this.siteWith(count(dict(value).bid)); if (site) this.keep({ ...site, next: 0 }); });
    session.listen("setBuildNpcState", (value) => { const { state, eid } = dict(value); this.employ(count(eid), count(state) > 0); });
    session.listen("onCreateNpcs", () => queueMicrotask(() => this.dressAll()));
    for (const call of ["onUpdatePerNumProp", "onUpdateGuildNumProp"]) session.listen(call, (value) => { const words = newsOf(value); if (words) events.say(words); });
    session.listen("onConstructionSuccess", (value) => this.data().then(({ kinds }) => events.say(`Chúc mừng bang của bạn đã xây dựng thành công: ${kinds[count(dict(value).bid)]?.name ?? ""}`)).catch(fail));
    session.listen("onGuildSkillDeveloped", (value) => this.data().then(({ skills }) => {
      const id = count(dict(value).sid);
      const skill = skills.find(({ steps }) => steps.some(([step]) => step === id));
      if (skill) events.say(`Đã mở kỹ năng bang hội [${skill.name}] cấp ${skill.steps.findIndex(([step]) => step === id) + 1}`);
    }).catch(fail));
  }
  siteAt(place: number): Site | undefined { return this.sites.get(place); }
  siteWith(building: number): Site | undefined { return building > 0 ? [...this.sites.values()].find((site) => site.building === building) : undefined; }

  /** The server answers these with news, or with a note when it refuses. */
  build(site: Site, kind: number): void { this.session.sendOnly("constructBuild", site.building || site.place, kind, site.building ? RAISED : NEW, MAP); }
  finish(site: Site): void { this.session.sendOnly(site.kind === IN_WORK ? "finishCreate" : "finishUpgrade", site.building); }
  giveUp(site: Site): void { this.session.sendOnly("resetConstruction", site.building); }
  open(guild: number, skill: number): void { this.session.sendOnly("developSkill", { gid: guild, sid: skill }); }

  private fresh(all: readonly Site[]): void {
    for (const place of this.sites.keys()) this.events.hide(`${SITE}${place}`);
    this.sites = new Map(all.map((site) => [site.place, site]));
    this.working = new Set(all.filter(({ kind, next }) => kind === IN_WORK || next > 0).map(({ place }) => place));
    for (const site of all) this.draw(site);
    this.dressAll();
  }
  /** News about a building also come to people of the guild who are elsewhere. */
  private put(site: Site): void {
    const isHere = this.events.has(`${SITE}${site.place}`);
    this.keep({ ...site, group: site.group || (this.sites.get(site.place)?.group ?? 0) });
    if (isHere) this.draw(site);
  }
  private keep(site: Site): void { this.sites = new Map([...this.sites, [site.place, site]]); }
  private draw(site: Site): void {
    this.data().then(({ kinds }) => {
      const kind = kinds[site.kind];
      if (!kind || this.sites.get(site.place)?.kind !== site.kind) return;
      const id = `${SITE}${site.place}`;
      this.events.hide(id);
      this.events.show({ id, name: kind.name, look: kind.look, x: site.x, y: site.y, dir: site.dir, still: site.building > 0 ? "house" : "ground" });
    }).catch(this.fail);
  }
  private employ(place: number, isOn: boolean): void {
    this.working = new Set([...this.working].filter((one) => one !== place).concat(isOn ? [place] : []));
    this.dressAll();
  }
  private dressAll(): void {
    this.data().then(({ builders }) => { for (const [place, npc] of Object.entries(builders)) this.events.dress(`npc${npc}`, this.working.has(Number(place)) ? AT_WORK : AT_REST); }).catch(this.fail);
  }
}
