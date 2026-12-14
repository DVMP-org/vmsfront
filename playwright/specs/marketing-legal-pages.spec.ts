import { expect, test } from "../fixtures/test";

test.describe("Public legal pages", () => {
  test("privacy page is linked from the marketing footer", async ({ page }) => {
    await page.goto("/privacy/");

    await expect(
      page.getByRole("heading", { name: "Privacy notice", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Your privacy rights" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "support@enfoldapi.to" }),
    ).toHaveAttribute("href", "mailto:support@enfoldapi.to");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/privacy\/$/,
    );
    await expect(
      page.getByRole("contentinfo").getByRole("link", {
        name: "Terms",
      }),
    ).toHaveAttribute("href", "/terms/");
  });

  test("terms page is linked from the marketing footer", async ({ page }) => {
    await page.goto("/terms/");

    await expect(
      page.getByRole("heading", { name: "Terms of use", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Organization content and responsibilities",
      }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/terms\/$/,
    );
    await expect(
      page.getByRole("contentinfo").getByRole("link", {
        name: "Privacy",
      }),
    ).toHaveAttribute("href", "/privacy/");
  });
});
