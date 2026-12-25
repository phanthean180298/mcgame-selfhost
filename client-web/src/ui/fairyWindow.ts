/** What the windows of the fairies share: one box, drawn again whenever a fairy changes. */
import type { Fairies, Fairy, FairyData } from "../game/fairies.ts";
import { levelFor } from "../game/fairies.ts";
import type { Session } from "../game/session.ts";
import { attempt } from "./ask.ts";
import { make } from "./dom.ts";
import { FOOT, Figure } from "./figure.ts";
import { at, dropWindow, originalWindow, showWindow } from "./original.ts";

export interface House { readonly session: Session; readonly ui: HTMLElement; readonly fairies: Fairies; readonly data: FairyData; readonly tell: (words: string) => void }
export const nameOf = ({ data }: House, { name, kind }: Fairy): string => name || (data.kinds[kind]?.[0] ?? "Tinh linh");
export const levelsOf = ({ data }: House, { exp, growth }: Fairy): readonly [level: number, growth: number] => [levelFor(exp, data.levels), levelFor(growth, data.growth)];
const [VIEW_WIDTH, VIEW_HEIGHT, FOOT_X, FOOT_Y] = [340, 300, 95, 170];
/** A fairy floats above the point where its feet would be, so its picture is much larger than the box and is cut off there. */
export const fairyFigure = (): Figure => new Figure(VIEW_WIDTH, VIEW_HEIGHT, 1);
export const fairyDoll = (figure: Figure): HTMLElement => make("div", "fairy-doll", at(figure.view, FOOT_X - VIEW_WIDTH / 2, FOOT_Y - VIEW_HEIGHT * FOOT));
/** The words of a place in the window, with the green part that the growth level adds. */
export const field = (words: string, more = ""): HTMLElement => make("span", "field", words, ...(more ? [make("em", "", more)] : []));
/** A bar with its numbers. */
export function bar(now: number, most: number, words: string): HTMLElement {
  const one = make("div", "fairy-bar", make("i"), make("span", "", words));
  one.style.setProperty("--part", String(most > 0 ? Math.min(1, now / most) : 0));
  return one;
}

export abstract class FairyWindow {
  protected box: HTMLElement | undefined;
  protected readonly body = make("div", "fairy-box");
  protected isBusy = false;
  private readonly redraw = (): void => { if (this.box) this.draw(); };
  constructor(protected readonly house: House, private readonly title: string, private readonly width: number, private readonly height: number) {}
  /** The chosen fairy of the main window. */
  chosen = 0;
  get fairy(): Fairy | undefined { return this.house.fairies.all.get(this.chosen); }
  get isOpen(): boolean { return this.box !== undefined; }

  open(): void {
    if (this.box) return this.redraw();
    this.box = originalWindow(this.title, { width: this.width, height: this.height }, () => this.leave(), this.body);
    this.house.fairies.changed.add(this.redraw);
    this.house.session.thingsChanged.add(this.redraw);
    this.draw();
    showWindow(this.house.ui, this.box);
  }
  /** What the red button does. */
  protected leave(): void { this.close(); }
  close(): void {
    this.house.fairies.changed.delete(this.redraw);
    this.house.session.thingsChanged.delete(this.redraw);
    dropWindow(this.box);
    this.box = undefined;
  }
  protected act(asked: () => Promise<unknown>, failed: string): void {
    if (this.isBusy) return;
    this.isBusy = true;
    this.redraw();
    const { session, tell } = this.house;
    void attempt(session, tell, asked(), failed).finally(() => { this.isBusy = false; this.redraw(); });
  }
  protected abstract draw(): void;
}
