import { createSubdomainUtilities } from "@dvmp-org/api-client";
import { describe, expect, it } from "vitest";

import { buildSubdomainUrl, getSubdomain } from "@/lib/subdomain-utils";

describe("subdomain URLs", () => {
  it("builds a portless HTTPS tenant URL through the Valet proxy", () => {
    expect(buildSubdomainUrl("acme", "/workspace/harbour")).toBe(
      "https://acme.enfold.to/workspace/harbour",
    );
  });

  it("does not treat the base domain as a tenant", () => {
    expect(getSubdomain()).toBeNull();
  });

  it("does not treat an unrelated app host as a tenant", () => {
    const utils = createSubdomainUtilities({
      baseDomain: "enfold.to",
      location: {
        hostname: "dashboard.enfoldapi.to",
        protocol: "https",
        port: "",
      },
    });

    expect(utils.getSubdomain()).toBeNull();
  });

  it("does not treat the dashboard host as a tenant", () => {
    const utils = createSubdomainUtilities({
      baseDomain: "enfold.to",
      location: {
        hostname: "dashboard.enfold.to",
        protocol: "https",
        port: "",
      },
    });

    expect(utils.getSubdomain()).toBeNull();
  });
});
