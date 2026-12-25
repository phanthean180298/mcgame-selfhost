/** The map: ground picture, scenery, people and the camera. PixiJS draws all of it on the graphics card. */
import { Application, Assets, Container, Sprite, Texture } from "pixi.js";
import type { MapEvents, Route, Session, Someone } from "../game/session.ts";
import { Actor } from "./actor.ts";
import { Ground, type Point } from "./ground.ts";
import { loadSheet } from "./sheet.ts";

interface Thing { readonly id: number; readonly name: string; readonly x: number; readonly y: number; readonly layer: number; readonly sheet?: string }
interface MapFile { readonly id: number; readonly name: string; readonly width: number; readonly height: number; readonly ground?: readonly [number, number]; readonly things: readonly Thing[] }
interface Gate { readonly thing: Thing; readonly view: Container }

const LONGEST_STEP = 0.1;
const GATE = "SITEM_SPAWN";
const FARTHEST_JUMP = 160;

async function readGround(map: MapFile): Promise<Ground> {
  if (!map.ground) return new Ground(undefined, map.width, map.width, map.height);
  const answer = await fetch(`/art/maps/${map.id}.bin`);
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
  private readonly actors = new Map<string, Actor>();
  private gates: readonly Gate[] = [];
  private map: MapFile | undefined;
  private ground: Ground | undefined;
  private visit = 0;
  private gateAhead: Gate | undefined;
  session: Session | undefined;
  onMap: (name: string) => void = () => undefined;
  onLost: () => void = () => undefined;
  onError: (error: unknown) => void = () => undefined;

  async start(host: HTMLElement): Promise<void> {
    const coarse = matchMedia("(pointer: coarse)").matches;
    await this.app.init({ preference: "webgl", resizeTo: host, resolution: Math.min(devicePixelRatio, 2), autoDensity: true, antialias: !coarse, background: "#0d2b33", powerPreference: "high-performance" });
    host.append(this.app.canvas);
    this.world.addChild(this.floor, this.back, this.crowd, this.front);
    this.app.stage.addChild(this.world);
    this.app.canvas.addEventListener("pointerdown", (event) => this.tap(event));
    this.app.ticker.add(({ deltaMS }) => this.update(Math.min(deltaMS / 1000, LONGEST_STEP)));
  }

  enter(id: number, x: number, y: number): void { this.open(id, x, y).catch((error: unknown) => this.onError(error)); }
  people(all: readonly Someone[]): void { for (const one of all) this.add(one); }
  npcs(all: readonly Someone[]): void { for (const one of all) this.add(one); }
  leave(id: string): void {
    this.actors.get(id)?.destroy({ children: true });
    this.actors.delete(id);
  }
  walk(id: string, x: number, y: number, route: Route): void {
    const actor = this.actors.get(id);
    if (!actor || id === this.session?.me) return;
    if (Math.hypot(actor.x - x, actor.y - y) > FARTHEST_JUMP && !actor.walking) actor.place(x, y);
    actor.go(route.map(([px, py]) => [Number(px), Number(py)] as const));
  }
  place(id: string, x: number, y: number): void { this.actors.get(id)?.place(x, y); }
  lost(): void { this.onLost(); }

  private get me(): Actor | undefined { return this.session && this.actors.get(this.session.me); }
  private add(one: Someone): void {
    if (this.actors.has(one.id)) return;
    const actor = new Actor(one);
    this.actors.set(one.id, actor);
    this.crowd.addChild(actor);
  }

  private async open(id: number, x: number, y: number): Promise<void> {
    this.visit += 1;
    const { visit } = this;
    for (const other of [...this.actors.keys()]) if (other !== this.session?.me) this.leave(other);
    this.me?.place(x, y);
    this.gateAhead = undefined;
    this.ground = undefined;
    const answer = await fetch(`/art/maps/${id}.json`);
    if (!answer.ok) throw new Error(`Bản đồ số ${id} chưa được đóng gói.`);
    const map = (await answer.json()) as MapFile;
    const [picture, ground] = await Promise.all([Assets.load<Texture>(`/art/maps/${id}.jpg`), readGround(map)]);
    if (visit !== this.visit) return;
    const before = this.map;
    this.floor.removeChildren().forEach((child) => child.destroy());
    for (const layer of [this.back, this.front]) layer.removeChildren().forEach((child) => child.destroy({ children: true }));
    if (before && before.id !== id) void Assets.unload(`/art/maps/${before.id}.jpg`);
    this.floor.addChild(new Sprite(picture));
    this.map = map;
    this.ground = ground;
    this.gates = [];
    map.things.forEach((thing) => void this.addThing(thing, visit));
    this.onMap(map.name);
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

  private tap(event: PointerEvent): void {
    const { me, ground, session } = this;
    if (!me || !ground || !session || !event.isPrimary) return;
    const box = this.app.canvas.getBoundingClientRect();
    const spot = this.world.toLocal({ x: event.clientX - box.left, y: event.clientY - box.top });
    const goal: Point = [Math.round(spot.x), Math.round(spot.y)];
    const start: Point = [Math.round(me.x), Math.round(me.y)];
    const route = ground.route(start, goal);
    if (route.length === 0) return;
    this.gateAhead = this.gates.find(({ view }) => view.getBounds().containsPoint(event.clientX - box.left, event.clientY - box.top));
    session.startWalk(...start, route);
    me.onArrive = () => this.arrive(me);
    me.go(route);
  }
  private arrive(me: Actor): void {
    this.session?.endWalk(Math.round(me.x), Math.round(me.y), me.dir);
    const gate = this.gateAhead;
    this.gateAhead = undefined;
    if (gate) this.session?.useGate(gate.thing.id).catch(() => this.onError(new Error(`Cổng đi ${gate.thing.name} hiện chưa đi được.`)));
  }

  private update(seconds: number): void {
    for (const actor of this.actors.values()) actor.update(seconds);
    const { me, map } = this;
    if (!me || !map) return;
    const { width, height } = this.app.screen;
    const scale = Math.max(1, width / map.width, height / map.height);
    const inside = (middle: number, view: number, size: number): number => -Math.min(Math.max(middle * scale - view / 2, 0), size * scale - view);
    this.world.scale.set(scale);
    this.world.position.set(Math.round(inside(me.x, width, map.width)), Math.round(inside(me.y, height, map.height)));
  }
}
