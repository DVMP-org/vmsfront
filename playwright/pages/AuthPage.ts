import { expect, type Page } from "@playwright/test";

import { vmsConfig } from "../configs/vms.config";

export class AuthPage {
  constructor(private readonly page: Page) {}

  async openLogin() {
    await this.page.goto(`${vmsConfig.webBaseURL}/auth/login`);
    await expect(
      this.page.getByRole("heading", { name: /welcome back/i }),
    ).toBeVisible();
  }

  async login(
    email = vmsConfig.adminEmail,
    password = vmsConfig.adminPassword,
    { seedCookie = true }: { seedCookie?: boolean } = {},
  ) {
    await this.page.getByLabel(/work email|email address/i).fill(email);
    await this.page.getByLabel("Password").fill(password);
    if (seedCookie) {
      await this.page.context().addCookies([
        {
          name: "auth-token",
          value: "e2e-token",
          url: vmsConfig.webBaseURL,
          sameSite: "Lax",
        },
        {
          name: "auth-token",
          value: "e2e-token",
          url: vmsConfig.tenantURL("harbour"),
          sameSite: "Lax",
        },
      ]);
    }
    await this.page
      .getByRole("button", { name: /continue to workspace|sign in/i })
      .click();
  }

  async logout() {
    await this.page
      .getByRole("button", { name: /open account menu/i })
      .click();
    await this.page.getByRole("button", { name: "Sign out" }).click();
    await expect(this.page).toHaveURL(/\/auth\/login\/?$/);
  }
}
