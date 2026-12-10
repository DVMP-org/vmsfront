import { act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Header } from "./Header";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/",
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: null, logout: vi.fn() }),
  useProfile: () => ({ data: null }),
}));
vi.mock("@/store/app-store", () => ({
  useAppStore: () => ({ organization: null }),
}));
vi.mock("@/features/context/use-workspace-context", () => ({
  useWorkspaceContext: () => ({ data: null }),
}));
vi.mock("./CommandNavigation", () => ({ CommandNavigation: () => null }));
vi.mock("./NotificationDropdown", () => ({ NotificationDropdown: () => null }));
vi.mock("./OrganizationSwitcher", () => ({ OrganizationSwitcher: () => null }));

describe("Header hydration", () => {
  it("sends the workspace logo to the lobby when the shell asks for it", () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <QueryClientProvider client={client}>
        <Header type="select" logoHref="/?lobby=1" />
      </QueryClientProvider>,
    );

    const logo = container.querySelector<HTMLAnchorElement>(
      'a[aria-label="Enfold workspace lobby"]',
    );

    expect(logo).not.toBeNull();
    expect(logo).toHaveAttribute("href", "/?lobby=1");
    expect(
      container.querySelector('a[aria-label="Enfold organizations"]'),
    ).toBeNull();
    client.clear();
  });

  it("hydrates the logo link after the reported host-editor annotations", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const tree = (
      <QueryClientProvider client={client}>
        <Header type="admin" />
      </QueryClientProvider>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);
    const logo = container.querySelector<HTMLAnchorElement>(
      'a[aria-label="Enfold organizations"]',
    )!;
    // Reproduce the exact DOM annotations shown in the hydration report.
    logo.setAttribute("contenteditable", "false");
    logo.style.cursor = "pointer";
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const recoverableError = vi.fn();
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, tree, {
          onRecoverableError: recoverableError,
        });
      });
      expect(recoverableError).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
      expect(
        container.querySelector('a[aria-label="Enfold organizations"]'),
      ).toBe(logo);
      expect(logo.getAttribute("href")).toMatch(/^\/organizations\/?$/);
    } finally {
      act(() => root?.unmount());
      consoleError.mockRestore();
      container.remove();
      client.clear();
    }
  });
});
