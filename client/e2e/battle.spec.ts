import { expect, test } from "@playwright/test";
import { Player } from "./player.ts";

const HUNTING_MAP = 2;

test("a battle survives a lost connection and is fought to its end", async ({ browser }) => {
  const player = await Player.open(browser);
  const { page } = player;
  await player.signIn("client1");
  await player.enter();
  await page.waitForTimeout(1200);
  if (await player.isFighting()) await player.escape();
  const goSafe = page.locator(".fallen button");
  if (await goSafe.isVisible()) await goSafe.tap();
  if (player.map.id !== HUNTING_MAP) await player.passGate(player.nearestGate((gate) => gate.toMapId === HUNTING_MAP));
  await player.findBattle();
  await player.shot("battle");

  await expect(page.getByRole("button", { name: "Đánh", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Chiêu", exact: true }).tap();
  await player.shot("battle-skills");
  await page.getByRole("button", { name: "Quay lại" }).tap();

  await player.route.close({ code: 4000 });
  await expect(page.getByText("Đang nối lại")).toBeVisible();
  await expect
    .poll(() => player.events.filter((event) => event.event === "battle.started").at(-1)?.data, { timeout: 15_000 })
    .toMatchObject({ resumed: true });

  const proceed = page.getByRole("button", { name: "Tiếp tục" });
  await page.getByRole("button", { name: "Chiêu", exact: true }).tap();
  await page.getByRole("button", { name: /^Chiêu số/ }).first().tap();
  await expect.poll(() => player.events.some((event) => event.event === "battle.round")).toBe(true);
  await player.shot("battle-hit");
  await player.fightOn();
  await player.shot("battle-end");
  await proceed.tap();
  await expect(page.locator(".battle")).toBeHidden();

  await page.getByRole("button", { name: "Túi đồ" }).tap();
  await page.waitForTimeout(800);
  const item = page.locator(".item").first();
  if (await item.isVisible()) await item.tap();
  await player.shot("bag");
  await page.getByRole("button", { name: "Đóng" }).tap();
  if (await goSafe.isVisible()) await goSafe.tap();
  await player.passGate(player.nearestGate((gate) => gate.toMapId === 1));
  expect(player.levels.entered).toBe(player.levels.own);

  if (process.env.E2E_LOG) console.log(JSON.stringify(player.events.filter((event) => event.event !== "world.actor_moved")).slice(0, 5000));
  expect(player.refusals).toEqual([]);
  expect(player.errors).toEqual([]);
});
