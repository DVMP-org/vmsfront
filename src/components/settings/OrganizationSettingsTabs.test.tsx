import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  OrganizationSettingsTabs,
  organizationSettingsSectionFromPath,
} from "./OrganizationSettingsTabs";

describe("OrganizationSettingsTabs", () => {
  it("uses organization routes and marks the active configuration section", () => {
    render(<OrganizationSettingsTabs active="general" />);
    const desktopNav = screen.getAllByRole("navigation", {
      name: "Organization settings sections",
    })[1];

    expect(
      within(desktopNav).getByRole("link", { name: "General details" }),
    ).toHaveAttribute("href", "/organization/settings");
    expect(
      screen.queryByRole("link", { name: "Roles & permissions" }),
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Administrators" })).toBeNull();
    expect(
      within(desktopNav).getByRole("link", { name: "Email templates" }),
    ).toHaveAttribute("href", "/organization/settings/templates");
    expect(screen.queryByRole("link", { name: "Payments" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Mail delivery" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Plugins" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Integrations" })).toBeNull();
    expect(screen.getByText("Settings section: General details")).toBeTruthy();
  });

  it("derives the active section from settings paths", () => {
    expect(organizationSettingsSectionFromPath("/organization/settings")).toBe(
      "general",
    );
    expect(
      organizationSettingsSectionFromPath(
        "/organization/settings/administrators",
      ),
    ).toBe("general");
    expect(
      organizationSettingsSectionFromPath("/organization/settings/roles"),
    ).toBe("general");
    expect(
      organizationSettingsSectionFromPath("/organization/settings/templates"),
    ).toBe("templates");
    expect(
      organizationSettingsSectionFromPath(
        "/organization/settings/subscription",
      ),
    ).toBe("subscription");
  });

  it("shows all five settings destinations in the mobile menu and closes after selection", () => {
    render(<OrganizationSettingsTabs active="general" />);
    const summary = screen.getByText("Settings section: General details");
    fireEvent.click(summary);
    const mobileMenu = summary.closest("details")!;
    expect(mobileMenu.open).toBe(true);
    const mobileNav = within(mobileMenu).getByRole("navigation", {
      name: "Organization settings sections",
    });
    expect(within(mobileNav).getAllByRole("link")).toHaveLength(5);
    const branding = within(mobileNav).getByRole("link", { name: "Branding" });
    branding.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(branding);
    expect(mobileMenu.open).toBe(false);
  });
});
