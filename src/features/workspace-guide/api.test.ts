import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn() }));

vi.mock("@/lib/api-client", () => ({ apiClient: api }));

import { siteActivationApi, type SiteActivation } from "./api";

describe("site activation API", () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it("reads the Site-scoped activation endpoint", async () => {
    const activation: SiteActivation = {
      site_id: "site-1",
      site_slug: "hillcrest",
      completed: 0,
      total: 2,
      next_step: "place",
      milestones: [
        { key: "place", complete: false, count: 0, first_at: null },
        { key: "person", complete: false, count: 0, first_at: null },
      ],
    };
    api.get.mockResolvedValue({
      success: true,
      message: "Site activation fetched successfully",
      data: activation,
    });

    await expect(siteActivationApi.get("site-1")).resolves.toEqual(activation);
    expect(api.get).toHaveBeenCalledWith("/admin/sites/site-1/activation");
  });
});
