import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";

import type { Page, TestInfo } from "@playwright/test";

export async function captureEvidence(
  page: Page,
  testInfo: TestInfo,
  name: string,
) {
  const directory = resolve(process.cwd(), "evidence", "canonical");
  await mkdir(directory, { recursive: true });
  const project = testInfo.project.name.replace(/[^a-z0-9-]+/gi, "-");
  const file = resolve(directory, `${project}-${name}.png`);
  const screenshot = await page.screenshot({ path: file, fullPage: true });
  await testInfo.attach(`${testInfo.project.name}-${name}`, {
    body: screenshot,
    contentType: "image/png",
  });
  return file;
}
