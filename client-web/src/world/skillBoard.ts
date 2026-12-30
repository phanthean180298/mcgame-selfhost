/** The scroll in the middle of the field that tells the name of a skill (`SkillCanvas` of the original, 227 by 76). */
import { Assets, Container, NineSliceSprite, Text, type Texture } from "pixi.js";
import scroll from "../ui/original/skillboard.webp";

/** The picture has twice as many dots as the original. `left` and `right` are the rollers, which never stretch. */
const Scroll = { width: 227, height: 76.2, left: 28, right: 28, dots: 2, clear: 0.7 } as const;
/** How long the scroll stands, comes and goes, in milliseconds. */
const Stay = { whole: 1000, coming: 90, going: 250 } as const;
/** Told again, it jumps up a little, or nobody would see that it is new. */
const POP = 1.15;

export class SkillBoard extends Container {
  private readonly words = new Text({ text: "", anchor: 0.5, style: { fontFamily: "Nunito", fontSize: 28, fontWeight: "900", fill: "#ff6b6b", stroke: { color: "#0a3a44", width: 5, join: "round" } }, resolution: 2 });
  private paper: NineSliceSprite | undefined;
  private left = 0;
  private popping = false;
  /** The scale of the field. */
  size = 1;

  constructor() {
    super();
    this.visible = false;
    this.addChild(this.words);
    Assets.load<Texture>(scroll).then((texture) => {
      if (this.destroyed) return;
      this.paper = new NineSliceSprite({ texture, leftWidth: Scroll.left * Scroll.dots, rightWidth: Scroll.right * Scroll.dots, topHeight: 0, bottomHeight: 0, anchor: 0.5, height: Scroll.height * Scroll.dots });
      this.paper.scale.set(1 / Scroll.dots);
      this.paper.alpha = Scroll.clear;
      this.addChildAt(this.paper, 0);
      this.stretch();
    }).catch((error: unknown) => console.warn("the scroll of the skill names did not load", error));
  }
  tell(words: string, again = false): void {
    this.words.text = words;
    this.popping = again;
    this.left = Stay.whole;
    this.stretch();
    this.pass(0);
  }
  pass(milliseconds: number): void {
    this.left = Math.max(0, this.left - milliseconds);
    this.visible = this.left > 0;
    const age = Math.min(1, (Stay.whole - this.left) / Stay.coming);
    this.alpha = Math.min(1, this.left / Stay.going, 0.3 + 0.7 * age);
    this.scale.set(this.size * (this.popping ? POP - (POP - 1) * age : 1));
  }
  /** Long names get a longer scroll, so that no letter lies on a roller. */
  private stretch(): void {
    if (this.paper) this.paper.width = Math.max(Scroll.width, this.words.width + Scroll.left + Scroll.right) * Scroll.dots;
  }
}
