import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useCommercialContractors } from "./queries";

const mocks = vi.hoisted(() => ({
  contractorsList: vi.fn(),
  maintenanceList: vi.fn(),
}));

vi.mock("@/features/contractors/api", () => ({
  contractorsApi: { list: mocks.contractorsList },
}));

vi.mock("@/features/maintenance/api", () => ({
  maintenanceApi: { list: mocks.maintenanceList },
}));

vi.mock("./api", () => ({
  commercialApi: {},
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("commercial overview list loading", () => {
  beforeEach(() => {
    mocks.contractorsList.mockReset();
    mocks.maintenanceList.mockReset();
  });

  it("shows an actionable error when the list response is malformed", async () => {
    mocks.contractorsList.mockResolvedValue([]);
    const { result } = renderHook(
      () => useCommercialContractors("ctx", "site-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(
      "This section could not be loaded. Please try again.",
    );
  });

  it("loads every page and reports the complete total", async () => {
    mocks.contractorsList
      .mockResolvedValueOnce({
        items: [{ id: "contractor-1" }],
        total: 2,
        total_pages: 2,
      })
      .mockResolvedValueOnce({
        items: [{ id: "contractor-2" }],
        total: 2,
        total_pages: 2,
      });
    const { result } = renderHook(
      () => useCommercialContractors("ctx", "site-1"),
      { wrapper },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(2);
    expect(result.current.data?.total).toBe(2);
    expect(mocks.contractorsList).toHaveBeenCalledTimes(2);
  });
});
