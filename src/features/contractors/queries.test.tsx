import type { ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useContractors, useContractorSummary } from "./queries";

const mocks = vi.hoisted(() => ({ list: vi.fn() }));

vi.mock("./api", () => ({
  contractorsApi: { list: mocks.list },
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("contractor register queries", () => {
  beforeEach(() => {
    mocks.list.mockReset();
  });

  it("requests the selected page, search and status from the server", async () => {
    mocks.list.mockResolvedValue({ items: [], total: 42 });
    const params = {
      page: 2,
      page_size: 20,
      status: "active",
      search: "electrician",
    };
    const { result } = renderHook(() => useContractors("site-1", params), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mocks.list).toHaveBeenCalledWith(params);
    expect(result.current.data?.total).toBe(42);
  });

  it("uses server totals for Site-wide registered and active counts", async () => {
    mocks.list
      .mockResolvedValueOnce({ items: [], total: 142 })
      .mockResolvedValueOnce({ items: [], total: 38 });
    const { result } = renderHook(() => useContractorSummary("site-1"), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ registered: 142, active: 38 });
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, page_size: 1 });
    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      page_size: 1,
      status: "active",
    });
  });
});
