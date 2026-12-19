import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AssistantAvailability } from "./api";
import { AiAssistant } from "./AiAssistant";
import { assistantUnavailableCopy } from "./copy";

const mocks = vi.hoisted(() => ({
  availability: {
    data: undefined as AssistantAvailability | undefined,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
  mutateAsync: vi.fn(),
  isPending: false,
  chatPlaceId: undefined as string | undefined,
}));

vi.mock("./queries", () => ({
  useAssistantAvailability: () => mocks.availability,
  useAssistantChat: (placeId?: string) => {
    mocks.chatPlaceId = placeId;
    return {
      mutateAsync: mocks.mutateAsync,
      isPending: mocks.isPending,
    };
  },
}));

const available: AssistantAvailability = {
  available: true,
  reason: null,
  module: "ai_assistant",
  workspace: "site",
  principal: "site_admin",
  module_enabled: true,
  entitled: true,
  provider_configured: true,
  usage: {
    period_start: "2026-12-01T00:00:00Z",
    period_end: "2027-01-01T00:00:00Z",
    requests_used: 3,
    requests_limit: 10,
    remaining_requests: 7,
    tokens_used: 20,
    tokens_limit: 100,
    remaining_tokens: 80,
  },
  entitlement: {
    licensed: true,
    status: "active",
    source: "plan",
    reason: null,
    plan_id: "plan-1",
    plan_name: "Pro Plan",
    grace_ends_at: null,
  },
};

describe("AiAssistant", () => {
  beforeEach(() => {
    mocks.availability.data = available;
    mocks.availability.isLoading = false;
    mocks.availability.isError = false;
    mocks.availability.refetch.mockReset();
    mocks.mutateAsync.mockReset();
    mocks.isPending = false;
  });

  it("shows the server allowance and sends chat through the query hook", async () => {
    mocks.mutateAsync.mockResolvedValue({
      conversation_id: "conversation-1",
      answer: "Invitations are managed from the Site.",
    });
    render(<AiAssistant />);

    expect(
      screen.getByText(
        "7 of 10 requests and 80 of 100 tokens left this month",
      ),
    ).toBeVisible();

    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "How do invitations work?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        conversation_id: null,
        message: "How do invitations work?",
      }),
    );
    expect(
      await screen.findByText("Invitations are managed from the Site."),
    ).toBeVisible();
  });

  it("uses supplied Place availability and sends chat through the Place scope", async () => {
    mocks.availability.data = undefined;
    mocks.mutateAsync.mockResolvedValue({
      conversation_id: "place-conversation",
      answer: "Your lease is available in this workspace.",
    });
    render(
      <AiAssistant
        placeId="place-1"
        availability={{
          ...available,
          workspace: "place",
          principal: "party",
        }}
      />,
    );

    expect(
      screen.getByText(
        "7 of 10 requests and 80 of 100 tokens left this month",
      ),
    ).toBeVisible();
    expect(mocks.chatPlaceId).toBe("place-1");

    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "What is my lease?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(mocks.mutateAsync).toHaveBeenCalledWith({
        conversation_id: null,
        message: "What is my lease?",
      }),
    );
  });

  it("disables chat when server availability is blocked", () => {
    mocks.availability.data = {
      ...available,
      available: false,
      reason: "provider_not_configured",
      usage: null,
      entitlement: null,
    };
    render(<AiAssistant />);

    expect(screen.getByText("AI Chat Model is not configured")).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Message" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
  });

  it("shows API failures and refreshes availability", async () => {
    mocks.mutateAsync.mockRejectedValue(
      new Error("Too many assistant requests. Try again shortly."),
    );
    render(<AiAssistant />);

    fireEvent.change(screen.getByRole("textbox", { name: "Message" }), {
      target: { value: "How do invitations work?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(
      await screen.findByText("Too many assistant requests. Try again shortly."),
    ).toBeVisible();
    expect(mocks.availability.refetch).toHaveBeenCalled();
  });

  it.each([
    "global_disabled",
    "workspace_unsupported",
    "module_disabled",
    "subscription_required",
    "plan_upgrade_required",
    "provider_not_configured",
    "usage_budget_exhausted",
  ])("has specific copy for %s", (reason) => {
    expect(assistantUnavailableCopy(reason).title).not.toBe(
      assistantUnavailableCopy("unknown").title,
    );
  });
});
