import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  auth: {
    isAuthenticated: true,
    _hasHydrated: true,
    user: { id: "user-1" },
  },
  preference: { dismissed: false },
  preferencePending: false,
  dismiss: vi.fn(),
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: (selector: (state: typeof harness.auth) => unknown) =>
    selector(harness.auth),
}));

vi.mock("@/features/pwa/queries", () => ({
  usePwaInstallPromptPreference: () => ({
    data: harness.preference,
    isPending: harness.preferencePending,
  }),
  useDismissPwaInstallPrompt: () => ({
    mutateAsync: harness.dismiss,
    isPending: false,
  }),
}));

import { PwaInstallPrompt } from "./PwaInstallPrompt";

function createInstallPrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", {
    cancelable: true,
  }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{
      outcome: "accepted" | "dismissed";
      platform: string;
    }>;
  };
  const prompt = vi.fn().mockResolvedValue(undefined);
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome, platform: "web" }),
  });
  return { event, prompt };
}

describe("PwaInstallPrompt", () => {
  beforeEach(() => {
    harness.auth.isAuthenticated = true;
    harness.auth._hasHydrated = true;
    harness.auth.user = { id: "user-1" };
    harness.preference = { dismissed: false };
    harness.preferencePending = false;
    harness.dismiss.mockReset().mockResolvedValue({ dismissed: true });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the install prompt compact and opens the native install request", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));

    const promptPanel = screen.getByRole("complementary", {
      name: "Install Enfold",
    });
    expect(promptPanel).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Install Enfold" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Install app" })).toBeVisible();
    expect(
      screen.queryByText(
        "Keep your workspace close and reopen it from your home screen.",
      ),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("complementary", { name: "Install Enfold" }),
      ).not.toBeInTheDocument(),
    );
    expect(installPrompt.prompt).toHaveBeenCalledOnce();
    expect(harness.dismiss).not.toHaveBeenCalled();
  });

  it("saves dismissal before hiding the prompt", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt("dismissed");
    act(() => window.dispatchEvent(installPrompt.event));

    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss install prompt" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("complementary", { name: "Install Enfold" }),
      ).not.toBeInTheDocument(),
    );
    expect(harness.dismiss).toHaveBeenCalledOnce();
  });

  it("keeps the prompt visible and reports an error when saving dismissal fails", async () => {
    harness.dismiss.mockRejectedValueOnce(new Error("Redis unavailable"));
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt("dismissed");
    act(() => window.dispatchEvent(installPrompt.event));
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss install prompt" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save this preference. Try again.",
    );
    expect(
      screen.getByRole("complementary", { name: "Install Enfold" }),
    ).toBeVisible();
  });

  it("does not display the prompt until the saved preference is loaded", () => {
    harness.preferencePending = true;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const view = render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));
    expect(
      screen.queryByRole("complementary", { name: "Install Enfold" }),
    ).not.toBeInTheDocument();

    harness.preferencePending = false;
    view.rerender(<PwaInstallPrompt />);
    expect(
      screen.getByRole("complementary", { name: "Install Enfold" }),
    ).toBeVisible();
  });

  it("does not show a prompt the account already dismissed", () => {
    harness.preference = { dismissed: true };
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));
    expect(
      screen.queryByRole("complementary", { name: "Install Enfold" }),
    ).not.toBeInTheDocument();
  });

  it("reveals iOS install steps only after the user requests them", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("navigator", {
      userAgent: "iPhone",
      platform: "iPhone",
      maxTouchPoints: 0,
    });
    render(<PwaInstallPrompt />);

    const prompt = screen.getByRole("complementary", {
      name: "Install Enfold",
    });
    const howToInstall = screen.getByRole("button", { name: "How to install" });
    expect(prompt).toBeVisible();
    expect(howToInstall).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    fireEvent.click(howToInstall);

    expect(howToInstall).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("list")).toHaveTextContent("Tap Share in Safari.");
    expect(screen.getByRole("list")).toHaveTextContent(
      "Choose Add to Home Screen, then tap Add.",
    );
  });

  it("hides the install prompt while a dialog or drawer is open", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));
    expect(
      screen.getByRole("complementary", { name: "Install Enfold" }),
    ).toBeVisible();

    const overlay = document.createElement("div");
    overlay.setAttribute("data-overlay-root", "");
    await act(async () => {
      document.body.appendChild(overlay);
    });
    await waitFor(() =>
      expect(
        screen.queryByRole("complementary", { name: "Install Enfold" }),
      ).not.toBeInTheDocument(),
    );

    await act(async () => {
      overlay.remove();
    });
    await waitFor(() =>
      expect(
        screen.getByRole("complementary", { name: "Install Enfold" }),
      ).toBeVisible(),
    );
  });

  it("keeps the install prompt hidden until authentication is restored", () => {
    harness.auth.isAuthenticated = false;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));
    expect(
      screen.queryByRole("complementary", { name: "Install Enfold" }),
    ).not.toBeInTheDocument();
  });
});
