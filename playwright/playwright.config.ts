import { defineConfig, devices } from "@playwright/test";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import * as dotenv from "dotenv";

const projectRoot = resolve(__dirname, "..");
dotenv.config({ path: resolve(__dirname, ".env") });
dotenv.config({ path: resolve(projectRoot, ".env.local") });
const localNext = resolve(projectRoot, "node_modules/next/dist/bin/next");
const sharedNext = resolve(
  projectRoot,
  "../../node_modules/next/dist/bin/next",
);
const nextBin = existsSync(localNext) ? localNext : sharedNext;
const configuredBaseURL = process.env.VMS_BASE_URL;
const configuredPort = configuredBaseURL
  ? new URL(configuredBaseURL).port
  : undefined;
const webPort = process.env.E2E_WEB_PORT || configuredPort || "3106";
// `localhost` cannot hold a Domain cookie, so tenant requests would lose the
// auth token. lvh.me resolves to 127.0.0.1 and supports `.lvh.me` cookies.
const defaultBaseDomain = "lvh.me";
const webBaseURL =
  configuredBaseURL || `http://${defaultBaseDomain}:${webPort}`;
const e2eBuildDir = process.env.E2E_BUILD_DIR || ".next-e2e";
if (!/^\.next-e2e(?:-[a-z0-9]+(?:-[a-z0-9]+)*)?$/.test(e2eBuildDir)) {
  throw new Error(
    "E2E_BUILD_DIR must be .next-e2e or a .next-e2e-* directory name",
  );
}

export default defineConfig({
  testDir: "./specs",
  testIgnore: ["**/api-live/**"],
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 1 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 2 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: process.env.CI
    ? [
        ["dot"],
        ["list"],
        ["github"],
        ["html", { outputFolder: "playwright-report", open: "never" }],
      ]
    : [["html", { open: "on-failure" }], ["list"]],

  timeout: 90_000,
  expect: {
    timeout: Number(process.env.PLAYWRIGHT_EXPECT_TIMEOUT) || 10_000,
  },
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: webBaseURL,
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: "retain-on-failure",
    launchOptions: {
      args: [
        "--disable-features=SameSiteByDefaultCookies,CookiesWithoutSameSiteMustBeSecure",
        ...(process.env.PLAYWRIGHT_HOST_RESOLVER_RULES
          ? [
              `--host-resolver-rules=${process.env.PLAYWRIGHT_HOST_RESOLVER_RULES}`,
            ]
          : []),
      ],
    },
    video: {
      mode: "retain-on-failure",
      size: { width: 1920, height: 1080 },
    },
    screenshot: "off",
    navigationTimeout: 30_000,
    actionTimeout: 15_000,
    testIdAttribute: "data-testid",
  },
  outputDir: "./evidence/artifacts",

  /* Configure projects for major browsers */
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
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
      },
    },
    {
      name: "desktop-webkit",
      grepInvert: /@collections/,
      use: {
        ...devices["Desktop Safari"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "mobile-webkit",
      grepInvert: /@collections/,
      use: {
        ...devices["iPhone 13"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
  webServer: {
    command: `node "${nextBin}" build && rm -rf ${e2eBuildDir}/standalone/${e2eBuildDir}/static ${e2eBuildDir}/standalone/public && mkdir -p ${e2eBuildDir}/standalone/${e2eBuildDir}/static ${e2eBuildDir}/standalone/public && cp -R ${e2eBuildDir}/static/. ${e2eBuildDir}/standalone/${e2eBuildDir}/static/ && cp -R public/. ${e2eBuildDir}/standalone/public/ && PORT=${webPort} HOSTNAME=0.0.0.0 node ${e2eBuildDir}/standalone/server.js`,
    cwd: projectRoot,
    url: `${webBaseURL}/auth/login`,
    reuseExistingServer: process.env.E2E_REUSE_SERVER === "1",
    timeout: 480_000,
    env: {
      NEXT_PUBLIC_API_URL: process.env.API_BASE_URL || "https://enfoldapi.to",
      NEXT_PUBLIC_BASE_DOMAIN: process.env.VMS_BASE_DOMAIN || defaultBaseDomain,
      NEXT_PUBLIC_ENFORCE_SUBSCRIPTIONS: "false",
      NEXT_PUBLIC_AI_ASSISTANT_ENABLED:
        process.env.NEXT_PUBLIC_AI_ASSISTANT_ENABLED || "false",
      PORT: webPort,
      HOSTNAME: "0.0.0.0",
      NEXT_TELEMETRY_DISABLED: "1",
      VMS_NEXT_DIST_DIR: e2eBuildDir,
    },
  },
  globalSetup: "./globalSetup.ts",
});
