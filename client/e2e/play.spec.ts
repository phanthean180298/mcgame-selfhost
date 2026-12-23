import { expect, test, type Browser, type Page, type WebSocketRoute } from "@playwright/test";
import type { ActorMoved, EventMessage, Gate, MapInfo, ReplyMessage, WorldEntered } from "@protocol";
import { cameraFor } from "../src/world/camera.ts";
import type { Point } from "../src/world/geometry.ts";

/** Local accounts from docs/protocol/README.md. They do not exist in production. */
const PASSWORD = process.env.E2E_PASSWORD ?? "123456";
const SHOTS = process.env.E2E_SHOTS;

class Player {
  readonly events: EventMessage[] = [];
  readonly refusals: { op: string; code: string }[] = [];
  at: Point = { x: 0, y: 0 };
  map!: MapInfo;
  id = "";
  route!: WebSocketRoute;
  connections = 0;

  private constructor(readonly page: Page) {}

  static async open(browser: Browser): Promise<Player> {
    const context = await browser.newContext();
    const player = new Player(await context.newPage());
    await player.page.routeWebSocket(/\/play$/, (route) => player.watch(route));
    await player.page.goto("/");
    return player;
  }

  async signIn(username: string): Promise<void> {
    await this.page.getByLabel("Tài khoản").fill(username);
    await this.page.getByLabel("Mật khẩu").fill(PASSWORD);
    await this.shot(`${username}-sign-in`);
    await this.page.getByRole("button", { name: "Đăng nhập" }).tap();
    await expect(this.page.getByRole("heading", { name: "Chọn nhân vật" })).toBeVisible();
    await this.shot(`${username}-characters`);
  }

  async enter(): Promise<void> {
    await this.page.getByRole("button", { name: "Vào chơi" }).first().tap();
    await expect(this.page.locator("canvas")).toBeVisible();
  }

  async tapMap(target: Point): Promise<void> {
    const screen = this.page.viewportSize()!;
    const { scale, offset } = cameraFor(this.at, screen, this.map);
    const x = Math.min(Math.max(target.x * scale + offset.x, 60), screen.width - 60);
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
      if (await button.isVisible()) await button.tap({ timeout: 1000 });
      else await this.tapMap(gate);
      await expect.poll(() => this.map.id, { timeout: 1500 }).toBe(gate.toMapId);
    }).toPass({ timeout: 20_000 });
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
        else if (request?.op === "world.move") this.at = request.data as Point;
      }
      route.send(raw);
    });
  }

  private note(event: EventMessage): void {
    this.events.push(event);
    if (event.event !== "world.entered") return;
    const { map, self }: WorldEntered = event.data;
    this.map = map;
    this.id = self.id;
    this.at = { x: self.x, y: self.y };
  }
}

test("two players sign in, see each other walk, pass a gate and survive a lost connection", async ({ browser }) => {
  const a = await Player.open(browser);
  const b = await Player.open(browser);
  const errors: string[] = [];
  for (const { page } of [a, b]) {
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (line) => line.type() === "error" && errors.push(line.text()));
  }
  await a.signIn("admin1");
  await a.enter();
  await b.signIn("admin2");
  await b.enter();
  console.log("map", JSON.stringify(a.map), "a", a.at, "b on", b.map.id, b.at);
  if (a.map.id !== b.map.id) await a.passGate(a.nearestGate((gate) => gate.toMapId === b.map.id));
  expect(b.map.id, "the test characters must start on the same map or one gate apart").toBe(a.map.id);
  await expect(a.page.getByText("1 người khác ở đây")).toBeVisible();

  const start = a.at;
  const target = { x: start.x + (start.x > a.map.width / 2 ? -260 : 260), y: start.y };
  await a.tapMap(target);
  await expect.poll(() => Math.abs(a.at.x - target.x), { timeout: 10_000 }).toBeLessThan(3);
  await expect.poll(() => b.lastMoveOf(a.id)).toMatchObject({ ...a.at });
  await a.page.waitForTimeout(800);
  await a.shot("world-a");
  await b.shot("world-b");

  const besideA = { x: a.at.x - 130, y: a.at.y };
  await expect(async () => {
    await b.tapMap(besideA);
    await expect.poll(() => Math.hypot(b.at.x - besideA.x, b.at.y - besideA.y), { timeout: 1200 }).toBeLessThan(5);
  }).toPass({ timeout: 20_000 });
  await a.page.waitForTimeout(800);
  await a.shot("together");

  const home = a.map.id;
  await a.passGate(a.nearestGate((gate) => gate.toMapId !== home));
  await expect(b.page.getByText("Chỉ có bạn ở đây")).toBeVisible();
  await a.page.waitForTimeout(500);
  await a.shot("after-gate");

  const lastPlace = a.at;
  await a.route.close({ code: 4000 });
  await expect(a.page.getByText("Đang nối lại")).toBeVisible();
  await expect.poll(() => a.connections, { timeout: 15_000 }).toBeGreaterThan(1);
  await expect(a.page.getByText("Đang nối lại")).toBeHidden({ timeout: 15_000 });
  expect(a.at).toEqual(lastPlace);

  await a.passGate(a.nearestGate((gate) => gate.toMapId === home));
  await expect(b.page.getByText("1 người khác ở đây")).toBeVisible();

  expect([...a.refusals, ...b.refusals]).toEqual([]);
  expect(errors).toEqual([]);
});
