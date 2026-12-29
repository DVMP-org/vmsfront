import { expect, type Page } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";

export class AccessOperationsPage {
  constructor(private readonly page: Page) {}

  async openInvitations(slug = vmsConfig.organizationSlug) {
    await this.page.goto(
      `${vmsConfig.tenantURL(slug)}/admin/invitations?site_id=site-harbour`,
    );
    await expect(
      this.page.getByRole("heading", { name: "Visitor invitations" }),
    ).toBeVisible();
  }

  async openCharges(slug = vmsConfig.organizationSlug) {
    await this.page.goto(
      `${vmsConfig.tenantURL(slug)}/admin/charges?site_id=site-harbour`,
    );
    await expect(
      this.page.getByRole("heading", {
        name: "Charge definitions",
        exact: true,
      }),
    ).toBeVisible();
  }

  /**
   * A definition is the total for a tenure, so the form needs the amount and
   * the end of the tenure; the cadence only splits the total from there.
   */
  async createCharge({
    name,
    amount,
    tenureEnds = "2027-12-31",
  }: {
    name: string;
    amount: string;
    tenureEnds?: string;
  }) {
    await this.page.getByRole("button", { name: "Create charge" }).click();
    const drawer = this.page.getByRole("dialog", { name: "Create a charge" });
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByRole("heading", { name: "Charge details" }),
    ).toBeVisible();
    await expect(
      drawer.getByRole("heading", { name: "Amount and cadence" }),
    ).toBeVisible();
    await expect(
      drawer.getByRole("heading", { name: "Billing window" }),
    ).toBeVisible();
    await drawer
      .getByRole("textbox", { name: "Name (required)", exact: true })
      .fill(name);
    await drawer.getByLabel(/^Tenure ends/).fill(tenureEnds);
    await drawer
      .getByRole("spinbutton", {
        name: "Total for the tenure (required)",
        exact: true,
      })
      .fill(amount);
    await drawer.getByRole("button", { name: "Create charge" }).click();
    await expect(
      this.page.getByRole("heading", {
        name: "Charge definition",
        exact: true,
      }),
    ).toBeVisible();
  }

  async openGates(slug = vmsConfig.organizationSlug) {
    await this.page.goto(
      `${vmsConfig.tenantURL(slug)}/admin/gates?site_id=site-harbour`,
    );
    await expect(
      this.page.getByRole("heading", { name: "Gates", exact: true }),
    ).toBeVisible();
  }

  async createGate(name: string) {
    await this.page.getByRole("button", { name: "Create gate" }).click();
    await this.page.getByLabel("Gate name").fill(name);
    await this.page.getByRole("button", { name: "Create gate" }).last().click();
    await expect(this.page.getByText(name, { exact: true })).toBeVisible();
  }
}
