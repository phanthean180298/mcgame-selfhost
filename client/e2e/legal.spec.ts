import { expect, test } from "@playwright/test";
import type { EventMessage } from "@protocol";
import { Player } from "./player.ts";

const HUNTING_MAP = 2;

/** The rating comes from the server. The warnings take an hour of play, so they are put on the wire here. */
test("the age rating is on every screen, warnings show in a battle, and the end of play time is final", async ({ browser }) => {
  const a = await Player.open(browser);
  const push = (event: EventMessage): void => a.route.send(JSON.stringify(event));
  const rating = a.page.locator(".age-rating");
  await expect(rating).toHaveText(/^\d+\+$/);
  await a.signIn("client1");
  await expect(rating).toBeVisible();
  await a.enter();
  await a.page.waitForTimeout(800);
  await a.shot("rated-world");
  if (await a.isFighting()) await a.escape();
  if (a.map.id !== HUNTING_MAP) await a.passGate(a.nearestGate((gate) => gate.toMapId === HUNTING_MAP));
  await a.findBattle();
  await expect(rating).toBeVisible();

  const warnings = ["Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe.", "Bạn còn 5 phút chơi hôm nay."];
  for (const text of warnings) push({ event: "notice", data: { text } });
  for (const text of warnings) await expect(a.page.getByText(text)).toBeInViewport();
  await a.shot("warnings-battle");
  await a.page.setViewportSize({ width: 375, height: 760 });
  await a.page.waitForTimeout(500);
  await a.shot("warnings-battle-portrait");
  for (const text of warnings) await a.page.locator(".notice", { hasText: text }).getByRole("button").tap();
  await a.escape();
  await a.page.waitForTimeout(500);
  await a.shot("rated-world-portrait");
  await a.page.getByRole("button", { name: "Túi đồ" }).tap();
  await a.shot("rated-bag-portrait");
  await a.page.setViewportSize({ width: 844, height: 390 });

  push({ event: "session.ended", data: { reason: "play_time_over" } });
  await expect(a.page.getByText("60 phút mỗi ngày")).toBeVisible();
  await expect(rating).toBeVisible();
  await a.shot("play-time-over");
  const { connections } = a;
  await a.page.waitForTimeout(3000);
  expect(a.connections).toBe(connections);
  expect(a.errors).toEqual([]);
});
