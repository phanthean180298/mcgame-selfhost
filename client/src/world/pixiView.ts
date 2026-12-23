import "pixi.js/unsafe-eval";
import { Application, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import type { Actor } from "@protocol";
import { artUrl, bodyUrl, groundColor, mapName, scenery } from "../content/pack.ts";
import { cameraFor, toMap, type Camera } from "./camera.ts";
import type { Point } from "./geometry.ts";
import { scatter } from "./scatter.ts";
import { isWalking, type Track } from "./track.ts";
import type { WorldView } from "./view.ts";
import type { World } from "./world.ts";

const ART_SCALE = 3;
const INK = 0x1f1a17;
const PAPER = 0xf6ecd4;
const VERMILION = 0xc8321f;
const LABEL_FONT = "Be Vietnam Pro";
const FONT_SAMPLE = "Đường về";
const BOB_HEIGHT = 5;
const BOB_PERIOD_MS = 95;

const textures = new Map<string, Promise<Texture>>();

/** Drawn at three times its size, so that it stays sharp on phone screens. */
function textureOf(url: string): Promise<Texture> {
  const known = textures.get(url);
  if (known) return known;
  const made = (async () => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth * ART_SCALE;
    canvas.height = image.naturalHeight * ART_SCALE;
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return Texture.from(canvas);
  })();
  textures.set(url, made);
  return made;
}

function standingSprite(url: string, at: Point): Sprite {
  const sprite = new Sprite();
  sprite.anchor.set(0.5, 1);
  sprite.scale.set(1 / ART_SCALE);
  sprite.position.set(at.x, at.y);
  sprite.zIndex = at.y;
  textureOf(url)
    .then((texture) => {
      if (!sprite.destroyed) sprite.texture = texture;
    })
    .catch((error: unknown) => console.error("could not draw an asset", error));
  return sprite;
}

function label(content: string, isStrong: boolean): Text {
  const drawn = new Text({
    text: content,
    resolution: 3,
    style: {
      fontFamily: LABEL_FONT,
      fontWeight: "600",
      fontSize: 19,
      fill: isStrong ? VERMILION : INK,
      stroke: { color: PAPER, width: 5, join: "round" },
    },
  });
  drawn.anchor.set(0.5, 0);
  return drawn;
}

interface Figure {
  readonly actor: Actor;
  readonly root: Container;
  readonly body: Sprite;
}

function figureOf(actor: Actor, isMe: boolean): Figure {
  const root = new Container();
  const shadow = new Graphics().ellipse(0, 0, 30, 10).fill({ color: INK, alpha: 0.22 });
  if (isMe) shadow.ellipse(0, 0, 38, 14).stroke({ color: VERMILION, width: 4 });
  const body = standingSprite(bodyUrl(actor.body, actor.profession), { x: 0, y: 4 });
  const name = label(actor.name, isMe);
  name.position.set(0, 12);
  root.addChild(shadow, body, name);
  return { actor, root, body };
}

class PixiView implements WorldView {
  private world: World | undefined;
  private camera: Camera = { scale: 1, offset: { x: 0, y: 0 } };
  private readonly land = new Container();
  private readonly standing = new Container({ sortableChildren: true });
  private readonly marker = new Graphics().ellipse(0, 0, 22, 9).stroke({ color: VERMILION, width: 4 });
  private readonly stage = new Container();
  private readonly watcher: ResizeObserver;
  private figures: ReadonlyMap<string, Figure> = new Map();
  private readonly isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private readonly app: Application, host: HTMLElement) {
    this.stage.addChild(this.land, this.marker, this.standing);
    app.stage.addChild(this.stage);
    this.watcher = new ResizeObserver(() => app.renderer.resize(host.clientWidth, host.clientHeight));
    this.watcher.observe(host);
  }

  draw(world: World, now: number): void {
    if (world !== this.world) this.showMap(world);
    this.syncFigures(world, now);
    const { me } = world;
    this.marker.visible = isWalking(me);
    this.marker.position.set(me.to.x, me.to.y);
    this.camera = cameraFor(me.at, this.app.screen, world.map);
    this.stage.scale.set(this.camera.scale);
    this.stage.position.set(this.camera.offset.x, this.camera.offset.y);
    this.app.render();
  }

  toMap(point: Point): Point {
    return toMap(point, this.camera);
  }

  destroy(): void {
    this.watcher.disconnect();
    this.app.destroy({ removeView: true }, { children: true });
  }

  private showMap(world: World): void {
    this.world = world;
    this.figures = new Map();
    for (const child of [...this.land.removeChildren(), ...this.standing.removeChildren()]) {
      child.destroy({ children: true });
    }
    const { map } = world;
    const ground = new Graphics()
      .rect(0, 0, map.width, map.height)
      .fill(groundColor(map.id))
      .rect(6, 6, map.width - 12, map.height - 12)
      .stroke({ color: INK, width: 12 });
    this.land.addChild(ground);
    for (const item of scatter(map.id, map)) {
      const drawing = item.pick < 0.68 ? scenery.grass : item.pick < 0.88 ? scenery.stone : scenery.lotus;
      this.land.addChild(standingSprite(artUrl(drawing), item));
    }
    for (const gate of map.gates) {
      const name = label(mapName(gate.toMapId), false);
      name.position.set(gate.x, gate.y + 6);
      this.land.addChild(name);
      this.standing.addChild(standingSprite(artUrl(scenery.gate), gate));
    }
  }

  private syncFigures(world: World, now: number): void {
    const everyone = world.everyone;
    const present = new Set(everyone.map((track) => track.actor.id));
    for (const [id, figure] of this.figures) {
      if (!present.has(id)) figure.root.destroy({ children: true });
    }
    this.figures = new Map(
      everyone.map((track) => [track.actor.id, this.poseFigure(track, track === world.me, now)]),
    );
  }

  private poseFigure(track: Track, isMe: boolean, now: number): Figure {
    const known = this.figures.get(track.actor.id);
    if (known && known.actor !== track.actor) known.root.destroy({ children: true });
    const figure = known?.actor === track.actor ? known : figureOf(track.actor, isMe);
    if (figure !== known) this.standing.addChild(figure.root);
    const isBobbing = isWalking(track) && !this.isCalm;
    figure.body.y = 4 - (isBobbing ? Math.abs(Math.sin(now / BOB_PERIOD_MS)) * BOB_HEIGHT : 0);
    figure.body.scale.x = (track.facesLeft ? -1 : 1) / ART_SCALE;
    figure.root.position.set(track.at.x, track.at.y);
    figure.root.zIndex = track.at.y;
    return figure;
  }
}

export async function createPixiView(host: HTMLElement): Promise<WorldView> {
  const app = new Application();
  await Promise.all([
    app.init({
      preference: "webgl",
      width: host.clientWidth,
      height: host.clientHeight,
      resolution: Math.min(window.devicePixelRatio, 2),
      autoDensity: true,
      antialias: true,
      background: 0x2b2420,
      autoStart: false,
      sharedTicker: false,
    }),
    document.fonts.load(`600 19px "${LABEL_FONT}"`, FONT_SAMPLE).catch(() => undefined),
  ]);
  host.append(app.canvas);
  return new PixiView(app, host);
}
