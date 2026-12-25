/** Creatures that an event puts on the map: they are placed, walk, carry signs and burst when they are gone. */
import { Assets, Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Kinds, Piece, Spot } from "../game/field.ts";
import { Actor } from "./actor.ts";

const BURST = [1, 2, 3, 4, 5].map((frame) => `/art/field/bomb-${frame}.svg`);
/** Seconds of one picture of a burst, and where it lies beside the feet, as in the original. */
const BURST_FRAME = 0.06;
const BURST_AT = { x: -68, y: -120 };
/** New creatures come into sight in a little more than a second. */
const APPEAR_TIME = 1.3;
/** The bar of life of the original. */
const BAR = { x: -35, y: -100, width: 65, height: 5 };
interface Burst { readonly view: Sprite; readonly pictures: readonly Texture[]; readonly time: number }
export const pieceId = (id: number): string => `npcF${id}`;

export class Pieces {
  private readonly own = new Map<number, Actor>();
  private bursts: readonly Burst[] = [];
  /** A creature was tapped and the player stands beside it. */
  onMeet: (id: number) => void = () => undefined;
  /** The map is left, and all creatures with it. */
  onCleared: () => void = () => undefined;

  constructor(private readonly crowd: Container, private readonly actors: Map<string, Actor>) {}

  has(id: string): boolean { return [...this.own.keys()].some((one) => pieceId(one) === id); }
  meet(id: string): void { for (const one of this.own.keys()) if (pieceId(one) === id) this.onMeet(one); }
  /** Puts a creature on the map. From somewhere else it comes into sight there and walks to its place. */
  put(piece: Piece, kinds: Kinds, dir: number, from?: Spot, pace?: number): void {
    this.take(piece.id);
    const [x, y] = from ?? piece.at;
    const actor = new Actor({ id: pieceId(piece.id), name: piece.name, look: kinds[piece.kind]!.look, x, y, dir });
    this.own.set(piece.id, actor);
    this.actors.set(pieceId(piece.id), actor);
    this.crowd.addChild(actor);
    if (piece.sign > 0) this.sign(piece.id, `/art/field/sign-${piece.sign}.svg`);
    if (from) { actor.alpha = 0; this.walk(piece.id, [piece.at], pace); }
  }
  sign(id: number, picture: string): void {
    const actor = this.own.get(id);
    if (!actor) return;
    Assets.load<Texture>(picture).then((texture) => { if (!actor.destroyed) actor.carry(new Sprite({ texture, anchor: { x: 0.5, y: 1 } })); }).catch((error: unknown) => console.warn("A sign could not be loaded.", error));
  }
  walk(id: number, route: readonly Spot[], pace?: number): void {
    const actor = this.own.get(id);
    if (!actor) return;
    if (pace) actor.pace = pace;
    actor.go(route);
  }
  face(id: number, dir: number): void { const actor = this.own.get(id); if (actor) actor.dir = dir; }
  change(id: number, look: string): void { this.own.get(id)?.change(look); }
  /** How much life is left, from 0 to 1. */
  life(id: number, share: number, color: string): void {
    this.own.get(id)?.crown(new Graphics().rect(BAR.x, BAR.y, BAR.width, BAR.height).fill({ color: "#000000", alpha: 0.45 }).rect(BAR.x, BAR.y, BAR.width * Math.min(Math.max(share, 0), 1), BAR.height).fill(color));
  }
  burst(id: number): void {
    const actor = this.own.get(id);
    if (!actor) return;
    const { x, y } = actor;
    this.take(id);
    Promise.all(BURST.map((picture) => Assets.load<Texture>(picture))).then((pictures) => {
      const view = new Sprite({ texture: pictures[0]!, position: { x: x + BURST_AT.x, y: y + BURST_AT.y }, zIndex: y + 1 });
      this.crowd.addChild(view);
      this.bursts = [...this.bursts, { view, pictures, time: 0 }];
    }).catch((error: unknown) => console.warn("The burst could not be loaded.", error));
  }
  take(id: number): void {
    const actor = this.own.get(id);
    if (!actor) return;
    this.own.delete(id);
    this.actors.delete(pieceId(id));
    actor.destroy({ children: true });
  }
  /** Whether somebody still walks. */
  get moving(): boolean { return [...this.own.values()].some(({ walking }) => walking); }
  clear(): void {
    for (const id of [...this.own.keys()]) this.take(id);
    for (const { view } of this.bursts) view.destroy();
    this.bursts = [];
    this.onCleared();
  }
  update(seconds: number): void {
    for (const actor of this.own.values()) if (actor.alpha < 1) actor.alpha = Math.min(1, actor.alpha + seconds / APPEAR_TIME);
    this.bursts = this.bursts.flatMap(({ view, pictures, time }) => {
      const picture = pictures[Math.floor((time + seconds) / BURST_FRAME)];
      if (!picture) { view.destroy(); return []; }
      view.texture = picture;
      return [{ view, pictures, time: time + seconds }];
    });
  }
}
