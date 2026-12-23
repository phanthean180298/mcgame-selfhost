import { expect, test } from "@playwright/test";
import { Player } from "./player.ts";

test("two players sign in, see each other walk, pass a gate and survive a lost connection", async ({ browser }) => {
  const a = await Player.open(browser);
  const b = await Player.open(browser);
  await a.signIn("client1");
  await a.enter();
  await b.signIn("client2");
  await b.enter();
  if (a.map.id !== b.map.id) await a.passGate(a.nearestGate((gate) => gate.toMapId === b.map.id));
  expect(b.map.id, "the test characters must start on the same map or one gate apart").toBe(a.map.id);
  await expect(a.page.getByText("1 người khác ở đây")).toBeVisible();

  await a.page.getByRole("button", { name: "Chat" }).tap();
  const line = `chào ${Date.now() % 10_000}`;
  await a.page.getByLabel("Lời nhắn").fill(line);
  await a.page.getByRole("button", { name: "Gửi" }).tap();
  await expect(a.page.getByRole("log")).toContainText(line);
  await expect(b.page.locator(".recent")).toContainText(line);
  await a.shot("chat");
  await a.page.getByRole("button", { name: "Đóng" }).tap();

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
  expect([...a.errors, ...b.errors]).toEqual([]);
});
