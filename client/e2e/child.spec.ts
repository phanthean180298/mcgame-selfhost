import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { Player } from "./player.ts";

const PASSWORD = "thu-nghiem-1";

/** The documented command of docs/protocol/README.md: seconds played today by `client_child`. */
function setPlayed(seconds: number): void {
  const sql = `insert into public.play_time (account_id, day, seconds) select id, (now() at time zone 'Asia/Ho_Chi_Minh')::date, ${seconds} from public.accounts where username = 'client_child' on conflict (account_id, day) do update set seconds = excluded.seconds`;
  execFileSync("docker", ["exec", "supabase-db", "psql", "-U", "postgres", "-d", "postgres", "-c", sql]);
}

/** Takes about five minutes and writes to the local database, so it runs only when asked for: E2E_CHILD=1. */
test("a player under 18 is warned, stopped when the day's time is over, and refused until tomorrow", async ({ browser }) => {
  test.skip(!process.env.E2E_CHILD, "set E2E_CHILD=1 to run it");
  test.setTimeout(420_000);
  setPlayed(0);
  try {
    const child = await Player.open(browser);
    const { page } = child;
    const notices = (): string[] => child.events.filter((event) => event.event === "notice").map((event) => event.data.text);
    await child.signIn("client_child", PASSWORD);
    if (await page.getByRole("button", { name: "Vào chơi" }).count() === 0) {
      await page.getByRole("button", { name: "Tạo nhân vật" }).tap();
      await page.getByLabel("Tên nhân vật").fill("Bé Sen");
      await page.getByRole("button", { name: "Tạo", exact: true }).tap();
    }
    await child.enter();
    await page.waitForTimeout(1500);

    setPlayed(3280);
    await expect(page.locator(".notice")).toBeInViewport({ timeout: 90_000 });
    console.log("notices:", notices());
    await child.shot("child-warning");

    setPlayed(3450);
    await expect(page.getByText("60 phút mỗi ngày")).toBeVisible({ timeout: 240_000 });
    await child.shot("child-over");
    const { connections } = child;
    await page.waitForTimeout(5000);
    expect(child.connections, "no reconnect on its own").toBe(connections);
    console.log("notices:", notices(), child.events.filter((event) => event.event === "session.ended").map((event) => event.data));

    await page.getByRole("button", { name: "Đăng nhập lại" }).tap();
    await page.getByLabel("Tài khoản").fill("client_child");
    await page.getByLabel("Mật khẩu").fill(PASSWORD);
    await page.getByRole("button", { name: "Đăng nhập" }).tap();
    await expect(page.getByText("Hãy quay lại sau 0 giờ")).toBeVisible();
    await child.shot("child-refused");
    expect(child.refusals).toEqual([{ op: "session.sign_in", code: "play_time_over" }]);
    expect(child.errors).toEqual([]);
  } finally {
    setPlayed(0);
  }
});
