import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OrganizationShell } from "./OrganizationShell";
import { useWorkspaceGuideUi } from "@/features/workspace-guide/store";

const navigation = vi.hoisted(() => ({
  pathname: "/organization/sites",
  permissions: ["places.list"],
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));
vi.mock("@/store/app-store", () => ({
  useAppStore: (
    selector: (state: {
      organization: { name: string; slug: string } | null;
    }) => unknown,
  ) => selector({ organization: { name: "Harbour Group", slug: "harbour-group" } }),
}));
vi.mock("./Header", () => ({
  Header: () => <header>Organization header</header>,
}));
vi.mock("@/hooks/use-admin-profile", () => ({
  useAdminProfile: () => ({
    data: { effective_permissions: navigation.permissions },
    isPending: false,
    isError: false,
  }),
}));

describe("OrganizationShell", () => {
  it.each([
    "/organization/sites/child",
    "/organization/sites/child/edit",
    "/organization/sites/child/move",
    "/organization/sites/new",
  ])("keeps Sites active at %s", (pathname) => {
    navigation.pathname = pathname;
    const view = render(
      <OrganizationShell>
        <div>Site</div>
      </OrganizationShell>,
    );
    const active = view.container.querySelectorAll('a[aria-current="page"]');
    expect(active).toHaveLength(1);
    active.forEach((link) =>
      expect(link).toHaveAttribute("href", "/organization/sites"),
    );
    navigation.pathname = "/organization/sites";
  });
  it("exposes the organization-wide Site directory", () => {
    render(
      <OrganizationShell>
        <div>Site directory</div>
      </OrganizationShell>,
    );

    expect(screen.getAllByRole("link", { name: "Sites" })[0]).toHaveAttribute(
      "href",
      "/organization/sites",
    );
    expect(screen.getAllByRole("link", { name: "Sites" })[0]).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("opens a permission-filtered mobile navigation drawer and closes it", () => {
    render(
      <OrganizationShell>
        <div>Site directory</div>
      </OrganizationShell>,
    );

    const trigger = screen.getByRole("button", {
      name: "Open organization navigation",
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    const drawer = screen.getByRole("dialog", {
      name: "Organization navigation",
    });
    expect(within(drawer).getByRole("link", { name: "Sites" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(within(drawer).queryByRole("link", { name: "Plugins" })).toBeNull();
    expect(
      within(drawer).getByRole("link", { name: "All workspaces" }),
    ).toHaveAttribute("href", "/?lobby=1");
    expect(
      within(drawer).getByRole("link", { name: "All organizations" }),
    ).toHaveAttribute("href", "/organizations");

    fireEvent.click(
      within(drawer).getByRole("button", { name: "Close panel" }),
    );
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("hydrates desktop and organization-switch links after host annotations", async () => {
    const tree = (
      <OrganizationShell>
        <div>Site directory</div>
      </OrganizationShell>
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree);
    document.body.appendChild(container);
    const anchors = Array.from(container.querySelectorAll("a"));
    expect(anchors).toHaveLength(4);
    for (const anchor of anchors) {
      anchor.setAttribute("contenteditable", "false");
      anchor.style.cursor = "pointer";
    }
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
      expect(consoleError).not.toHaveBeenCalled();
      expect(recoverableError).not.toHaveBeenCalled();
      expect(Array.from(container.querySelectorAll("a"))).toEqual(anchors);
      expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(
        1,
      );
    } finally {
      act(() => root?.unmount());
      consoleError.mockRestore();
      container.remove();
    }
  });
});

describe("OrganizationShell workspace guide entry", () => {
  it("asks the organization guide host to reopen this organization's guide", () => {
    navigation.permissions = ["organizations.show"];
    useWorkspaceGuideUi.setState({ requestedKey: null });
    try {
      render(
        <OrganizationShell>
          <div>Home</div>
        </OrganizationShell>,
      );

      fireEvent.click(
        screen.getAllByRole("button", { name: "Workspace guide" })[0],
      );

      expect(useWorkspaceGuideUi.getState().requestedKey).toBe(
        "organization:harbour-group",
      );
    } finally {
      navigation.permissions = ["places.list"];
    }
  });

  it("hides the entry without an organization management grant", () => {
    render(
      <OrganizationShell>
        <div>Home</div>
      </OrganizationShell>,
    );

    expect(
      screen.queryByRole("button", { name: "Workspace guide" }),
    ).toBeNull();
  });
});
