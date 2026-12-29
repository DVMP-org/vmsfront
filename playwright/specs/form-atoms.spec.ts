import { expect, test } from "../fixtures/test";

test.describe("@canonical @design-system form atoms", () => {
  test("renders field labels, help text and the shared error state", async ({
    page,
    scenario,
  }) => {
    await page.goto("/design-system/");

    await expect(
      page.getByRole("heading", { name: "Labels stay visible." }),
    ).toBeVisible();

    const fields = page.locator(".gallery-form");
    const propertyName = fields.getByLabel("Property name");
    await expect(propertyName).toBeVisible();
    await expect(propertyName).toHaveAccessibleDescription(
      "Shown to people with access to this property.",
    );

    const workspaceUrl = fields.getByLabel(/Workspace URL/);
    await expect(workspaceUrl).toHaveAttribute("aria-invalid", "true");
    await expect(workspaceUrl).toHaveAccessibleDescription(
      "That URL is already used by another property.",
    );

    const alert = fields.getByRole("alert");
    await expect(alert).toHaveCount(1);
    await expect(alert).toHaveText(
      "That URL is already used by another property.",
    );
    await expect(alert.locator("svg")).toBeVisible();

    const dangerColor = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--vms-danger)";
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    const control = workspaceUrl.locator("xpath=..");
    await expect(control).toHaveCSS("border-color", dangerColor);
    await expect(control).toHaveCSS(
      "background-color",
      await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.backgroundColor = "var(--vms-danger-subtle)";
        document.body.appendChild(probe);
        const color = getComputedStyle(probe).backgroundColor;
        probe.remove();
        return color;
      }),
    );
    const labelColor = await workspaceUrl
      .locator("xpath=..")
      .locator("xpath=..")
      .locator("label")
      .evaluate((label) => getComputedStyle(label).color);
    expect(labelColor).toBe(dangerColor);

    await scenario.step("Form atom fields with invalid input", async () => {
      await fields.scrollIntoViewIfNeeded();
      await expect(workspaceUrl).toBeVisible();
      await expect(alert).toBeVisible();
    });
    await scenario.captureElement(fields, "Fields error state");
  });
});
