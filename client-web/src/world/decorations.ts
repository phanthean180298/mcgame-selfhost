/** The decorations of the four vessels on a figure: crown, light, ring on the ground, and prints that stay behind for a moment while it walks. */
import { Container } from "pixi.js";
import { Decoration, decorationLook, type Shown, type WornData } from "../game/worn.ts";
import { Attire } from "./attire.ts";
import { sheetOf } from "./look.ts";
import { loadSheet, type Sheet } from "./sheet.ts";

/** Where the left top corner of each lies, seen from the feet, and how deep: before or behind the figure. */
const PLACES = {
  ring: { position: Decoration.ring, at: [-113, -86], depth: -5 }, lightBehind: { position: Decoration.light, at: [-95, -150], depth: -4 },
  light: { position: Decoration.light, at: [-95, -150], depth: 4 }, crown: { position: Decoration.crown, at: [-43, -130], depth: 5 },
} as const;
type Name = keyof typeof PLACES;
const NAMES = Object.keys(PLACES) as readonly Name[];
/** A rider sits higher. */
const RIDER_CROWN = [-43, -160] as const;
const PRINT_AT = [-58, -70] as const;
const PRINT_PAUSE = 0.25;
const UNDER_ALL = -1;

export class Decorations {
  private readonly parts = Object.fromEntries(NAMES.map((name) => [name, new Attire()])) as Record<Name, Attire>;
  private codes: Partial<Record<Name | "prints", string>> = {};
  private printSheet: Sheet | undefined;
  private prints: readonly { readonly attire: Attire; readonly since: number }[] = [];
  private printed = 0;
  private isGone = false;
  constructor(figure: Container) { figure.addChild(...NAMES.map((name) => this.parts[name].view)); }

  get worn(): readonly string[] { return Object.values(this.codes); }
  show(data: WornData, all: readonly Shown[], rides: boolean): void {
    for (const name of NAMES) {
      const { position } = PLACES[name];
      this.load(name, decorationLook(data, all, position, name === "lightBehind" || (name === "ring" && rides)), (sheet) => this.parts[name].wear(sheet));
    }
    this.load("prints", decorationLook(data, all, Decoration.prints), (sheet) => { this.printSheet = sheet; });
  }
  private load(name: Name | "prints", code: string | undefined, wear: (sheet: Sheet | undefined) => void): void {
    const file = code && sheetOf(code);
    if ((file || undefined) === this.codes[name]) return;
    const { [name]: _, ...rest } = this.codes;
    this.codes = file ? { ...rest, [name]: file } : rest;
    if (!file) return wear(undefined);
    loadSheet(file).then((sheet) => { if (!this.isGone && this.codes[name] === file) wear(sheet); }, (error: unknown) => { wear(undefined); console.warn(String(error)); });
  }
  draw(clock: number, rides: boolean): void {
    for (const name of NAMES) {
      const { at, depth } = PLACES[name];
      this.parts[name].draw((sheet) => Math.floor(clock * sheet.rate) % sheet.frames.length, depth, name === "crown" && rides ? RIDER_CROWN : at);
    }
  }
  /** `ground` is what people walk on. A print plays once and is gone. */
  walk(clock: number, isWalking: boolean, ground: Container | null, x: number, y: number): void {
    const { printSheet: sheet } = this;
    if (sheet && isWalking && ground && Math.abs(clock - this.printed) > PRINT_PAUSE) {
      const attire = new Attire();
      attire.wear(sheet);
      ground.addChild(attire.view);
      attire.draw(() => 0, UNDER_ALL, [x + PRINT_AT[0], y + PRINT_AT[1]]);
      this.prints = [...this.prints, { attire, since: clock }];
      this.printed = clock;
    }
    if (this.prints.length === 0) return;
    this.prints = this.prints.filter(({ attire, since }) => {
      const place = attire.view.position;
      let isOver = clock < since;
      attire.draw((own) => { const frame = Math.max(0, Math.floor((clock - since) * own.rate)); isOver ||= frame >= own.frames.length; return Math.min(frame, own.frames.length - 1); }, UNDER_ALL, [place.x, place.y]);
      if (isOver) attire.view.destroy();
      return !isOver;
    });
  }
  destroy(): void {
    this.isGone = true;
    for (const { attire } of this.prints) if (!attire.view.destroyed) attire.view.destroy();
    this.prints = [];
  }
}
