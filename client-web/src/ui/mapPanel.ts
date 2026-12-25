/** The map window: this map in small with everyone who can be spoken to, and the picture of the world (worldMap.ts). */
import "./mapPanel.css";
import type { Goal, Landmark, Scene } from "../world/scene.ts";
import { mapPicture } from "../world/pictures.ts";
import { bringUp } from "./layers.ts";
import { make, wordsOf } from "./dom.ts";
import { panel } from "./frame.ts";
import { tick } from "./original.ts";
import { WorldMap } from "./worldMap.ts";

const MOVES_EVERY = 200;
/** Names keep this many dots away from each other. */
const APART = 2;
const WORLD = "Thế giới";
const share = (part: number, whole: number): string => `${(100 * part) / whole}%`;
const kindOf = ({ id, gate }: Landmark): string => (gate ? "exit" : id.startsWith("boss") ? "boss" : "npc");

export class MapPanel {
  private box: HTMLElement | undefined;
  private readonly small = make("div", "map-small");
  private readonly people = make("nav", "map-people");
  private readonly here = make("div", "map-here", this.small, this.people);
  private readonly me = make("i", "map-me");
  private readonly checks = make("div", "map-checks");
  private readonly world: WorldMap;
  private readonly heads: readonly HTMLButtonElement[];
  private timer = 0;
  private turn = 0;
  private shown = 0;
  /** Bosses and people come and go while the window is open. */
  private known = "";
  private hidden: ReadonlySet<string> = new Set();
  private onWorld = false;

  constructor(private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.people.ariaLabel = "Người và cổng ở đây";
    this.me.title = "Bạn ở đây";
    this.world = new WorldMap(scene, ui, () => this.close(), tell);
    this.heads = ["Khu vực", WORLD].map((name, index) => {
      const head = make("button", "", name);
      head.type = "button";
      head.addEventListener("click", () => this.show(index === 1));
      return head;
    });
    this.drawChecks();
    this.small.addEventListener("click", (event) => {
      const { overview } = scene;
      if (!overview || (event.target instanceof Element && event.target.closest("button"))) return;
      const box = this.small.getBoundingClientRect();
      this.go({ map: overview.id, at: [Math.round(((event.clientX - box.left) / box.width) * overview.width), Math.round(((event.clientY - box.top) / box.height) * overview.height)] });
    });
    addEventListener("resize", () => { if (this.box) this.thin(); });
  }

  /** The same key closes the window again, and the other one turns it to the other side. */
  toggle(world = false): void {
    if (this.box && this.onWorld !== world) return this.show(world);
    if (this.box) return this.close();
    if (!this.scene.overview) return this.tell("Bản đồ đang tải, hãy đợi một chút.");
    this.box = panel("Bản đồ", () => this.close(), make("div", "map-top", make("div", "tabs", ...this.heads), this.checks, this.world.lands), this.here, this.world.view);
    this.box.classList.add("maps", "window");
    this.ui.append(this.box);
    this.shown = 0;
    this.show(world);
    this.timer = window.setInterval(() => this.follow(), MOVES_EVERY);
    bringUp(this.box);
  }
  close(): void {
    this.turn += 1;
    clearInterval(this.timer);
    this.box?.remove();
    this.box = undefined;
  }
  private show(world: boolean): void {
    this.onWorld = world;
    this.heads.forEach((head, index) => { head.ariaSelected = String((index === 1) === world); });
    for (const part of [this.here, this.checks]) part.hidden = world;
    for (const part of [this.world.view, this.world.lands]) part.hidden = !world;
    this.box?.classList.toggle("on-world", world);
    this.entitle();
    if (world) this.world.show();
    else { this.follow(); this.thin(); }
  }
  private entitle(): void {
    const title = this.box?.querySelector("h2");
    if (title) title.textContent = this.onWorld ? WORLD : (this.scene.overview?.name ?? "");
  }

  /** Moves the own mark, and draws everything again on a new map. */
  private follow(): void {
    const { overview } = this.scene;
    if (!overview) return;
    const [x, y] = overview.me;
    Object.assign(this.me.style, { left: share(x, overview.width), top: share(y, overview.height) });
    const known = overview.landmarks.map(({ id }) => id).join();
    if (overview.id === this.shown && known === this.known) return;
    const isNew = overview.id !== this.shown;
    [this.shown, this.known] = [overview.id, known];
    this.entitle();
    if (isNew && this.onWorld) this.world.show();
    this.draw(overview).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async draw({ id, name, width, height, landmarks }: NonNullable<Scene["overview"]>): Promise<void> {
    const turn = ++this.turn;
    const picture = await mapPicture(id);
    if (turn !== this.turn) return;
    this.small.style.aspectRatio = `${width} / ${height}`;
    this.here.style.setProperty("--shape", String(width / height));
    const spots = landmarks.map((one) => {
      const spot = make("button", `map-spot ${kindOf(one)}${one.x > width / 2 ? " before" : ""}`, make("i"), make("b", "", one.name));
      Object.assign(spot, { type: "button", title: one.name, ariaLabel: one.name });
      Object.assign(spot.style, { left: share(one.x, width), top: share(one.y, height) });
      spot.addEventListener("click", () => this.visit(id, one));
      return spot;
    });
    this.small.replaceChildren(Object.assign(make("img"), { src: picture, alt: `Bản đồ ${name}`, draggable: false }), ...spots, this.me);
    this.people.replaceChildren(...landmarks.map((one) => this.line(id, one)));
    this.thin();
  }
  /** Writes only names that have room. The others show under the mouse, and in the list on a phone. */
  private thin(): void {
    if (this.onWorld) return;
    const edge = this.small.getBoundingClientRect();
    const spots = [...this.small.querySelectorAll<HTMLElement>(".map-spot")].filter((spot) => spot.offsetParent);
    const taken = spots.map((spot) => spot.querySelector("i")!.getBoundingClientRect());
    const names = spots.map((spot) => spot.querySelector("b")!);
    const boxes = names.map((name) => name.getBoundingClientRect());
    names.forEach((name, index) => {
      const own = boxes[index]!;
      const isFree = own.left >= edge.left && own.right <= edge.right && taken.every((other, at) => at === index
        || own.right + APART <= other.left || own.left >= other.right + APART || own.bottom + APART <= other.top || own.top >= other.bottom + APART);
      name.classList.toggle("crowded", !isFree);
      if (isFree) taken.push(own);
    });
  }
  private drawChecks(): void {
    this.checks.replaceChildren(...([["npc", "NPC"], ["exit", "Điểm đến"]] as const).map(([kind, words]) => tick(words, !this.hidden.has(kind), () => {
      this.hidden = this.hidden.has(kind) ? new Set([...this.hidden].filter((one) => one !== kind)) : new Set([...this.hidden, kind]);
      this.drawChecks();
      this.thin();
    })));
    this.here.dataset.hidden = [...this.hidden].join(" ");
  }
  private line(map: number, one: Landmark): HTMLElement {
    const kind = kindOf(one);
    const line = make("button", `map-line ${kind}`, make("i"), make("b", "", one.name), ...(kind === "npc" ? [] : [make("small", "", kind === "exit" ? "Cổng" : "Trùm")]));
    line.type = "button";
    line.addEventListener("click", () => this.visit(map, one));
    return line;
  }
  private visit(map: number, { id, gate, x, y }: Landmark): void { this.go({ map, at: [x, y], ...(gate ? { gate: { id: Number(id), name: gate } } : { npc: id }) }); }
  private go(goal: Goal): void {
    this.scene.travel(goal).then(() => this.close()).catch((error: unknown) => this.tell(wordsOf(error)));
  }
}
