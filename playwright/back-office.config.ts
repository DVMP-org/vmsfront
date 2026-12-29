import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

const platformAdminRoot = resolve(__dirname, "../../vms-platform-admin");
const baseURL = process.env.BACK_OFFICE_BASE_URL || "http://127.0.0.1:8090";

export default defineConfig({
  testDir: "./specs",
  testMatch: "back-office.spec.ts",
  fullyParallel: true,
  reporter: "list",
  timeout: 30_000,
  expect: { timeout: 8_000 },
  outputDir: "./evidence/artifacts/back-office",
  use: { baseURL, trace: "retain-on-failure", screenshot: "off" },
  projects: [
    {
      name: "desktop-chromium",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
  ],
  webServer: {
    command: "npm run dev",
    cwd: platformAdminRoot,
    url: `${baseURL}/back-office/api/health`,
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: 480_000,
  },
});
