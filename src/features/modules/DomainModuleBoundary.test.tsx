import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DomainModuleBoundary } from "./DomainModuleBoundary";

const mocks = vi.hoisted(() => ({
  selectedProperty: { id: "hotel", name: "Harbour Hotel" } as {
    id: string;
    name: string;
  } | null,
  context: {
    isPending: false,
    isError: false,
    data: { modules: ["hospitality"] },
    refetch: vi.fn(),
  },
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({ selectedProperty: mocks.selectedProperty }),
}));

vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => mocks.context,
}));

describe("DomainModuleBoundary", () => {
  beforeEach(() => {
    mocks.selectedProperty = { id: "hotel", name: "Harbour Hotel" };
    mocks.context = {
      isPending: false,
      isError: false,
      data: { modules: ["hospitality"] },
      refetch: vi.fn(),
    };
  });

  it("renders enabled property modules", () => {
    render(
      <DomainModuleBoundary
        moduleKey="hospitality"
        moduleLabel="Hospitality operations"
      >
        <p>Hotel operations</p>
      </DomainModuleBoundary>,
    );

    expect(screen.getByText("Hotel operations")).toBeInTheDocument();
  });

  it("blocks deep links when the property module is disabled", () => {
    mocks.context.data = { modules: ["people"] };
    render(
      <DomainModuleBoundary
        moduleKey="hospitality"
        moduleLabel="Hospitality operations"
      >
        <p>Hotel operations</p>
      </DomainModuleBoundary>,
    );

    expect(
      screen.getByRole("heading", {
        name: "Hospitality operations is unavailable for this property",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Hotel operations")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open property settings" }),
    ).toHaveAttribute("href", "/admin/properties");
  });

  it("allows the property chooser before a property is selected", () => {
    mocks.selectedProperty = null;
    render(
      <DomainModuleBoundary
        moduleKey="hospitality"
        moduleLabel="Hospitality operations"
      >
        <p>Choose a property</p>
      </DomainModuleBoundary>,
    );

    expect(screen.getByText("Choose a property")).toBeInTheDocument();
  });
});
