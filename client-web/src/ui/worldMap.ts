/** The two pictures of the world with every place on them. A pressed place carries the player there at once; only a journey for gold asks first. Who leads a group chooses whether all go. */
import "./worldMap.css";
import { lying, Places } from "../game/items.ts";
import { PURSES } from "../game/shop.ts";
import { fareFor, landOf, LANDS, SPOTS, type Spot } from "../game/world.ts";
import type { Scene } from "../world/scene.ts";
import { askBox, attempt } from "./ask.ts";
import { roads, type Roads } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { hint } from "./hover.ts";
import { mapTip } from "./mapTip.ts";
import { tick } from "./original.ts";

const FIRST = 0.5;

export class WorldMap {
  readonly lands = make("div", "tabs map-lands");
  private readonly paper = make("div", "world-paper");
  private readonly scroll = make("div", "world-scroll", this.paper);
  private readonly card = make("div", "world-card");
  readonly view = make("div", "map-world", this.scroll, this.card);
  private land = 0;
  private here: Spot | undefined;
  private withGroup = true;

  constructor(private readonly scene: Scene, private readonly ui: HTMLElement, private readonly done: () => void, private readonly tell: (words: string) => void) {
    this.lands.ariaLabel = "Vùng đất";
    this.lands.append(...LANDS.map((name, index) => {
      const tab = make("button", "", name);
      tab.type = "button";
      tab.addEventListener("click", () => this.turn(index + 1));
      return tab;
    }));
    this.hold();
  }
  /** Opens on the land of the player, with the player in the middle. */
  show(): void {
    this.here = SPOTS.find(({ map }) => map === this.scene.mapId);
    this.turn(landOf(this.scene.mapId));
  }
  private turn(land: number): void {
    this.land = land;
    [...this.lands.children].forEach((tab, index) => { tab.ariaSelected = String(index + 1 === land); });
    roads().then((known) => this.draw(known, land)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private draw(known: Roads, land: number): void {
    if (land !== this.land) return;
    const picture = make("picture", "", Object.assign(make("source"), { type: "image/avif", srcset: `/art/world/${land}.avif` }),
      Object.assign(make("img"), { src: `/art/world/${land}.webp`, alt: LANDS[land - 1], width: 1536, height: 1024, draggable: false }));
    this.paper.replaceChildren(picture, ...SPOTS.filter((spot) => spot.land === land).map((spot) => this.mark(spot, known)));
    const middle = (this.here?.land === land ? this.here : undefined) ?? { x: 100 * FIRST, y: 100 * FIRST };
    this.scroll.scrollLeft = (middle.x / 100) * this.paper.offsetWidth - this.scroll.clientWidth / 2;
    this.scroll.scrollTop = (middle.y / 100) * this.paper.offsetHeight - this.scroll.clientHeight / 2;
    this.drawCard();
  }
  private mark(spot: Spot, known: Roads): HTMLElement {
    const isHere = spot.map === this.scene.mapId;
    const mark = make("button", `world-spot ${spot.side}${isHere ? " here" : ""}`, make("i"), make("b", "", known.names[spot.map] ?? ""));
    mark.type = "button";
    if (isHere) mark.ariaLabel = `${known.names[spot.map]}, bạn ở đây`;
    hint(mark, () => mapTip(spot.map, known.names[spot.map] ?? ""));
    Object.assign(mark.style, { left: `${spot.x}%`, top: `${spot.y}%` });
    mark.addEventListener("click", () => {
      if (isHere) return this.tell("Bạn đang ở đây.");
      this.jump(spot.map, known.names[spot.map] ?? "", this.scene.leads && this.withGroup);
    });
    return mark;
  }
  /** Only a leader has something to choose. */
  private drawCard(): void {
    this.card.hidden = !this.scene.leads;
    this.card.replaceChildren(tick("Đưa cả nhóm đi", this.withGroup, () => { this.withGroup = !this.withGroup; this.drawCard(); }));
  }
  private jump(map: number, name: string, group: boolean): void {
    const { scene } = this;
    const { session } = scene;
    if (!session) return;
    if (scene.fighting) return this.tell("Đang trong trận, chưa dịch chuyển được.");
    if (scene.follows) return this.tell("Bạn đang đi theo nhóm trưởng.");
    const leave = async (): Promise<void> => {
      scene.stay();
      await attempt(session, this.tell, session.ask(group ? "useTransportGroup" : "useTransport", map, true).then(() => this.done()), `Chưa đến được ${name}.`);
    };
    const { asks, words } = fareFor([...lying(session.things, Places.bag).values()], group, Date.now(), PURSES[session.pay.gold]!);
    if (!asks) return void leave();
    askBox(this.ui, "Dịch chuyển", `Đến ${name}? ${words}`, () => void leave());
  }
  /** With a mouse the picture is moved by holding it, where it is larger than its window. A finger scrolls it anyway. */
  private hold(): void {
    this.scroll.addEventListener("pointerdown", (event) => {
      if (event.pointerType !== "mouse" || event.button !== 0 || (event.target as Element).closest("button")) return;
      const { scroll } = this;
      const [x, y] = [event.clientX + scroll.scrollLeft, event.clientY + scroll.scrollTop];
      const move = (moved: PointerEvent): void => { [scroll.scrollLeft, scroll.scrollTop] = [x - moved.clientX, y - moved.clientY]; };
      scroll.setPointerCapture(event.pointerId);
      scroll.addEventListener("pointermove", move);
      scroll.addEventListener("lostpointercapture", () => scroll.removeEventListener("pointermove", move), { once: true });
    });
  }
}
