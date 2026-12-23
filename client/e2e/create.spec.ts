import { expect, test } from "@playwright/test";

const SHOTS = process.env.E2E_SHOTS;

/** Uses a name of spaces only, which the server refuses, so that no character is added to the shared test account. */
test("a bad name is refused, and the button waits before the next try", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Tài khoản").fill("admin2");
  await page.getByLabel("Mật khẩu").fill(process.env.E2E_PASSWORD ?? "123456");
  await page.getByRole("button", { name: "Đăng nhập" }).tap();
  await page.getByRole("button", { name: "Tạo nhân vật" }).tap();
  await page.getByLabel("Tên nhân vật").fill("   ");
  await page.getByRole("radio", { name: "Phái Sáo" }).tap();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/create.png`, scale: "css" });
  await page.getByRole("button", { name: "Tạo", exact: true }).tap();
  await expect(page.getByRole("alert")).toHaveText("Tên này không dùng được. Hãy chọn tên khác.");
  await expect(page.getByRole("button", { name: /Chờ \d giây/ })).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/create-portrait.png`, scale: "css" });
  const isWide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(isWide).toBe(false);
});
