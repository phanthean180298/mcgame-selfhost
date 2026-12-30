/** The map: ground picture, scenery, people and the camera. PixiJS draws all of it on the graphics card. */
import { Application, Assets, Container, Sprite, Texture, UPDATE_PRIORITY } from "pixi.js";
import { whileHidden } from "../clock.ts";
import type { WornTitles } from "../game/titles.ts";
import type { MapEvents, OpenGate, Route, Session, Someone } from "../game/session.ts";
import type { Opening } from "../game/battle.ts";
import type { SkillKinds } from "../game/effects.ts";
import { dotsOf, isOn, keepPicture, pictureKept, shownOf, viewOf, type Picture } from "../game/options.ts";
import { Actor } from "./actor.ts";
import { Pieces } from "./pieces.ts";
import { followsIn, pairsOf, without, withLine, type Lines } from "./lines.ts";
import { Arena, type Looked } from "./arena.ts";
import { Camera } from "./camera.ts";
import { cutFrom, type Cut } from "./cover.ts";
import { fightLook } from "./fighter.ts";
import { Ground, type Point } from "./ground.ts";
import { wayTo } from "../game/quests.ts";
import type { Work } from "../game/gathering.ts";
import { roads, wornData } from "../ui/data.ts";
import { changeMap, loadSheet } from "./sheet.ts";
import { Arrival, fetchAgain } from "./arrival.ts";
import { Sky } from "./sky.ts";
import type { Trays } from "../ui/trays.ts";
import { mapPicture } from "./pictures.ts";
import signFishing from "../ui/original/signfishing.webp";
import signHerb from "../ui/original/signherb.webp";
import signProduct from "../ui/original/signproduct.webp";
import signReaping from "../ui/original/signreaping.webp";

interface Thing { readonly id: number; readonly name: string; readonly x: number; readonly y: number; readonly layer: number; readonly sheet?: string; readonly cut?: Cut }
interface MapFile { readonly id: number; readonly name: string; readonly width: number; readonly height: number; readonly ground?: readonly [number, number]; readonly things: readonly Thing[] }
/** Where the player wants to go, over as many maps as it takes. Without a place it is enough to reach the map. */
export interface Goal { readonly map: number; readonly at?: Point; readonly npc?: string; readonly gate?: Pick<Thing, "id" | "name">; readonly words?: string }
/** Someone to speak to or a gate, with the name of the map behind it. */
export interface Landmark { readonly id: string; readonly name: string; readonly gate?: string; readonly x: number; readonly y: number }
export interface Overview { readonly id: number; readonly name: string; readonly width: number; readonly height: number; readonly me: Point; readonly landmarks: readonly Landmark[] }
interface Gate { readonly thing: Thing; readonly view: Container }

const WORK_SIGNS: Readonly<Record<Work, string>> = { product: signProduct, fishing: signFishing, reaping: signReaping, herb: signHerb };
const LONGEST_STEP = 0.1;
/** Pictures in a second with "Tốc độ game" on, for slow computers. */
const CALM_PACE = 30;
/** Milliseconds between the steps of a hidden page. */
const HIDDEN_STEP = 50;
/** How often the crowd is looked over, in seconds. */
const SORT_PAUSE = 0.25;
/** How far behind its master a pet walks, as in the original: the name of the one does not lie over the name of the other. */
const PET_BEHIND = 100;
const PET_BEHIND_ALOFT = 120;
const behind = (master: Actor): number => (master.aloft ? PET_BEHIND_ALOFT : PET_BEHIND);
/** How far people of a group walk behind the one ahead. */
const GROUP_BEHIND = 55;
/** Who falls back this much more is brought near at once. */
const LOST_BEHIND = 105;
const GATE = "SITEM_SPAWN";
const OPEN_GATE = `item/${GATE}_000001`;
const FARTHEST_JUMP = 160;
/** As in the original: a look for monsters after every 100 dots, and at most one each second. */
const LOOK_EVERY = 100;
const LOOK_PAUSE = 1;
/** From the spot on the ground to the middle of somebody who flies above it. */
const MIDDLE_ALOFT = 150;
/** From here the player talks without walking closer. */
const TALKING = 110;
/** Quest states of the original, and how they show over the head of an NPC. */
const MARKS: Readonly<Record<number, readonly [string, string]>> = { 102: ["!", "#ffd83d"], 103: ["?", "#b9c6cc"], 104: ["?", "#ffd83d"] };

const NOT_READ = "Chưa tải được bản đồ. Hãy tải lại trang.";
const TRY_AGAIN = { strategy: "retry", retryCount: 2, retryDelay: 700 } as const;

