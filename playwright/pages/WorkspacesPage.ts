import { expect, type Page } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";

export class WorkspacesPage {
  constructor(private readonly page: Page) {}

  async open(slug = vmsConfig.organizationSlug) {
    await this.page.goto(
      `${vmsConfig.tenantURL(slug)}/?lobby=1`,
    );
    await expect(
      this.page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible();
  }

  /**
   * Management cards and personal cards share the `Open <title> workspace`
   * label, and a Place may carry the Site's name. Site-administrator cards omit
   * the role pill and are the only cards whose category ends in `PROPERTY`, so
   * match that instead of a role line.
   */
  private managementCard() {
    return this.page
      .getByRole("button", {
        name: `Open ${vmsConfig.siteName} workspace`,
      })
      .filter({ hasText: "PROPERTY" });
  }

  async openManagement() {
    await this.managementCard().click();
    await expect(this.page).toHaveURL(/\/admin(?:\/|\?|$)/);
  }

  async expectManagementVisible(visible: boolean) {
    const card = this.managementCard();
    if (visible) {
      await expect(card).toBeVisible();
    } else {
      await expect(card).toHaveCount(0);
    }
  }
}
