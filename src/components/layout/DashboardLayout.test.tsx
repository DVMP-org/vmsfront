import { fireEvent, render, screen } from "@testing-library/react";
import type { HTMLAttributes, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardLayout } from "./DashboardLayout";

const assistantAvailability = vi.hoisted(() => ({
  data: { available: true } as
    { available: boolean; module_enabled?: boolean } | undefined,
}));

vi.mock("next/dynamic", () => ({
  default: () =>
    function MockSidebar() {
      return <nav aria-label="Workspace navigation">Site navigation</nav>;
    },
}));

vi.mock("./Header", () => ({
  Header: ({
    assistantEnabled,
    assistantOpen,
    onAssistantToggle,
  }: {
    assistantEnabled?: boolean;
    assistantOpen?: boolean;
    onAssistantToggle?: () => void;
  }) => (
    <header>
      {assistantEnabled ? (
        <button
          type="button"
          aria-expanded={Boolean(assistantOpen)}
          onClick={onAssistantToggle}
        >
          Ask
        </button>
      ) : null}
    </header>
  ),
}));

vi.mock("@/features/ai-assistant/AiAssistant", () => ({
  AiAssistant: ({ onClose }: { onClose?: () => void }) => (
    <section>
      Enfold assistant conversation
      {onClose ? (
        <button type="button" onClick={onClose}>
          Close assistant
        </button>
      ) : null}
    </section>
  ),
}));

vi.mock("@/features/ai-assistant/queries", () => ({
  useAssistantAvailability: () => assistantAvailability,
}));

vi.mock("@/components/ui/SlideOver", () => ({
  SlideOver: ({
    isOpen,
    children,
  }: {
    isOpen: boolean;
    children: ReactNode;
  }) =>
    isOpen ? (
      <div role="dialog" aria-label="Enfold assistant">
        {children}
      </div>
    ) : null,
}));

vi.mock("@/store/app-store", () => ({
  useAppStore: (selector: (state: unknown) => unknown) =>
    selector({
      organization: { id: "org-e2e" },
      selectedSite: { id: "site-e2e" },
    }),
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: (selector: (state: unknown) => unknown) =>
    selector({ user: { id: "user-e2e" } }),
}));

vi.mock("@/hooks/use-email-verification-guard", () => ({
  useRequireEmailVerification: vi.fn(),
}));

vi.mock("framer-motion", async () => {
  const React = await import("react");
  const MotionDiv = React.forwardRef<
    HTMLDivElement,
    HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }
  >(({ children, ...props }, ref) => {
    const domProps = Object.fromEntries(
      Object.entries(props).filter(
        ([key]) => !["initial", "animate", "exit", "transition"].includes(key),
      ),
    );
    return React.createElement("div", { ...domProps, ref }, children);
  });
  MotionDiv.displayName = "MotionDiv";
  return {
    motion: {
      div: MotionDiv,
    },
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    useReducedMotion: () => false,
  };
});

beforeEach(() => {
  assistantAvailability.data = { available: true };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("DashboardLayout AI assistant entry", () => {
  it("opens the desktop panel and hides Site navigation until it closes", async () => {
    vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 1440,
    });

    render(
      <DashboardLayout type="admin">
        <p>Site page content</p>
      </DashboardLayout>,
    );

    const trigger = screen.getByRole("button", { name: "Ask" });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("complementary", { name: "Enfold assistant" }),
    ).toHaveTextContent("Enfold assistant conversation");
    expect(
      screen.queryByRole("navigation", { name: "Workspace navigation" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Close assistant" }));

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByRole("navigation", { name: "Workspace navigation" }),
    ).toBeVisible();
  });

  it("uses a full-screen dialog on mobile and stays disabled outside Site administration", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      value: 390,
    });

    const admin = render(
      <DashboardLayout type="admin">
        <p>Site page content</p>
      </DashboardLayout>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ask" }));
    expect(
      screen.getByRole("dialog", { name: "Enfold assistant" }),
    ).toBeVisible();
    admin.unmount();

    render(
      <DashboardLayout type="resident">
        <p>Place page content</p>
      </DashboardLayout>,
    );
    expect(screen.queryByRole("button", { name: "Ask" })).toBeNull();
  });

  it("keeps the entry hidden when the preview flag is off", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "false");
    render(
      <DashboardLayout type="admin">
        <p>Site page content</p>
      </DashboardLayout>,
    );

    expect(screen.queryByRole("button", { name: "Ask" })).toBeNull();
  });

  it("keeps the entry visible when the Site module is enabled but setup is incomplete", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
    assistantAvailability.data = { available: false, module_enabled: true };
    render(
      <DashboardLayout type="admin">
        <p>Site page content</p>
      </DashboardLayout>,
    );

    expect(screen.getByRole("button", { name: "Ask" })).toBeVisible();
  });

  it("keeps the entry hidden when the Site module is not enabled", () => {
    vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
    assistantAvailability.data = { available: false, module_enabled: false };
    render(
      <DashboardLayout type="admin">
        <p>Site page content</p>
      </DashboardLayout>,
    );

    expect(screen.queryByRole("button", { name: "Ask" })).toBeNull();
  });
});
