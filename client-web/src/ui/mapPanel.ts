/** The map window: the whole map in small with everyone who can be spoken to, and the maps that can be reached on foot. */
import "./mapPanel.css";
import { mapsAround } from "../game/quests.ts";
import type { Goal, Landmark, Scene } from "../world/scene.ts";
import { mapPicture } from "../world/pictures.ts";
import { roads } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { panel, tabs } from "./frame.ts";

const MOVES_EVERY = 200;
const share = (part: number, whole: number): string => `${(100 * part) / whole}%`;

export class MapPanel {
  private box: HTMLElement | undefined;
  private readonly small = make("div", "map-small");
  private readonly people = make("nav", "map-people");
  private readonly far = make("div", "map-far");
  private readonly me = make("i", "map-me");
  private timer = 0;
  private turn = 0;
  private shown = 0;

  constructor(private readonly scene: Scene, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {
    this.people.ariaLabel = "Người và cổng ở đây";
    this.me.title = "Bạn ở đây";
    this.small.addEventListener("click", (event) => {
      const { overview } = scene;
      if (!overview || event.target instanceof HTMLButtonElement) return;
      const box = this.small.getBoundingClientRect();
      this.go({ map: overview.id, at: [Math.round(((event.clientX - box.left) / box.width) * overview.width), Math.round(((event.clientY - box.top) / box.height) * overview.height)] });
    });
  }

  toggle(): void {
    if (this.box) return this.close();
    if (!this.scene.overview) return this.tell("Bản đồ đang tải, hãy đợi một chút.");
    this.box = panel("Bản đồ", () => this.close(), tabs([{ name: "Ở đây", body: make("div", "map-here", this.small, this.people) }, { name: "Đi nơi khác", body: this.far }]));
    this.box.classList.add("maps", "window");
    this.ui.append(this.box);
    this.shown = 0;
    this.follow();
    this.timer = window.setInterval(() => this.follow(), MOVES_EVERY);
    this.box.querySelector<HTMLElement>(".close")!.focus({ preventScroll: true });
  }
  close(): void {
    this.turn += 1;
    clearInterval(this.timer);
    this.box?.remove();
    this.box = undefined;
  }

  /** Moves the own mark, and draws everything again on a new map. */
  private follow(): void {
    const { overview } = this.scene;
    if (!overview) return;
    const [x, y] = overview.me;
    Object.assign(this.me.style, { left: share(x, overview.width), top: share(y, overview.height) });
    if (overview.id === this.shown) return;
    this.shown = overview.id;
    this.draw(overview).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private async draw({ id, name, width, height, landmarks }: NonNullable<Scene["overview"]>): Promise<void> {
    const turn = ++this.turn;
    const [picture, { ways, names }] = await Promise.all([mapPicture(id), roads()]);
    if (turn !== this.turn) return;
    this.small.style.aspectRatio = `${width} / ${height}`;
    this.small.style.setProperty("--shape", String(width / height));
    const spots = landmarks.map((one) => {
      const spot = make("button", `map-spot ${one.gate ? "gate" : ""}`);
      Object.assign(spot, { type: "button", title: one.name, ariaLabel: one.name });
      Object.assign(spot.style, { left: share(one.x, width), top: share(one.y, height) });
      spot.addEventListener("click", () => this.visit(id, one));
      return spot;
    });
    this.small.replaceChildren(Object.assign(make("img"), { src: picture, alt: `Bản đồ ${name}`, draggable: false }), ...spots, this.me);
    this.people.replaceChildren(...landmarks.map((one) => this.line(one.name, one.gate ? "Cổng" : "", () => this.visit(id, one))));
    const around = mapsAround(ways, id);
    this.far.replaceChildren(...(around.length > 0 ? around.map(({ map, maps }) => this.line(names[map] ?? `Bản đồ ${map}`, `Qua ${maps} cổng`, () => this.go({ map })))
      : [make("p", "soft", "Từ đây chưa có đường đi bộ đến bản đồ khác.")]));
  }
  private line(name: string, words: string, press: () => void): HTMLElement {
    const line = make("button", "map-line", make("b", "", name), ...(words ? [make("small", "", words)] : []));
    line.type = "button";
    line.addEventListener("click", press);
    return line;
  }
  private visit(map: number, { id, gate, x, y }: Landmark): void { this.go({ map, at: [x, y], ...(gate ? { gate: { id: Number(id), name: gate } } : { npc: id }) }); }
  private go(goal: Goal): void {
    this.scene.travel(goal).then(() => this.close()).catch((error: unknown) => this.tell(wordsOf(error)));
  }
}
