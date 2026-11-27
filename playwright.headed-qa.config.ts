/** Local-only Headed Chrome QA & Visual Craft verification config (excluded from CI/PR). */
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/headed-qa",
  timeout: 420_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: "http://127.0.0.1:4173",
    actionTimeout: 12_000,
    channel: "chrome",
    headless: false,
    video: "on",
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--use-gl=angle", "--use-angle=d3d11", "--enable-webgl", "--ignore-gpu-blocklist"],
    },
  },
  projects: [
    {
      name: "desktop-qa",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } },
    },
    {
      name: "mobile-qa",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: {
    command: "node scripts/preview-prod.mjs",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      WORLD_SEED: "1337",
      PREVIEW_PORT: "4173",
      PREVIEW_GAME_PORT: "4174",
      WORLD_SAVE_PATH: "none",
      ADMIN_TOKEN: "e2e-test-token",
    },
  },
});
