import { expect, test as base, type Locator } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, sep } from "node:path";

function safeSegment(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "scenario"
  );
}

type ScreenshotFixtures = {
  scenarioScreenshot: void;
  scenario: ScenarioRecorder;
};

type ScenarioRecorder = {
  capture: (name: string) => Promise<void>;
  captureElement: (locator: Locator, name: string) => Promise<void>;
  step: (name: string, action: () => Promise<void>) => Promise<void>;
};

export const test = base.extend<ScreenshotFixtures>({
  scenario: async ({ page }, use, testInfo) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) =>
      pageErrors.push(error.stack || error.message),
    );

    const screenshotPathFor = (name: string) => {
      const specPath = relative(
        resolve(__dirname, "..", "specs"),
        testInfo.file,
      )
        .split(sep)
        .map(safeSegment)
        .join(sep);
      const title = testInfo.titlePath.map(safeSegment).join("--");
      return resolve(
        __dirname,
        "..",
        "evidence",
        "scenarios",
        safeSegment(testInfo.project.name),
        specPath.replace(/\.spec\.ts$/, ""),
        `${title}--${safeSegment(name)}.png`,
      );
    };

    const saveScreenshot = async (name: string, screenshot: Buffer) => {
      const screenshotPath = screenshotPathFor(name);
      await mkdir(dirname(screenshotPath), { recursive: true });
      await writeFile(screenshotPath, screenshot);
      await testInfo.attach(`scenario-${safeSegment(name)}`, {
        body: screenshot,
        contentType: "image/png",
      });
    };

    const capture = async (name: string) => {
      if (page.isClosed()) {
        throw new Error(
          "Scenario screenshot could not be captured: page closed",
        );
      }

      await page.evaluate(() => window.scrollTo(0, 0));
      const screenshot = await page.screenshot({
        fullPage: true,
        animations: "disabled",
      });
      await saveScreenshot(name, screenshot);
    };

    const captureElement = async (locator: Locator, name: string) => {
      if (page.isClosed()) {
        throw new Error(
          "Scenario screenshot could not be captured: page closed",
        );
      }

      await locator.scrollIntoViewIfNeeded();
      const screenshot = await locator.screenshot({ animations: "disabled" });
      await saveScreenshot(name, screenshot);
    };

    await use({
      capture,
      captureElement,
      step: async (name, action) => {
        await base.step(name, action);
        await capture(name);
      },
    });

    if (testInfo.status !== testInfo.expectedStatus && pageErrors.length) {
      await testInfo.attach("browser-page-errors", {
        body: pageErrors.join("\n\n"),
        contentType: "text/plain",
      });
    }
  },
  scenarioScreenshot: [
    async ({ scenario }, use, testInfo) => {
      await use();
      // A test skipped inside its body still tears fixtures down; do not capture
      // a blank page as if it were the final state.
      if (testInfo.status === "skipped") return;
      await scenario.capture("final");
    },
    { auto: true },
  ],
});

export { expect };
