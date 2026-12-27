import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MailerSettingsSection } from "./MailerSettingsSection";

const mocks = vi.hoisted(() => ({
  settings: {
    smtp_host: "smtp.example.test",
    smtp_port: 587,
    smtp_user: "mailer",
    smtp_password: "secret",
    from_email: "noreply@example.test",
  },
  refetch: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@/hooks/use-config-settings", () => ({
  useMailerSettings: () => ({
    data: mocks.settings,
    isLoading: false,
    isError: false,
    error: null,
    refetch: mocks.refetch,
  }),
  useUpdateMailerSettings: () => ({
    mutate: mocks.mutate,
    isPending: false,
  }),
}));

describe("MailerSettingsSection", () => {
  it("names the SMTP password visibility toggle", () => {
    render(<MailerSettingsSection />);

    const show = screen.getByRole("button", { name: "Show SMTP password" });
    expect(show).toBeVisible();
    fireEvent.click(show);
    expect(
      screen.getByRole("button", { name: "Hide SMTP password" }),
    ).toBeVisible();
  });
});
