/** The two pictures of the world with every place on them. A chosen place shows its level and the ways to get there: on foot, or at once with a scroll. */
import "./worldMap.css";
import { lying, Places } from "../game/items.ts";
import { wayTo } from "../game/quests.ts";
import { PURSES } from "../game/shop.ts";
import { fareFor, landOf, LANDS, SPOTS, type Spot } from "../game/world.ts";
import type { Goal, Scene } from "../world/scene.ts";
import { askBox, attempt } from "./ask.ts";
import { roads, type Roads } from "./data.ts";
import { make, wordsOf } from "./dom.ts";
import { button } from "./frame.ts";

const FIRST = 0.5;

export class WorldMap {
  readonly lands = make("div", "tabs map-lands");
  private readonly paper = make("div", "world-paper");
  private readonly scroll = make("div", "world-scroll", this.paper);
  private readonly card = make("div", "world-card");
  readonly view = make("div", "map-world", this.scroll, this.card);
  private land = 0;
  private chosen: Spot | undefined;

  constructor(private readonly scene: Scene, private readonly ui: HTMLElement, private readonly go: (goal: Goal) => void, private readonly done: () => void, private readonly tell: (words: string) => void) {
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
    this.chosen = SPOTS.find(({ map }) => map === this.scene.mapId);
    this.turn(landOf(this.scene.mapId));
  }
  private turn(land: number): void {
    if (this.chosen?.land !== land) this.chosen = undefined;
    this.land = land;
    [...this.lands.children].forEach((tab, index) => { tab.ariaSelected = String(index + 1 === land); });
    roads().then((known) => this.draw(known, land)).catch((error: unknown) => this.tell(wordsOf(error)));
  }
  private draw(known: Roads, land: number): void {
    if (land !== this.land) return;
    const picture = make("picture", "", Object.assign(make("source"), { type: "image/avif", srcset: `/art/world/${land}.avif` }),
      Object.assign(make("img"), { src: `/art/world/${land}.webp`, alt: LANDS[land - 1], width: 1536, height: 1024, draggable: false }));
    this.paper.replaceChildren(picture, ...SPOTS.filter((spot) => spot.land === land).map((spot) => this.mark(spot, known)));
    const middle = this.chosen ?? { x: 100 * FIRST, y: 100 * FIRST };
    this.scroll.scrollLeft = (middle.x / 100) * this.paper.offsetWidth - this.scroll.clientWidth / 2;
    this.scroll.scrollTop = (middle.y / 100) * this.paper.offsetHeight - this.scroll.clientHeight / 2;
    this.tellOf(known);
  }
  private mark(spot: Spot, known: Roads): HTMLElement {
    const isHere = spot.map === this.scene.mapId;
    const mark = make("button", `world-spot ${spot.side}${isHere ? " here" : ""}`, make("i"), make("b", "", known.names[spot.map] ?? ""));
    mark.type = "button";
    if (isHere) mark.ariaLabel = `${known.names[spot.map]}, bạn ở đây`;
    mark.ariaPressed = String(spot === this.chosen);
    Object.assign(mark.style, { left: `${spot.x}%`, top: `${spot.y}%` });
    mark.addEventListener("click", () => {
      this.chosen = spot;
      for (const other of this.paper.querySelectorAll(".world-spot")) other.ariaPressed = String(other === mark);
      this.tellOf(known);
    });
    return mark;
  }
  private tellOf({ names, ways }: Roads): void {
    const { chosen, scene } = this;
    if (!chosen) return this.card.replaceChildren(make("p", "soft", "Chọn một nơi trên bản đồ."));
    const name = names[chosen.map] ?? "";
    const isHere = chosen.map === scene.mapId;
    const words = make("p", "", make("strong", "", name), make("small", "", isHere ? `Cấp ${chosen.level}, bạn ở đây` : `Cấp ${chosen.level}`));
    const walk = !isHere && wayTo(ways, scene.mapId, chosen.map);
    this.card.replaceChildren(words, ...(isHere ? [] : [make("div", "row",
      ...(walk ? [button("Đi bộ", "plain", () => this.go({ map: chosen.map }))] : []),
      ...(scene.leads ? [button("Cả nhóm", "plain", () => this.jump(chosen.map, name, true))] : []),
      button("Dịch chuyển", "main", () => this.jump(chosen.map, name, false)))]));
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
    const { free, words } = fareFor([...lying(session.things, Places.bag).values()], group, Date.now(), PURSES[session.pay.gold]!);
    if (free) return void leave();
    askBox(this.ui, "Dịch chuyển", `Đến ${name}? ${words}`, "Dịch chuyển", () => void leave());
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
