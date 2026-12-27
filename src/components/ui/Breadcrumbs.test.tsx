import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Breadcrumbs } from "./Breadcrumbs";
import { PageHeader } from "./PageHeader";

describe("Breadcrumbs", () => {
  it("keeps the current page visible and compacts middle crumbs on mobile", () => {
    render(
      <Breadcrumbs
        items={[
          { label: "Overview", href: "/admin" },
          { label: "Sites", href: "/organization/sites" },
          { label: "Harbour Site", href: "/organization/sites/harbour" },
          { label: "Places", href: "/admin/places" },
          { label: "Anchor House" },
        ]}
      />,
    );

    const current = screen.getByText("Anchor House");
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("max-w-[68vw]");
    expect(screen.getByText("Sites").closest("li")).toHaveClass(
      "hidden",
      "sm:inline-flex",
    );
    expect(screen.getByText("…")).toHaveAttribute("aria-hidden", "true");
  });

  it("renders the shared header breadcrumb slot", () => {
    render(
      <PageHeader
        breadcrumbs={
          <Breadcrumbs
            items={[
              { label: "Overview", href: "/admin" },
              { label: "Places" },
            ]}
          />
        }
        title="Places"
      />,
    );

    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Places" })).toBeVisible();
  });
});
