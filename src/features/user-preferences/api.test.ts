import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
}));

vi.mock("@/lib/api-client", () => ({ apiClient: api }));

import { getUserPreference, setUserPreference } from "./api";

describe("user preferences API", () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
  });

  it("reads one preference through the shared JSON contract", async () => {
    const value = { dismissed: true, platforms: ["web", { ios: true }] };
    api.get.mockResolvedValue({
      success: true,
      message: "User preference fetched successfully",
      data: { key: "pwa_install_prompt", exists: true, value },
    });

    await expect(getUserPreference("pwa_install_prompt")).resolves.toEqual({
      key: "pwa_install_prompt",
      exists: true,
      value,
    });
    expect(api.get).toHaveBeenCalledWith("/user/preference", {
      params: { key: "pwa_install_prompt" },
    });
  });

  it("writes one preference without replacing other keys", async () => {
    const value = { dismissed: true };
    api.put.mockResolvedValue({
      success: true,
      message: "User preference saved successfully",
      data: { key: "pwa_install_prompt", exists: true, value },
    });

    await expect(
      setUserPreference("pwa_install_prompt", value),
    ).resolves.toEqual({ key: "pwa_install_prompt", exists: true, value });
    expect(api.put).toHaveBeenCalledWith("/user/preference", {
      key: "pwa_install_prompt",
      value,
    });
  });
});
