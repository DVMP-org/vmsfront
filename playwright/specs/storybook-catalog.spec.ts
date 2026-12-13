import { expect, test } from "../fixtures/test";

const storybookBaseUrl = process.env.STORYBOOK_BASE_URL;

test.describe("@storybook component and feature catalog", () => {
  test.skip(!storybookBaseUrl, "Set STORYBOOK_BASE_URL to the running Storybook server.");

  test("renders the financial alert chart story", async ({ page }) => {
    await page.goto(
      `${storybookBaseUrl}/?path=/story/features-charts-and-operational-layouts--financial-alert-chart`,
    );

    const preview = page.frameLocator("#storybook-preview-iframe");
    await expect(
      preview.getByRole("heading", { name: "Outstanding balance trend" }),
    ).toBeVisible();
    await expect(preview.getByText("Collected", { exact: true }).first()).toBeVisible();
    await expect(preview.getByText("View chart data", { exact: true })).toBeVisible();
  });
});
