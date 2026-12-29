import { expect, type Locator, type Page } from "@playwright/test";

export class DomainJourneyPage {
  constructor(readonly page: Page) {}

  async openAdmin(tenant: string, path = "/admin") {
    await this.page.goto(`${tenant}${path}`);
    await expect(this.page).toHaveURL(new RegExp(path.replace("/", "\\/")));
  }

  async expectHeading(name: string) {
    await expect(
      this.page.getByRole("heading", { name, level: 1 }),
    ).toBeVisible();
  }

  async navigate(label: string) {
    const toggle = this.page.getByRole("button", { name: "Toggle navigation" });
    if (await toggle.isVisible()) await toggle.click();
    const mobileNavigation = this.page.getByRole("dialog", {
      name: "Workspace navigation",
    });
    const scope = (await mobileNavigation.isVisible())
      ? mobileNavigation
      : this.page.locator("aside");
    await scope
      .getByRole("link", { name: label, exact: true })
      .first()
      .click();
  }

  /** Assert a visible occurrence without matching hidden responsive duplicates. */
  async expectText(text: string | RegExp) {
    await expect(
      this.page.getByText(text).filter({ visible: true }).first(),
    ).toBeVisible();
  }

  /** DataTable renders a table on desktop and row-summary cards on mobile. */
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

  registerRow(label: string, text: string): Locator {
    return this.page
      .getByRole("table", { name: label })
      .getByRole("row", { name: text })
      .or(
        this.page
          .getByRole("list", { name: `${label} row summaries` })
          .getByRole("listitem")
          .filter({ hasText: text }),
      )
      .first();
  }

  async openRoute(path: string) {
    await this.page.goto(path);
    await expect(this.page).toHaveURL(new RegExp(path.replace("/", "\\/")));
  }
}
