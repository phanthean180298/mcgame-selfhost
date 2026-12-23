import { defineConfig } from "@playwright/test";

/** Needs the game server of `make game up`. Uses the Chrome installed on this machine. */
export default defineConfig({
  testDir: "e2e",
  timeout: 100_000,
  workers: 1,
  reporter: "list",
  use: { actionTimeout: 5_000, baseURL: "http://127.0.0.1:5173", channel: "chrome", viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  webServer: { command: "pnpm dev", url: "http://127.0.0.1:5173", reuseExistingServer: true },
});
