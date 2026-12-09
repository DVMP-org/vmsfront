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

  async openManagement() {
    await this.page
      .getByRole("button", {
        name: `Open ${vmsConfig.siteName} workspace`,
      })
      .click();
    await expect(this.page).toHaveURL(/\/admin(?:\/|\?|$)/);
  }

  async expectManagementVisible(visible: boolean) {
    const link = this.page.getByRole("button", {
      name: `Open ${vmsConfig.siteName} workspace`,
    });
    if (visible) {
      await expect(link).toBeVisible();
    } else {
      await expect(link).toHaveCount(0);
    }
  }
}
