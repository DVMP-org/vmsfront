import { defineConfig, devices } from "@playwright/test";
import * as dotenv from "dotenv";
import { resolve } from "node:path";

const playwrightDir = __dirname;
const projectRoot = resolve(playwrightDir, "..");
dotenv.config({ path: resolve(playwrightDir, ".env") });
dotenv.config({ path: resolve(projectRoot, ".env.local") });

const apiBaseURL = process.env.E2E_API_BASE_URL;
if (!apiBaseURL) {
  throw new Error(
    "Set E2E_API_BASE_URL to the real API instance before running API E2E tests.",
  );
}

const apiHostname = new URL(apiBaseURL).hostname;
const isLocalApi = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(
  apiHostname,
);
if (!isLocalApi && process.env.E2E_API_ALLOW_REMOTE_WRITES !== "1") {
  throw new Error(
    "API E2E tests create persistent accounts and tenant data. For an isolated non-local environment, set E2E_API_ALLOW_REMOTE_WRITES=1 explicitly.",
  );
}

export default defineConfig({
  testDir: "./specs/api-live",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: 1,
  reporter: process.env.CI
    ? [["dot"], ["html", { outputFolder: "api-live-report", open: "never" }]]
    : [
        ["list"],
        ["html", { outputFolder: "api-live-report", open: "on-failure" }],
      ],
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    ...devices["Desktop Chrome"],
    baseURL: apiBaseURL,
    trace: "retain-on-failure",
    screenshot: "off",
    navigationTimeout: 30_000,
    actionTimeout: 15_000,
  },
  outputDir: "./evidence/api-live-artifacts",
  projects: [{ name: "api-live", use: { ...devices["Desktop Chrome"] } }],
});
