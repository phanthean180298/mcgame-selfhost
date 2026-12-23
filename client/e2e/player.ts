import { expect, type Browser, type Page, type WebSocketRoute } from "@playwright/test";
import type { ActorMoved, Bag, EventMessage, Gate, MapInfo, ReplyMessage, WorldEntered } from "@protocol";
import { cameraFor } from "../src/world/camera.ts";
import type { Point } from "../src/world/geometry.ts";

/** Local accounts from docs/protocol/README.md. They do not exist in production. */
const PASSWORD = process.env.E2E_PASSWORD ?? "123456";
const SHOTS = process.env.E2E_SHOTS;

export class Player {
  readonly events: EventMessage[] = [];
  readonly refusals: { op: string; code: string }[] = [];
  readonly errors: string[] = [];
  at: Point = { x: 0, y: 0 };
  map!: MapInfo;
  id = "";
  bag: Bag | undefined;
  defense = 0;
  levels = { entered: 0, own: 0 };
  route!: WebSocketRoute;
  connections = 0;

  private constructor(readonly page: Page) {}

  static async open(browser: Browser): Promise<Player> {
    const context = await browser.newContext();
    const player = new Player(await context.newPage());
    await player.page.routeWebSocket(/\/play$/, (route) => player.watch(route));
    player.page.on("pageerror", (error) => player.errors.push(error.message));
    player.page.on("console", (line) => line.type() === "error" && player.errors.push(line.text()));
    await player.page.goto("/");
    return player;
  }

  async signIn(username: string, password = PASSWORD): Promise<void> {
    await this.page.getByLabel("Tài khoản").fill(username);
    await this.page.getByLabel("Mật khẩu").fill(password);
    await this.shot(`${username}-sign-in`);
    await this.page.getByRole("button", { name: "Đăng nhập" }).tap();
    const chooser = this.page.getByRole("heading", { name: "Chọn nhân vật" });
    const takeOver = this.page.getByRole("button", { name: "Vào ở đây" });
    await expect(chooser.or(takeOver)).toBeVisible();
    if (await takeOver.isVisible()) {
      // The test before this one used the same account and the server has not noticed its end yet.
      expect(this.refusals.splice(0)).toEqual([{ op: "session.sign_in", code: "already_online" }]);
      console.log(`${username}: taken over`);
      await takeOver.tap();
      await expect(chooser).toBeVisible();
    }
    await this.shot(`${username}-characters`);
  }

  async enter(): Promise<void> {
    await this.page.getByRole("button", { name: "Vào chơi" }).first().tap();
    await expect(this.page.locator("canvas")).toBeVisible();
  }

  async tapMap(target: Point): Promise<void> {
    const screen = this.page.viewportSize()!;
    const { scale, offset } = cameraFor(this.at, screen, this.map);
    const x = Math.min(Math.max(target.x * scale + offset.x, 60), screen.width - 130);
    const y = Math.min(Math.max(target.y * scale + offset.y, 90), screen.height - 100);
    await this.page.touchscreen.tap(x, y);
  }

  nearestGate(isWanted: (gate: Gate) => boolean): Gate {
    const away = (gate: Gate): number => Math.hypot(gate.x - this.at.x, gate.y - this.at.y);
    const [gate] = this.map.gates.filter(isWanted).sort((g, h) => away(g) - away(h));
    if (!gate) throw new Error(`map ${this.map.id} has no such gate`);
    return gate;
  }

  /** Walks until the gate's button shows, then presses it. A tap on the gate itself passes it too. */
  async passGate(gate: Gate): Promise<void> {
    const button = this.page.getByRole("button", { name: `Qua cổng: Vùng đất số ${gate.toMapId}`, exact: true });
    await expect(async () => {
      if (this.map.id === gate.toMapId) return;
      if (await this.isFighting()) await this.escape();
      if (await button.isVisible()) await button.tap({ timeout: 1000 });
      else await this.tapMap(gate);
      await expect.poll(() => this.map.id, { timeout: 1500 }).toBe(gate.toMapId);
    }).toPass({ timeout: 30_000 });
  }

  isFighting(): Promise<boolean> {
    return this.page.locator(".battle").isVisible();
  }

  async escape(): Promise<void> {
    const proceed = this.page.getByRole("button", { name: "Tiếp tục" });
    await expect(async () => {
      const run = this.page.getByRole("button", { name: "Chạy" });
      if (await run.isEnabled({ timeout: 200 }).catch(() => false)) await run.tap();
      await expect(proceed).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 15_000 });
    await this.closeSummary();
  }

  /** The scene leaves with the next frame; until then a test would take it for the next battle. */
  async closeSummary(): Promise<void> {
    await this.page.getByRole("button", { name: "Tiếp tục" }).tap();
    await expect(this.page.locator(".battle")).toBeHidden();
  }

  /** Attacks every round until the summary is on screen. */
  async fightOn(): Promise<void> {
    const attack = this.page.getByRole("button", { name: "Đánh", exact: true });
    const proceed = this.page.getByRole("button", { name: "Tiếp tục" });
    await expect(async () => {
      if (await proceed.isVisible()) return;
      if (await attack.isEnabled({ timeout: 200 }).catch(() => false)) await attack.tap();
      await expect(proceed).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 60_000, intervals: [50] });
  }

  /** Walks back and forth until the server starts a battle. */
  async findBattle(): Promise<void> {
    const middle = { x: this.map.width / 2, y: this.map.height / 2 };
    let turn = 0;
    await expect(async () => {
      if (await this.isFighting()) return;
      await this.tapMap({ x: middle.x + (turn++ % 2 ? 300 : -300), y: middle.y });
      await expect(this.page.locator(".battle")).toBeVisible({ timeout: 1500 });
    }).toPass({ timeout: 45_000, intervals: [50] });
  }

  async shot(name: string): Promise<void> {
    if (SHOTS) await this.page.screenshot({ path: `${SHOTS}/${name}.png`, scale: "css" });
  }

  lastMoveOf(id: string): ActorMoved | undefined {
    return this.events.filter((event) => event.event === "world.actor_moved").map((event) => event.data).findLast((move) => move.actorId === id);
  }

  private watch(route: WebSocketRoute): void {
    this.route = route;
    this.connections++;
    const server = route.connectToServer();
    const pending = new Map<number, { op: string; data: unknown }>();
    route.onMessage((raw) => {
      const request = JSON.parse(String(raw));
      pending.set(request.id, request);
      server.send(raw);
    });
    server.onMessage((raw) => {
      const message = JSON.parse(String(raw)) as EventMessage | ReplyMessage;
      if ("event" in message) this.note(message);
      else {
        const request = pending.get(message.replyTo);
        if (!message.ok) this.refusals.push({ op: request?.op ?? "?", code: message.error.code });
        else if (request?.op.startsWith("bag.")) this.bag = message.data as Bag;
        else if (request?.op === "world.move") this.at = request.data as Point;
      }
      route.send(raw);
    });
  }

  private note(event: EventMessage): void {
    this.events.push(event);
    if (event.event === "self.changed") {
      this.defense = event.data.defense;
      this.levels = { ...this.levels, own: event.data.level };
    }
    if (event.event !== "world.entered") return;
    const { map, self }: WorldEntered = event.data;
    this.map = map;
    this.id = self.id;
    this.levels = { ...this.levels, entered: self.level };
    this.at = { x: self.x, y: self.y };
  }
}
