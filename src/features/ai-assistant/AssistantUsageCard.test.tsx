import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AssistantOrganizationUsage } from "./api";
import { AssistantUsageCard } from "./AssistantUsageCard";

const mocks = vi.hoisted(() => ({
  query: {
    data: undefined as AssistantOrganizationUsage | undefined,
    isLoading: false,
    isError: false,
    error: null as unknown,
  },
}));

vi.mock("./queries", () => ({
  useOrganizationAssistantUsage: () => mocks.query,
}));

const usage: AssistantOrganizationUsage = {
  organization_id: "org-1",
  module: "ai_assistant",
  entitled: true,
  provider_configured: true,
  entitlement: {
    licensed: true,
    status: "active",
    source: "plan",
    reason: null,
    plan_id: "plan-1",
    plan_name: "Pro Plan",
    grace_ends_at: null,
  },
  usage: {
    period_start: "2026-12-01T00:00:00Z",
    period_end: "2027-01-01T00:00:00Z",
    requests_used: 4,
    requests_limit: 300,
    remaining_requests: 296,
    tokens_used: 1000,
    tokens_limit: 10000,
    remaining_tokens: 9000,
  },
  rate_limits: {
    user_requests_per_minute: 10,
    organization_requests_per_minute: 60,
    window_seconds: 60,
  },
};

describe("AssistantUsageCard", () => {
  beforeEach(() => {
    mocks.query.data = usage;
    mocks.query.isLoading = false;
    mocks.query.isError = false;
  });

  it("shows the organization cap and rate limits", () => {
    render(<AssistantUsageCard />);

    expect(
      screen.getByRole("heading", { name: "AI assistant usage" }),
    ).toBeVisible();
    expect(screen.getByText("4 of 300 used")).toBeVisible();
    expect(screen.getByText("1.0K of 10.0K used")).toBeVisible();
    expect(
      screen.getByText(
        "Rate limits: 10 requests per user and 60 per organization every 60 seconds.",
      ),
    ).toBeVisible();
  });

  it("explains missing plan entitlement and provider setup", () => {
    mocks.query.data = {
      ...usage,
      entitled: false,
      provider_configured: false,
      entitlement: { ...usage.entitlement, licensed: false },
    };
    render(<AssistantUsageCard />);

    expect(
      screen.getByText("AI assistant is not included in the current plan"),
    ).toBeVisible();
  });
});
