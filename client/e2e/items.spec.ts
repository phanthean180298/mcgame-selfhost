import type { Bag } from "@protocol";
import { expect, test, type Locator } from "@playwright/test";
import { Player } from "./player.ts";

const HUNTING_MAP = 2;
const MOST_BATTLES = 4;

test("real items: worn, taken off, drunk on the map and in battle", async ({ browser }) => {
  const player = await Player.open(browser);
  const { page } = player;
  const button = (name: string | RegExp): Locator => page.getByRole("button", { name, exact: typeof name === "string" });
  const bagNow = (): Bag["items"] => player.bag?.items ?? [];
  const potions = (): number =>
    bagNow().filter((item) => item.itemId === 1 && item.kind === "consumable").reduce((sum, item) => sum + item.count, 0);
  const gear = () => bagNow().find((item) => item.kind === "equipment" && item.itemId === 751);

  await player.signIn("client2");
  await player.enter();
  await page.waitForTimeout(1200);
  if (await player.isFighting()) await player.escape();
  if (await page.locator(".fallen button").isVisible()) await page.locator(".fallen button").tap();

  await button("Túi đồ").tap();
  await expect.poll(potions).toBeGreaterThan(0);
  await page.getByRole("button", { name: /^Trang bị số 751/ }).tap();
  if (gear()?.place === "worn") {
    await button("Cởi ra").tap();
    await expect.poll(() => gear()?.place).toBe("bag");
  }
  const defense = player.defense;
  await button("Mặc").tap();
  await expect.poll(() => gear()?.place, { message: "it is worn" }).toBe("worn");
  await expect.poll(() => player.defense).toBeGreaterThan(defense);
  await player.shot("bag-worn");
  await button("Cởi ra").tap();
  await expect.poll(() => gear()?.place).toBe("bag");
  await expect.poll(() => player.defense).toBe(defense);
  await button("Đóng").tap();

  if (player.map.id !== HUNTING_MAP) await player.passGate(player.nearestGate((gate) => gate.toMapId === HUNTING_MAP));
  let loot: string[] = [];
  for (let battle = 0; battle < MOST_BATTLES && loot.length === 0; battle++) {
    await player.findBattle();
    if (battle === 0) {
      const before = potions();
      await button("Thuốc").tap();
      await expect(page.locator(".commands")).not.toContainText("Đồ dùng số 3");
      await player.shot("battle-items");
      await page.getByRole("button", { name: /Đồ dùng số 1 / }).tap();
      await expect.poll(() => player.events.some((event) => event.event === "battle.round" && event.data.steps.some((step) => step.kind === "item"))).toBe(true);
      await player.shot("battle-potion");
      await player.fightOn();
      loot = await page.locator(".loot").allTextContents();
      if (loot.length > 0) await player.shot("loot");
      await button("Tiếp tục").tap();
      if (loot.length === 0) await expect.poll(potions).toBe(before - 1);
      continue;
    }
    await player.fightOn();
    loot = await page.locator(".loot").allTextContents();
    if (loot.length > 0) await player.shot("loot");
    await button("Tiếp tục").tap();
    if (await page.locator(".fallen button").isVisible({ timeout: 1500 })) await page.locator(".fallen button").tap();
  }
  console.log("loot:", loot, "potions:", potions());

  await button("Túi đồ").tap();
  await page.waitForTimeout(900);
  const before = potions();
  await page.getByRole("button", { name: /^Đồ dùng số 1 / }).first().tap();
  await expect(page.locator(".bag footer")).toContainText("hồi");
  await player.shot("bag-potion");
  await button("Dùng").tap();
  await expect.poll(potions).toBe(before - 1);
  await button("Đóng").tap();

  await player.passGate(player.nearestGate((gate) => gate.toMapId === 1));
  await expect.poll(() => player.levels.entered).toBe(player.levels.own);
  console.log("levels:", player.levels, "refusals:", JSON.stringify(player.refusals));
  expect(player.refusals).toEqual([]);
  expect(player.errors).toEqual([]);
});
