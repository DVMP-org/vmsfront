import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RouteAnnouncer } from "./RouteAnnouncer";

const mocks = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

describe("RouteAnnouncer", () => {
  beforeEach(() => {
    document.title = "Operations";
  });

  it("announces the route title after navigation", () => {
    const { rerender } = render(<RouteAnnouncer />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Navigated to Operations",
    );

    document.title = "Charges";
    mocks.pathname = "/admin/charges";
    rerender(<RouteAnnouncer />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Navigated to Charges",
    );
  });
});
