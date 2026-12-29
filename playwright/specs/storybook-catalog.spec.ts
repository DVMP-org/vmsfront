import { expect, test } from "../fixtures/test";

const storybookBaseUrl = process.env.STORYBOOK_BASE_URL;

test.describe("@storybook component and feature catalog", () => {
  test.skip(
    !storybookBaseUrl,
    "Set STORYBOOK_BASE_URL to the running Storybook server.",
  );

  test("renders the financial alert chart story", async ({ page }) => {
    await page.goto(
      `${storybookBaseUrl}/?path=/story/features-charts-and-operational-layouts--financial-alert-chart`,
    );

    const preview = page.frameLocator("#storybook-preview-iframe");
    await expect(
      preview.getByRole("heading", { name: "Outstanding balance trend" }),
    ).toBeVisible();
    await expect(
      preview.getByText("Collected", { exact: true }).first(),
    ).toBeVisible();
    await expect(
      preview.getByText("View chart data", { exact: true }),
    ).toHaveCount(0);
  });

  test("registers a play function on every story", async ({ page }) => {
    const response = await page.request.get(`${storybookBaseUrl}/index.json`);
    expect(response.ok()).toBeTruthy();

    const index = await response.json();
    const entries = Object.values(index.entries) as Array<{
      id: string;
      type: string;
      tags?: string[];
    }>;
    const stories = entries.filter((entry) => entry.type === "story");
    const storiesWithPlay = stories.filter((story) =>
      story.tags?.includes("play-fn"),
    );

    expect(stories.length).toBeGreaterThan(0);
    expect(storiesWithPlay).toHaveLength(stories.length);

    await page.goto(
      `${storybookBaseUrl}/?path=/story/features-charts-and-operational-layouts--financial-alert-chart`,
    );
    await expect(
      page
        .frameLocator("#storybook-preview-iframe")
        .getByRole("heading", { name: "Outstanding balance trend" }),
    ).toBeVisible();
  });

  test("runs the play function for every registered story", async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const response = await page.request.get(`${storybookBaseUrl}/index.json`);
    expect(response.ok()).toBeTruthy();
    const index = await response.json();
    const stories = Object.values(index.entries).filter(
      (entry: { type: string }) => entry.type === "story",
    ) as Array<{ id: string }>;

    for (const story of stories) {
      await page.goto(
        `${storybookBaseUrl}/iframe.html?id=${story.id}&viewMode=story`,
        { waitUntil: "domcontentloaded" },
      );
      await expect(page.locator("#storybook-root > *").first()).toBeAttached();
      await expect(page.locator("body")).not.toContainText(
        "Couldn't find story matching",
      );
    }

    await page.goto(
      `${storybookBaseUrl}/?path=/story/features-charts-and-operational-layouts--financial-alert-chart`,
    );
    await expect(
      page
        .frameLocator("#storybook-preview-iframe")
        .getByRole("heading", { name: "Outstanding balance trend" }),
    ).toBeVisible();
  });

  test("runs the filter story interaction", async ({ page }) => {
    await page.goto(
      `${storybookBaseUrl}/?path=/story/patterns-data-table-filter-bar--more-filters-expanded`,
    );

    const preview = page.frameLocator("#storybook-preview-iframe");
    await expect(
      preview.getByText("Additional filters", { exact: true }),
    ).toBeVisible();
  });
});
