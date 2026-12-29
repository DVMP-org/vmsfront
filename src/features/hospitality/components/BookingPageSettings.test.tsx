import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { BookingPageSettings } from "./BookingPageSettings";
import type { HospitalityPublicPage } from "../api";

const mocks = vi.hoisted(() => ({
  refetch: vi.fn(),
  mutate: vi.fn(),
  query: {} as Record<string, unknown>,
}));

vi.mock("../queries", () => ({
  useHospitalityPublicPage: () => mocks.query,
  useUpdateHospitalityPublicPage: () => ({
    mutate: mocks.mutate,
    isPending: false,
    isError: false,
  }),
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (select: (state: unknown) => unknown) =>
    select({ selectedSite: { id: "site-1", name: "Harbour Hotel" } }),
}));

vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => ({ data: { site_slug: "harbour-hotel" } }),
}));

vi.mock("@/features/files/queries", () => ({
  useAttachments: () => ({ data: [] }),
}));

vi.mock("@/features/files/components/AttachmentManager", () => ({
  AttachmentManager: () => null,
}));

vi.mock("@/features/files/api", () => ({
  attachmentUrl: () => null,
}));

const page: HospitalityPublicPage = {
  site_id: "site-1",
  description: "Harbour rooms",
  contact_email: "desk@example.com",
  contact_phone: null,
  contact_address: null,
  primary_color: "#213928",
  secondary_color: "#64748b",
  sections: ["description", "rooms", "contact"],
  is_published: true,
  logo_url: null,
};

beforeEach(() => {
  mocks.refetch.mockReset();
  mocks.mutate.mockReset();
  mocks.query = {
    data: page,
    isPending: false,
    isError: false,
    refetch: mocks.refetch,
  };
});

describe("hospitality booking page settings", () => {
  it("shows a retry instead of a saveable default form after an initial load failure", () => {
    mocks.query = {
      data: undefined,
      isPending: false,
      isError: true,
      error: new Error("Settings unavailable"),
      refetch: mocks.refetch,
    };
    render(<BookingPageSettings />);

    expect(
      screen.getByText("Booking page settings could not load"),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Save booking page" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mocks.refetch).toHaveBeenCalledTimes(1);
  });

  it("keeps unsaved edits when a background refresh returns new settings", async () => {
    const view = render(<BookingPageSettings />);
    const description = screen.getByLabelText(
      "Short description",
    ) as HTMLTextAreaElement;
    await waitFor(() => expect(description.value).toBe("Harbour rooms"));
    fireEvent.change(description, {
      target: { value: "Edited by the manager" },
    });

    mocks.query = {
      ...mocks.query,
      data: { ...page, description: "Refreshed server copy" },
    };
    view.rerender(<BookingPageSettings />);

    expect(description.value).toBe("Edited by the manager");
    expect(
      screen
        .getByRole("button", { name: "Save booking page" })
        .hasAttribute("disabled"),
    ).toBe(false);
    expect(
      screen
        .getByRole("button", { name: "Use organization branding" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  it("sends an empty string to clear optional copy and rejects invalid colours", async () => {
    render(<BookingPageSettings />);
    const description = screen.getByLabelText("Short description");
    await waitFor(() =>
      expect((description as HTMLTextAreaElement).value).toBe("Harbour rooms"),
    );
    fireEvent.change(description, { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Primary colour"), {
      target: { value: "broken" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save booking page" }));
    expect(mocks.mutate).not.toHaveBeenCalled();
    expect(screen.getByText(/Use a six-digit colour/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Primary colour"), {
      target: { value: "#123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save booking page" }));
    expect(mocks.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ description: "", primary_color: "#123456" }),
      expect.any(Object),
    );
  });
});
