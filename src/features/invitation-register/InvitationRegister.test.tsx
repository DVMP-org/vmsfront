import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InvitationRegister } from "./InvitationRegister";
import { invitationRegisterApi, type InvitationFilter } from "./api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/admin/invitations",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/features/context/use-site-access", () => ({
  useSiteAccess: () => ({
    contextKey: "organization:site-1:user",
    workspace: {
      isPending: false,
      isError: false,
      data: { management: { is_administrator: true } },
    },
    siteTimezone: "Africa/Lagos",
    siteTitle: "Harbour Court",
    allowed: () => true,
  }),
}));

vi.mock("./api", async () => {
  const actual = await vi.importActual<typeof import("./api")>("./api");
  return {
    ...actual,
    invitationRegisterApi: { ...actual.invitationRegisterApi, list: vi.fn() },
  };
});

const totals: Record<InvitationFilter, number> = {
  all: 9,
  ready: 5,
  expired: 1,
  cancelled: 2,
  revoked: 1,
};

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <InvitationRegister />
    </QueryClientProvider>,
  );
}

describe("invitation register summary", () => {
  beforeEach(() => {
    vi.mocked(invitationRegisterApi.list).mockImplementation(
      async (input) => {
        const status = typeof input === "string" ? input : input.status;
        return {
          items: [],
          total: totals[status],
          page: 1,
          page_size: 1,
          total_pages: 1,
          has_next: false,
          has_previous: false,
        };
      },
    );
  });

  it("uses the same status totals in the summary tiles and tabs", async () => {
    renderPage();

    expect((await screen.findAllByText("All invitations")).length).toBeGreaterThan(0);
    expect(await screen.findByText("Cancelled before use")).toBeVisible();

    for (const [status, label] of [
      ["ready", "Ready"],
      ["expired", "Expired"],
      ["cancelled", "Cancelled"],
      ["revoked", "Revoked"],
    ] as const) {
      const tab = await screen.findByRole("button", {
        name: new RegExp(`${label}\\s*\\(${totals[status]}\\)`),
      });
      expect(tab).toBeVisible();
    }
  });
});
