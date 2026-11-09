import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("local organization routing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("preserves the local development port on base-domain redirects", async () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_DOMAIN", "lvh.me");
    const { middleware } = await import("./middleware");
    const request = new NextRequest(
      "http://harbour.lvh.me:3106/organizations",
      {
        headers: {
          host: "harbour.lvh.me:3106",
          cookie: "auth-token=valid-token",
        },
      },
    );

    const response = middleware(request);
    const location = new URL(response.headers.get("location") || "");

    expect(location.host).toBe("lvh.me:3106");
    expect(location.pathname).toBe("/organizations");
  });
});
