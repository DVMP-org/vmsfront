import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { BrandingSection } from "./BrandingSection";

vi.mock("@/hooks/use-admin-branding", () => ({
  useBrandingThemes: () => ({
    data: [
      {
        id: "theme-1",
        name: "Coastal",
        primary_color: "#213928",
        secondary_color: "#64748b",
        logo_url: null,
        dark_logo_url: null,
        favicon_url: null,
        custom_css: null,
        custom_js: null,
        active: false,
        created_at: "2026-11-09T00:00:00Z",
      },
    ],
    isLoading: false,
  }),
  useActiveBrandingTheme: () => ({ data: null }),
  useCreateBrandingTheme: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateBrandingTheme: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteBrandingTheme: () => ({ mutate: vi.fn(), isPending: false }),
  useActivateBrandingTheme: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (
    selector: (state: { organization: { id: string; name: string } }) => unknown,
  ) => selector({ organization: { id: "org-1", name: "Harbour" } }),
}));

vi.mock("@/features/files/components/AttachmentManager", () => ({
  AttachmentManager: () => null,
}));

describe("BrandingSection", () => {
  it("names the icon-only theme actions", () => {
    render(<BrandingSection />);

    expect(
      screen.getByRole("button", { name: "Edit Coastal" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Delete Coastal" }),
    ).toBeVisible();
  });
});
