import { expect, type Page } from "@playwright/test";

/**
 * Shared page actions for role-specific workflow journeys. Workspace shells
 * expose the same desktop sidebar and mobile drawer pattern with different
 * drawer titles, so navigation accepts the shell's drawer name.
 */
export class RoleJourneyPage {
  constructor(readonly page: Page) {}

  async open(tenant: string, path = "/") {
    await this.page.goto(`${tenant}${path}`);
  }

  async expectUrl(pattern: RegExp | string) {
    await expect(this.page).toHaveURL(pattern);
  }

  async expectHeading(name: string | RegExp) {
    await expect(
      this.page.getByRole("heading", { name, level: 1, exact: true }),
    ).toBeVisible();
  }

  async expectText(text: string | RegExp) {
    await expect(
      this.page.getByText(text).filter({ visible: true }).first(),
    ).toBeVisible();
  }

  async navigate(label: string, drawerName = "Workspace navigation") {
    const toggle = this.page.getByRole("button", { name: "Toggle navigation" });
    if (await toggle.isVisible()) await toggle.click();
    const drawer = this.page.getByRole("dialog", { name: drawerName });
    const scope = (await drawer.isVisible())
      ? drawer
      : this.page.locator("aside");
    await scope.getByRole("link", { name: label, exact: true }).first().click();
  }

  async expectRegister(label: string, text: string) {
    const table = this.page.getByRole("table", { name: label });
    if (await table.isVisible()) {
      await expect(table).toContainText(text);
      return;
    }
    await expect(
      this.page.getByRole("list", { name: `${label} row summaries` }),
    ).toContainText(text);
  }
}