async function readGround(map: MapFile): Promise<Ground> {
  if (!map.ground) return new Ground(undefined, map.width, map.width, map.height);
  const answer = await fetchAgain(`/art/maps/${map.id}.bin`);
  if (!answer.ok) throw new Error(NOT_READ);
  const bytes = new Uint8Array(await new Response(answer.body!.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());
  return new Ground(bytes, map.ground[0], map.width, map.height);
}

export class Scene implements MapEvents {
  private readonly app = new Application();
  private readonly world = new Container();
  private readonly floor = new Container();
  private readonly back = new Container();
  private readonly crowd = new Container({ sortableChildren: true });
  private readonly front = new Container();
  /** People in the air, over everything on the ground and between the clouds. */
  private readonly high = new Container({ sortableChildren: true });
  private readonly sky = new Sky();
  private skies: { readonly open: ReadonlySet<number>; readonly calm: ReadonlySet<number>; readonly wild: ReadonlySet<number> } = { open: new Set(), calm: new Set(), wild: new Set() };
  /** On the way to a spot where one can land. */
  private isLanding = false;
  onFlight: (up: boolean) => void = () => undefined;
  private readonly actors = new Map<string, Actor>();
  /** Creatures of the event that is played on this map. */
  readonly pieces = new Pieces(this.crowd, this.actors);
  private gates: readonly Gate[] = [];
  /** Gates for this player alone. They can be told of before the map is there. */
  private opened: { readonly map: number; readonly things: readonly Thing[] } | undefined;
  /** Pets on the map with their masters. */
  private pets: ReadonlyMap<string, string> = new Map();
  private lines: Lines = [];
  /** Everybody in the group of the player, also who is away for a while. The leader comes first. */
  private company: readonly string[] = [];
  /** Another player was tapped, at this point of the screen. */
  onPerson: (id: string, x: number, y: number) => void = () => undefined;
  private picking: ((id: string) => void) | undefined;
  private map: MapFile | undefined;
  private ground: Ground | undefined;
  /** Cut out of the ground picture for this map only. */
  private cuts: readonly Texture[] = [];
  /** How far one can look past the edges, so that the buttons of a narrow screen never cover the player. */
  trays: Trays = { top: 0, bottom: 0 };
  private visit = 0;
  private gateAhead: Pick<Thing, "id" | "name"> | undefined;
  private goal: Goal | undefined;
  private someoneAhead: string | undefined;
  private arena: Arena | undefined;
  private lit: Actor | undefined;
  onLook: (who: Looked | undefined) => void = () => undefined;
  /** Who stands under the mouse on the map, and where the mouse is on the screen. */
  onHover: (who: Someone | undefined, x: number, y: number) => void = () => undefined;
  private lookedAt: Point = [0, 0];
  private sinceLook = 0;
  private sinceSort = 0;
  private readonly camera = new Camera();
  session: Session | undefined;
  onMap: (name: string) => void = () => undefined;
  /** Another map is loading, or it is there. */
  onWait: (waits: boolean) => void = () => undefined;
  private isWaiting = false;
  private arrival = new Arrival();
  /** The ground and the things of this map are on the screen, though maybe still behind the loading screen. */
  private isLaid = false;
  onLost: () => void = () => undefined;
  onSay: (words: string) => void = () => undefined;
  onError: (error: unknown) => void = () => undefined;
  /** Asked before every walk of the player. A fallen character stays where it lies. */
  mayWalk: () => boolean = () => true;

  async start(host: HTMLElement): Promise<void> {
    const coarse = matchMedia("(pointer: coarse)").matches;
    await this.app.init({ preference: "webgl", resizeTo: host, resolution: dotsOf(pictureKept(), devicePixelRatio), autoDensity: true, antialias: !coarse, background: "#0d2b33", powerPreference: "high-performance" });
    host.append(this.app.canvas);
    this.world.addChild(this.floor, this.back, this.crowd, this.front);
    this.app.stage.addChild(this.world, this.sky.below, this.high, this.sky.above);
    wornData().then(({ skies, calm, wild }) => { this.skies = { open: new Set(skies), calm: new Set(calm), wild: new Set(wild) }; }).catch((error: unknown) => console.warn("The skies could not be read.", error));
    this.app.canvas.addEventListener("pointerdown", (event) => this.tap(event));
    this.app.canvas.addEventListener("pointermove", (event) => { if (event.pointerType === "mouse") this.look(event); });
    this.app.canvas.addEventListener("pointerleave", () => this.lookAway());
    const { app } = this;
    app.ticker.add(({ deltaMS }) => this.update(Math.min(deltaMS / 1000, LONGEST_STEP)));
    /** In another tab fights and walks go on, only nothing is drawn. */
    let draws = true;
    whileHidden(() => app.ticker.update(performance.now()), HIDDEN_STEP, (hidden) => {
      if (draws !== hidden) return;
      draws = !hidden;
      if (hidden) app.ticker.remove(app.render, app);
      else app.ticker.add(app.render, app, UPDATE_PRIORITY.LOW);
    });
  }

  set picture(kind: Picture) {
    keepPicture(kind);
    this.app.renderer.resolution = dotsOf(kind, devicePixelRatio);
  }
  /** What the window "Hệ thống" changes about the drawing. */
  useSettings(): void {
    const settings = this.session?.settings ?? {};
    this.app.ticker.maxFPS = isOn(settings.cf) ? CALM_PACE : 0;
    Object.assign(fightLook, { effects: !isOn(settings.he), figures: !isOn(settings.hm) });
  }

  enter(id: number, x: number, y: number): void {
    this.opened = undefined;
    this.camera.forget();
    const going = this.open(id, x, y);
    const { visit } = this;
    going.catch((error: unknown) => {
      if (visit !== this.visit) return console.warn(String(error));
      this.onWait(false);
      this.onError(error instanceof Error && error.message.startsWith("Bản đồ") ? error : new Error(NOT_READ, { cause: error }));
    });
  }
  people(all: readonly Someone[]): void { for (const one of all) this.add(one); this.arrival.came("people"); }
  npcs(all: readonly Someone[]): void { for (const one of all) this.add(one); this.arrival.came("npcs"); }
  bosses(all: readonly Someone[]): void { for (const one of all) this.add(one); this.arrival.came("bosses"); }

  gatesOpen(map: number, gates: readonly OpenGate[]): void {
    this.opened = { map, things: gates.map((gate) => ({ ...gate, sheet: OPEN_GATE, layer: 0 })) };
    if (this.isLaid) this.showOpened();
  }
  private showOpened(): void { if (this.opened?.map === this.mapId) for (const thing of this.opened.things) void this.addThing(thing, this.visit); }

  mark(id: string, state: number): void { this.actors.get(id)?.sign(...(MARKS[state] ?? ["", ""] as const)); }

  /** Known from the moment somebody comes into view, and later from the line a leader walks with. */
  isGrouped(id: string): boolean { return this.aboutOf(id)?.grouped === true || this.lines.some((line) => line.includes(id)); }
  /** The figure someone has on this map. */
  aboutOf(id: string): Someone | undefined { return this.actors.get(id)?.about; }
  /** Where the head of somebody is on the screen. */
  headOf(id: string): Point | undefined {
    const one = this.arena ? undefined : this.actors.get(id);
    if (!one) return undefined;
    const { x, y } = one.top;
    const box = this.app.canvas.getBoundingClientRect();
    return [box.left + x, box.top + y];
  }
  get mapId(): number { return this.map?.id ?? 0; }
  get mapName(): string { return this.map?.name ?? ""; }
  /** Where the player stands, in the small numbers the original shows. */
  get spot(): Point | undefined { const at = this.me?.at; return at && [Math.trunc(at[0] / 10), Math.trunc(at[1] / 10)]; }
  /** What the map window shows. Nothing while a map loads. */
  get overview(): Overview | undefined {
    const { map, me, ground } = this;
    if (!map || !me || !ground) return undefined;
    const people = [...this.actors].filter(([id, { about }]) => /^(npc|boss)/.test(id) && about.name && !this.pieces.has(id)).map(([id, actor]) => ({ id, name: actor.about.name, x: actor.x, y: actor.y }));
    const gates = this.gates.map(({ thing, view }) => {
      const { x, y, width, height } = view.getLocalBounds();
      return { id: String(thing.id), name: thing.name, gate: thing.name, x: thing.x + x + width / 2, y: thing.y + y + height / 2 };
    });
    return { id: map.id, name: map.name, width: map.width, height: map.height, me: me.at, landmarks: [...gates, ...people] };
  }
  /** Walks to a goal. A fight or a new map only interrupts it; a tap on the ground ends it. */
  travel(goal: Goal): Promise<void> {
    this.goal = goal;
    return this.goAhead();
  }
  /** Keeps a goal for the next map. The way goes on there. */
  aim(goal: Goal): void { this.goal = goal; }
  /** Gives the goal up and stands still at once. */
  stand(): void {
    this.goal = undefined;
    if (this.me?.walking) this.halt(this.me);
  }
  private async goAhead(): Promise<void> {
    const { goal } = this;
    if (!goal) return;
    const { ways, names } = await roads();
    const { map, arena } = this;
    if (goal !== this.goal || !map || arena || !this.ground) return;
    if (map.id === goal.map) {
      this.goal = undefined;
      if (goal.words) this.onSay(goal.words);
      if (goal.at) this.head(goal.at, goal.gate, goal.npc);
      return;
    }
    const next = wayTo(ways, map.id, goal.map);
    if (!next) {
      this.goal = undefined;
      throw new Error(`Chưa có đường đi bộ đến ${names[goal.map] ?? "bản đồ đó"}.`);
    }
    const [id, to, x, y, npc] = next.way;
    if (npc) this.head([x, y], undefined, `npc${id}`);
    else this.head([x, y], { id, name: names[to] ?? "" }, undefined);
  }
  private goOn(): void { this.goAhead().catch((error: unknown) => this.onError(error)); }
  /** Covers the map with a fight until the arena is closed. */
  openArena(opening: Opening, stateIcon: (id: string) => string | undefined, kinds: SkillKinds): Arena {
    this.arena?.close();
    this.light(undefined, false);
    const { me } = this;
    if (me?.walking) this.halt(me);
    [this.gateAhead, this.someoneAhead] = [undefined, undefined];
    this.arena = new Arena(opening, this.app.ticker, stateIcon, kinds);
    this.app.stage.addChild(this.arena);
    this.arrival.hurry();
    if (this.isWaiting) this.onWait(false);
    this.crowd.visible = false;
    this.showWorld();
    return this.arena;
  }
  closeArena(goOn: boolean): void {
    this.arena?.close();
    this.arena = undefined;
    this.crowd.visible = true;
    this.showWorld();
    if (this.isWaiting) this.onWait(true);
    if (this.me) this.lookedAt = this.me.at;
    if (goOn) this.goOn();
    else this.goal = undefined;
  }
  /** A building of the guild. What stood on its place goes. */
  build(one: Someone): void { this.leave(one.id); this.add(one); }
  leave(id: string): void {
    this.actors.get(id)?.destroy({ children: true });
    this.actors.delete(id);
    if (this.pets.has(id)) this.pets = new Map([...this.pets].filter(([pet]) => pet !== id));
    if (this.actors.has(`pet${id}`)) this.leave(`pet${id}`);
  }
  /** Lets people walk one behind the other, the first one leads. */
  line(ids: readonly string[]): void {
    this.lines = withLine(this.lines, ids);
    if (!this.follows || !this.me) return;
    this.me.onArrive = () => undefined;
    [this.gateAhead, this.someoneAhead, this.goal] = [undefined, undefined, undefined];
  }
  scatter(ids: readonly string[]): void { this.lines = without(this.lines, ids); }
  /** Shows who leads the own group. */
  join(company: readonly string[]): void {
    const all = new Set([...this.company, ...company]);
    this.company = company;
    for (const id of all) this.flag(id, id === company[0]);
  }
  private flag(id: string, leads: boolean): void { const one = this.actors.get(id); if (one) one.leads = leads; }
  /** The own group tells itself who leads it. About others only what the server sends of them is known. */
  private flagOther(id: string, leads: boolean): void { this.flag(id, this.company.includes(id) ? id === this.company[0] : leads); }
  /** Somebody in a group goes where the leader goes. */
  get follows(): boolean { return followsIn(this.lines, this.session?.me ?? ""); }
  /** The first one of a group decides where it goes. */
  get leads(): boolean { return this.lines.some(([first]) => first === this.session?.me); }
  get fighting(): boolean { return this.arena !== undefined; }
  /** Stands still and forgets where the way was going. */
  stay(): void {
    this.goal = undefined;
    if (this.me?.walking) this.halt(this.me);
  }
  /** The next tap on another player is for a window, not for walking. */
  pick(done: ((id: string) => void) | undefined): void { this.picking = done; }
  distanceTo(id: string): number {
    const [me, one] = [this.me, this.actors.get(id)];
    return me && one ? Math.hypot(me.x - one.x, me.y - one.y) : Infinity;
  }
  follow(owner: string, pet?: Someone): void {
    const id = `pet${owner}`;
    this.leave(id);
    const master = this.actors.get(owner);
    if (!master || !pet) return;
    this.add({ ...pet, id, x: master.x - behind(master), y: master.y, ...(master.aloft ? { flies: true } : {}) });
    this.pets = new Map([...this.pets, [id, owner]]);
  }
  /** Pets run after their masters, and people of a group after the one ahead. They stand still when they are close. */
  private herd(): void {
    for (const [id, owner] of [...pairsOf(this.lines, (one) => this.actors.has(one)), ...this.pets]) {
      const [pet, master] = [this.actors.get(id), this.actors.get(owner)];
      if (!pet || !master) continue;
      const [dx, dy] = [master.x - pet.x, master.y - pet.y];
      const far = Math.hypot(dx, dy);
      const gap = this.pets.has(id) ? behind(master) : GROUP_BEHIND;
      if (far > gap + LOST_BEHIND) pet.place(master.x - gap, master.y);
      else if (far > gap * 1.2) pet.go([[master.x - (dx / far) * gap, master.y - (dy / far) * gap]]);
    }
  }
  dress(id: string, look: string): void { this.actors.get(id)?.change(look); }
  title(id: string, change: Partial<WornTitles>): void { this.actors.get(id)?.entitle(change); }
  /** The original hangs a sign over the head of everybody who gathers. */
  work(id: string, work?: Work): void {
    const one = this.actors.get(id);
    if (!one || one.work === work) return;
    one.work = work;
    if (!work) return one.carry(undefined);
    Assets.load<Texture>(WORK_SIGNS[work]).then((texture) => { if (!one.destroyed && one.work === work) one.carry(new Sprite({ texture, anchor: { x: 0.5, y: 1 }, scale: 0.5 })); }).catch((error: unknown) => console.warn("A sign could not be drawn.", error));
  }
  gear(id: string, change: Parameters<MapEvents["gear"]>[1]): void { this.actors.get(id)?.gear(change); }
  decorate(id: string, shown: Parameters<MapEvents["decorate"]>[1]): void { this.actors.get(id)?.decorate(shown); }
  /** The pet comes along. */
  soar(id: string, up: boolean, now = false): void {
    for (const key of [id, `pet${id}`]) {
      const one = this.actors.get(key);
      if (!one) continue;
      one.soar(up, now);
      if (up) this.high.addChild(one);
    }
    if (id !== this.session?.me) return;
    this.isLanding = false;
    this.onFlight(up);
  }
  get flying(): boolean { return this.me?.aloft ?? false; }
  /** Whether the monsters of a map are met in the air, and not on foot. */
  fightsAloft(map: number): boolean { return this.skies.wild.has(map); }
  /** Asks to take off, or looks for a free spot and lands there. */
  changeFlight(): void {
    const { me, ground, session, map } = this;
    if (!me || !ground || !session || !map || this.arena || this.isLanding) return;
    if (this.follows) return this.onSay("Đã ở trong nhóm thì cần nghe lời nhóm trưởng!");
    if (!me.aloft) {
      if (!this.skies.open.has(map.id)) return this.onSay("Bản đồ này không thể bay.");
      return session.beginFlight();
    }
    const spot = ground.landing([Math.round(me.x), Math.round(me.y)]);
    if (spot[0] === Math.round(me.x) && spot[1] === Math.round(me.y)) {
      if (me.walking) this.halt(me);
      return session.endFlight();
    }
    this.head(spot, undefined, undefined);
    this.isLanding = me.walking;
  }
  ride(id: string, animal?: string): void { this.actors.get(id)?.ride(animal); }
  walk(id: string, x: number, y: number, route: Route, line: readonly string[] = []): void {
    const actor = this.actors.get(id);
    /** The own group tells itself who walks along. */
    const isOwn = this.lines.some((one) => one.includes(id) && one.includes(this.session?.me ?? ""));
    if (!isOwn && line.length > 1) this.line(line);
    else if (!isOwn && followsIn(this.lines, id)) this.scatter([id]);
    for (const one of new Set([id, ...line])) this.flagOther(one, one === line[0]);
    if (!actor || id === this.session?.me) return;
    if (Math.hypot(actor.x - x, actor.y - y) > FARTHEST_JUMP && !actor.walking) actor.place(x, y);
    actor.go(route.map(([px, py]) => [Number(px), Number(py)] as const));
  }
  place(id: string, x: number, y: number): void { this.actors.get(id)?.place(x, y); }
  lost(): void { this.onLost(); }

  private get me(): Actor | undefined { return this.session && this.actors.get(this.session.me); }
  private add(one: Someone): void {
    const known = this.actors.get(one.id);
    /** On a crowded map the server sends people again as they come near. */
    if (known) {
      this.flagOther(one.id, one.leads === true);
      if (one.id !== this.session?.me && !known.walking && Math.hypot(known.x - one.x, known.y - one.y) > FARTHEST_JUMP) known.place(one.x, one.y);
      return;
    }
    const actor = new Actor(one);
    this.actors.set(one.id, actor);
    this.flagOther(one.id, one.leads === true);
    (one.flies ? this.high : this.crowd).addChild(actor);
    if (one.pet) this.follow(one.id, one.pet);
    if (one.id === this.session?.me) this.onFlight(actor.aloft);
  }

  /** The map that was left never shows again while the next one loads: the player already stands in the places of the next one. */
  private wait(waits: boolean): void {
    this.isWaiting = waits;
    this.showWorld();
    /** The last round of a fight plays to its end first. */
    if (!waits || !this.arena) this.onWait(waits);
  }
  private showWorld(): void {
    this.world.visible = !this.isWaiting || this.arena !== undefined;
    this.high.visible = !this.isWaiting && !this.arena;
  }
  private async open(id: number, x: number, y: number): Promise<void> {
    this.visit += 1;
    const { visit } = this;
    const arrival = new Arrival();
    [this.arrival, this.isLaid] = [arrival, false];
    this.wait(true);
    this.pieces.clear();
    for (const other of [...this.actors.keys()]) if (other !== this.session?.me && other !== `pet${this.session?.me}`) this.leave(other);
    this.me?.place(x, y);
    this.lookedAt = [x, y];
    this.gateAhead = undefined;
    this.isLanding = false;
    if (this.flying && !this.skies.open.has(id)) this.soar(this.session!.me, false, true);
    this.ground = undefined;
    const answer = await fetchAgain(`/art/maps/${id}.json`);
    if (!answer.ok) throw new Error(`Bản đồ số ${id} chưa được đóng gói.`);
    const map = (await answer.json()) as MapFile;
    const [picture, ground] = await Promise.all([mapPicture(id).then((url) => Assets.load<Texture>(url, TRY_AGAIN)), readGround(map)]);
    if (visit !== this.visit) return;
    const before = this.map;
    this.floor.removeChildren().forEach((child) => child.destroy());
    for (const layer of [this.back, this.front]) layer.removeChildren().forEach((child) => child.destroy({ children: true }));
    this.cuts.forEach((texture) => texture.destroy(true));
    this.cuts = [];
    if (before && before.id !== id) void mapPicture(before.id).then((url) => Assets.unload(url));
    /** A sharper picture has more dots but covers the same ground. */
    this.floor.addChild(new Sprite({ texture: picture, width: map.width, height: map.height }));
    this.map = map;
    this.isLaid = true;
    this.gates = [];
    /** A fight may still show anybody. */
    if (!this.arena) changeMap(new Set([...this.actors.values()].flatMap(({ worn }) => worn)));
    map.things.forEach((thing) => void (thing.cut ? this.addCut(thing, thing.cut, visit, picture, map.width) : this.addThing(thing, visit)));
    this.showOpened();
    await arrival.done();
    if (visit !== this.visit) return;
    /** From here on one can walk. */
    this.ground = ground;
    this.wait(false);
    this.onMap(map.name);
    this.goOn();
  }
  private async addCut({ layer }: Thing, cut: Cut, visit: number, picture: Texture, width: number): Promise<void> {
    const sheet = await loadSheet(cut.sheet).catch((error: unknown) => void console.warn(String(error)));
    const outline = sheet?.textures[sheet.frames[0]?.[0]?.[0] ?? 0];
    if (!outline || visit !== this.visit) return;
    const share = picture.width / width;
    const { texture, x, y } = cutFrom(picture, share, outline, cut.box);
    this.cuts = [...this.cuts, texture];
    (layer === 0 ? this.back : this.front).addChild(new Sprite({ texture, position: { x, y }, scale: 1 / share }));
  }
  private async addThing(thing: Thing, visit: number): Promise<void> {
    if (!thing.sheet) return;
    const sheet = await loadSheet(thing.sheet).catch((error: unknown) => void console.warn(String(error)));
    if (!sheet || visit !== this.visit) return;
    const view = new Container({ position: { x: thing.x, y: thing.y } });
    for (const [picture, a, b, c, d, tx, ty, alpha] of sheet.frames[0] ?? []) {
      const part = new Sprite(sheet.textures[picture]!);
      part.setFromMatrix(part.localTransform.clone().set(a, b, c, d, tx, ty));
      part.alpha = alpha;
      view.addChild(part);
    }
    (thing.layer === 0 ? this.back : this.front).addChild(view);
    if (thing.sheet.includes(GATE)) this.gates = [...this.gates, { thing, view }];
  }

  /** Tells who stands under the mouse in a fight. */
  private look(event: PointerEvent): void {
    if (!this.arena) return this.lookAtMap(event);
    const box = this.app.canvas.getBoundingClientRect();
    this.onLook(this.arena.look(event.clientX - box.left, event.clientY - box.top));
  }
  private lookAway(): void {
    this.arena?.lookAway();
    this.light(undefined, false);
    this.onHover(undefined, 0, 0);
    this.onLook(undefined);
  }
  /** Somebody to speak to, another player or a gate under the mouse: a hand, and a white rim round people, as in the original. */
  private lookAtMap(event: PointerEvent): void {
    const { me } = this;
    if (!me || event.buttons > 0) return;
    const box = this.app.canvas.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const spot = this.world.toLocal({ x, y });
    const [, one] = [...this.actors].filter(([, actor]) => actor !== me && actor.visible && !actor.about.still && actor.covers(spot.x, spot.y)).sort(([, one], [, two]) => two.y - one.y)[0] ?? [];
    this.onHover(one?.about, event.clientX, event.clientY);
    this.light(one, one !== undefined || this.gates.some(({ view }) => view.getBounds().containsPoint(x, y)));
  }
  private light(one: Actor | undefined, hand: boolean): void {
    this.app.canvas.style.cursor = hand ? "pointer" : "";
    if (one === this.lit) return;
    if (this.lit && !this.lit.destroyed) this.lit.lit = false;
    this.lit = one;
    if (one) one.lit = true;
  }
  private tap(event: PointerEvent): void {
    const { me, ground, session } = this;
    if (!event.isPrimary) return;
    const box = this.app.canvas.getBoundingClientRect();
    if (this.arena) {
      this.look(event);
      return this.arena.tap(event.clientX - box.left, event.clientY - box.top);
    }
    if (!me || !ground || !session) return;
    const spot = this.world.toLocal({ x: event.clientX - box.left, y: event.clientY - box.top });
    if (this.pickAt(spot.x, spot.y)) return;
    const goal: Point = [Math.round(spot.x), Math.round(spot.y)];
    const [id, other] = [...this.actors].filter(([key, actor]) => /^(npc|boss)/.test(key) && actor.covers(spot.x, spot.y)).sort(([, one], [, two]) => two.y - one.y)[0] ?? [];
    const person = id ? undefined : this.personAt(spot.x, spot.y);
    if (person) return this.onPerson(person, event.clientX, event.clientY);
    this.goal = undefined;
    this.isLanding = false;
    if (id && other && Math.hypot(other.x - me.x, other.y - me.y) < TALKING) {
      if (me.walking) this.halt(me);
      this.meet(id);
      return;
    }
    const gate = this.gates.find(({ view }) => view.getBounds().containsPoint(event.clientX - box.left, event.clientY - box.top));
    this.head(other ? [Math.round(other.x), Math.round(other.y)] : goal, gate?.thing, id);
  }
  /** Gives a tapped player to the window that asked for one. */
  private pickAt(x: number, y: number): boolean {
    const { picking } = this;
    if (!picking) return false;
    const id = this.personAt(x, y);
    this.picking = undefined;
    if (id) picking(id);
    return id !== undefined;
  }
  private personAt(x: number, y: number): string | undefined {
    return [...this.actors].filter(([key, actor]) => actor !== this.me && !/^(npc|boss|pet|site)/.test(key) && actor.visible && actor.covers(x, y)).sort(([, one], [, two]) => two.y - one.y)[0]?.[0];
  }
  /** Starts a walk. At its end the gate is used or the NPC spoken to. */
  private head(to: Point, gate: Pick<Thing, "id" | "name"> | undefined, someone: string | undefined): void {
    const { me, ground, session } = this;
    if (!me || !ground || !session || !this.mayWalk()) return;
    if (this.follows) return this.onSay("Đã ở trong nhóm phải nghe lời nhóm trưởng.");
    const start: Point = [Math.round(me.x), Math.round(me.y)];
    /** Nothing stands in the way up there. */
    const over: Point = [Math.min(Math.max(to[0], 0), ground.width - 1), Math.min(Math.max(to[1], 0), ground.height - 1)];
    const route = me.aloft ? (Math.hypot(over[0] - me.x, over[1] - me.y) < 1 ? [] : [over]) : ground.route(start, to);
    const near = Math.hypot(to[0] - me.x, to[1] - me.y) < TALKING;
    if (route.length === 0 && !near) return;
    [this.gateAhead, this.someoneAhead] = [gate, someone];
    if (route.length === 0) return this.arrive(me);
    session.startWalk(...start, route);
    me.onArrive = () => this.arrive(me);
    me.go(route);
  }
  private halt(me: Actor): void {
    me.place(Math.round(me.x), Math.round(me.y));
    this.session?.endWalk(me.x, me.y, me.dir);
    [this.gateAhead, this.someoneAhead] = [undefined, undefined];
  }
  private meet(id: string): void {
    const { session } = this;
    if (!session) return;
    if (this.pieces.has(id)) return this.pieces.meet(id);
    (id.startsWith("boss") ? session.clickBoss(id) : session.clickNpc(id)).catch((error: unknown) => this.onError(error));
  }
  private arrive(me: Actor): void {
    this.session?.endWalk(Math.round(me.x), Math.round(me.y), me.dir);
    if (this.isLanding) {
      this.isLanding = false;
      this.session?.endFlight();
    }
    const [gate, id] = [this.gateAhead, this.someoneAhead];
    [this.gateAhead, this.someoneAhead] = [undefined, undefined];
    if (id) this.meet(id);
    if (gate) this.session?.useGate(gate.id).catch(() => { this.goal = undefined; this.onError(new Error(`Cổng đi ${gate.name} hiện chưa đi được.`)); });
  }

  /** Hides the people and names the player does not want to see. */
  private sortOut(me: Actor): void {
    this.sinceSort = 0;
    const view = viewOf(this.session?.settings ?? {});
    const others = [...this.actors].filter(([id, actor]) => actor !== me && !/^(npc|boss|pet|site)/.test(id));
    const shown = shownOf(others.map(([id, { x, y }]) => [id, Math.hypot(x - me.x, y - me.y)] as const), view);
    for (const [id, actor] of others) [actor.visible, actor.named] = [shown.has(id), !view.hidesNames];
    const shines = !isOn(this.session?.settings.he);
    if (shines !== Actor.shines) { Actor.shines = shines; for (const actor of this.actors.values()) actor.shine(); }
    me.named = !view.hidesNames;
    for (const [id, owner] of this.pets) { const pet = this.actors.get(id); if (pet) [pet.visible, pet.named] = [this.actors.get(owner)?.visible ?? false, !view.hidesNames]; }
  }
  private lookForMonsters(me: Actor, seconds: number): void {
    this.sinceLook += seconds;
    if (this.sinceLook < LOOK_PAUSE || this.follows || (me.aloft && this.skies.calm.has(this.mapId))) return;
    const isFar = me.walking && Math.hypot(me.x - this.lookedAt[0], me.y - this.lookedAt[1]) >= LOOK_EVERY;
    if (!isFar && (me.walking || !this.session?.fightsWhileStill)) return;
    [this.sinceLook, this.lookedAt] = [0, me.at];
    this.session?.lookForMonsters(Math.round(me.x), Math.round(me.y));
  }
  private update(seconds: number): void {
    if (this.arena) {
      this.arena.fit(this.app.screen.width, this.app.screen.height);
      return;
    }
    this.herd();
    for (const actor of this.actors.values()) actor.update(seconds);
    this.pieces.update(seconds);
    const { me, map } = this;
    if (!me || !map) return;
    const ahead = this.someoneAhead && this.actors.get(this.someoneAhead);
    if (ahead && me.walking && Math.hypot(ahead.x - me.x, ahead.y - me.y) < TALKING) {
      const id = this.someoneAhead!;
      this.halt(me);
      this.meet(id);
    }
    if (!this.isWaiting) this.lookForMonsters(me, seconds);
    this.sinceSort += seconds;
    if (this.sinceSort > SORT_PAUSE) this.sortOut(me);
    const { width, height } = this.app.screen;
    this.sky.update(seconds, me.aloft, isOn(this.session?.settings.flyEffect, true), [width, height], [this.world.x, this.world.y], [me.x * this.world.scale.x + this.world.x, (me.y - MIDDLE_ALOFT) * this.world.scale.y + this.world.y]);
    for (const child of [...this.high.children]) {
      const one = child as Actor;
      one.scale.set(this.sky.people);
      if (one.isDown) { one.scale.set(1); this.crowd.addChild(one); }
    }
    const scale = Math.max(this.sky.zoom, width / map.width, height / map.height);
    /** The player stands in the middle of what the button rows leave free. */
    const inside = (middle: number, view: number, size: number, before = 0, after = 0): number => -Math.min(Math.max(middle * scale - (before + view - after) / 2, -before), size * scale - view + after);
    this.world.scale.set(scale);
    this.high.scale.set(scale);
    const [middle, level] = this.camera.follow(me, isOn(this.session?.settings.ac, true), [width / scale, (height - this.trays.top - this.trays.bottom) / scale], seconds);
    this.world.position.set(Math.round(inside(middle, width, map.width)), Math.round(inside(level, height, map.height, this.trays.top, this.trays.bottom)));
    this.high.position.copyFrom(this.world.position);
  }
}
