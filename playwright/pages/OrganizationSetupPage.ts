import { expect, type Page } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";

export class OrganizationSetupPage {
  constructor(private readonly page: Page) {}

  async login(
    email = vmsConfig.adminEmail,
    password = vmsConfig.adminPassword,
  ) {
    await this.page.goto(`${vmsConfig.webBaseURL}/auth/login`);
    await this.page.getByLabel("Email Address").fill(email);
    await this.page.getByLabel("Password").fill(password);
    await this.page.getByRole("button", { name: "Sign In" }).click();
    await expect(this.page).toHaveURL(/\/organizations\/?$/);
  }

  async openOrganizationIndex() {
    await this.page.goto(`${vmsConfig.webBaseURL}/organizations`);
    await expect(
      this.page
        .getByRole("heading", { name: /welcome|organizations/i })
        .first(),
    ).toBeVisible();
  }

  async createOrganization({
    name,
    slug,
  }: {
    name: string;
    slug: string;
  }) {
    await this.page
      .getByRole("button", { name: /(new|create).*organization/i })
      .click();
    await expect(this.page).toHaveURL(/\/organizations\/create\/?$/);
    await expect(
      this.page.getByRole("heading", { name: "Create your organization" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("region", { name: "Organization details" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("heading", { name: "How setup works" }),
    ).toBeVisible();
    await this.page.getByLabel("Organization name").fill(name);
    const workspaceUrl = this.page.getByLabel("Workspace URL");
    if (await workspaceUrl.isVisible()) {
      await workspaceUrl.fill(slug);
    }
    await this.page.getByRole("button", { name: /continue to plan/i }).click();
    await expect(this.page).toHaveURL(
      new RegExp(`${slug}\\.${vmsConfig.baseDomain}.*\\/plans`),
    );
    await expect(
      this.page.getByRole("heading", { name: "Choose a plan" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("button", {
        name: /activate( free plan| and continue)/i,
      }),
    ).toBeVisible();
  }

  async activateFreePlan() {
    await expect(
      this.page.getByRole("heading", { name: "Choose a plan" }),
    ).toBeVisible();
    await this.page
      .getByRole("button", { name: /activate( free plan| and continue)/i })
      .click();
    await expect(this.page).toHaveURL(
      new RegExp(`${vmsConfig.baseDomain}.*\\/setup\\/first-site\\/?$`),
    );
  }

  async createFirstSite({
    name,
    address,
    description,
  }: {
    name: string;
    address: string;
    description?: string;
  }) {
    await expect(
      this.page.getByRole("heading", { name: "Create your first Site" }),
    ).toBeVisible();
    await this.page.getByLabel("Site name").fill(name);
    // The map preview also carries "address" in its label.
    await this.page
      .getByRole("combobox", { name: "Address" })
      .fill(address);
    if (description) {
      await this.page.getByLabel("Description").fill(description);
    }
    const mixedUse = this.page.getByRole("radio", { name: /Mixed use/ });
    await expect(mixedUse).toBeVisible();
    await mixedUse.locator("xpath=..").click();
    await expect(mixedUse).toBeChecked();
    await this.page
      .getByLabel("Administrator email")
      .fill(vmsConfig.adminEmail);
    await this.page.getByRole("button", { name: "Create first Site" }).click();
    await expect(
      this.page.getByRole("heading", { name: "Workspaces", exact: true }),
    ).toBeVisible({ timeout: 30_000 });
  }

  async expectStandaloneSetupShell() {
    await expect(
      this.page.getByRole("heading", { name: "Create your first Site" }),
    ).toBeVisible();
    await expect(
      this.page.getByRole("navigation", { name: "Administration" }),
    ).toHaveCount(0);
    await expect(this.page.getByText("Property workspace")).toHaveCount(0);
  }
}
