import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PwaInstallPrompt } from "./PwaInstallPrompt";

function createInstallPrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  };
  const prompt = vi.fn().mockResolvedValue(undefined);
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome, platform: "web" }),
  });
  return { event, prompt };
}

describe("PwaInstallPrompt", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps an install prompt compact and removes it after installation", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt();
    act(() => window.dispatchEvent(installPrompt.event));

    const promptPanel = screen.getByRole("complementary", { name: "Install Enfold" });
    expect(promptPanel).toBeVisible();
    expect(screen.getByRole("heading", { name: "Install Enfold" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Install app" })).toBeVisible();
    expect(
      screen.queryByText("Keep your workspace close and reopen it from your home screen."),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Install app" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("complementary", { name: "Install Enfold" }),
      ).not.toBeInTheDocument(),
    );
    expect(installPrompt.prompt).toHaveBeenCalledOnce();
  });

  it("lets the user dismiss the install prompt", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<PwaInstallPrompt />);

    const installPrompt = createInstallPrompt("dismissed");
    act(() => window.dispatchEvent(installPrompt.event));

    fireEvent.click(screen.getByRole("button", { name: "Dismiss install prompt" }));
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

    const prompt = screen.getByRole("complementary", { name: "Install Enfold" });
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
});
