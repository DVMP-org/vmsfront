import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAppStore } from "@/store/app-store";
import { PlaceWorkspaceShell } from "./PlaceWorkspaceShell";
const m = vi.hoisted(() => ({
  context: vi.fn(),
  push: vi.fn(),
  homeRole: "resident",
  siteAdmin: true,
  path: "/workspace/home/",
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ placeId: "home" }),
  usePathname: () => m.path,
  useRouter: () => ({ push: m.push }),
}));
vi.mock("@/components/layout/Header", () => ({
  Header: ({
    onMenuClick,
    onAssistantToggle,
    assistantEnabled,
  }: {
    onMenuClick?: () => void;
    onAssistantToggle?: () => void;
    assistantEnabled?: boolean;
  }) => (
    <div>
      <button onClick={onMenuClick}>Open workspace menu</button>
      {assistantEnabled ? (
        <button type="button" onClick={onAssistantToggle}>
          Ask
        </button>
      ) : null}
    </div>
  ),
}));
vi.mock("@/features/ai-assistant/AiAssistant", () => ({
  AiAssistant: ({ placeId }: { placeId?: string }) => (
    <section>Enfold assistant conversation {placeId}</section>
  ),
}));
vi.mock("@/hooks/use-auth", () => ({
  useVerifyToken: () => ({
    data: {
      workspaces: [
        {
          id: "relationship-home",
          role: m.homeRole,
          site_id: "site",
          place: {
            id: "home",
            name: "My home",
            kind: "unit",
            site_id: "site",
            site_name: "Sunset Estate",
          },
        },
        {
          id: "relationship-office",
          role: "tenant",
          site_id: "site",
          place: {
            id: "office",
            name: "My office",
            kind: "space",
            site_id: "site",
            site_name: "Sunset Estate",
          },
        },
      ],
      site_workspaces: m.siteAdmin
        ? [
            {
              assignment_id: "assignment",
              role: "site_admin",
              site: { id: "site", name: "Sunset Estate" },
              effective_permissions: [],
            },
            {
              assignment_id: "assignment-b",
              role: "site_admin",
              site: {
                id: "site-b",
                name: "Oak Court",
                use_case: "residential",
              },
              effective_permissions: ["*"],
            },
          ]
        : [],
    },
  }),
}));
vi.mock("@/store/auth-store", () => ({
  useAuthStore: (selector: any) => selector({ user: { id: "user" } }),
}));
vi.mock("./api", () => ({ placeWorkspaceApi: { context: m.context } }));
afterEach(() => {
  vi.unstubAllEnvs();
});

beforeEach(() => {
  vi.resetAllMocks();
  m.path = "/workspace/home/";
  m.homeRole = "resident";
  m.siteAdmin = true;
  useAppStore.setState({ selectedSite: null });
  m.context.mockResolvedValue({
    place: {
      id: "home",
      name: "My home",
      site_id: "site",
      site_name: "Sunset Estate",
    },
    party: { id: "party" },
    effective_use_case: "residential",
    modules: ["access_control", "people", "billing", "leases", "forum"],
    is_place_admin: false,
    site_id: "site",
  });
});
function mount() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <PlaceWorkspaceShell>
        <h1>My dashboard</h1>
      </PlaceWorkspaceShell>
    </QueryClientProvider>,
  );
}
it("renders the reference-style home navigation with only available routes", async () => {
  mount();
  const navigation = await screen.findByRole("navigation", {
    name: "Place workspace navigation",
  });
  expect(navigation).toBeVisible();
  const activeLink = await screen.findByRole("link", { name: "Home overview" });
  expect(activeLink).toHaveAttribute("aria-current", "page");
  expect(activeLink).toHaveClass(
    "before:bg-[var(--vms-active-accent)]",
    "text-[var(--vms-ink)]",
  );
  expect(screen.getByRole("link", { name: "My lease" })).toHaveAttribute(
    "href",
    "/workspace/home/lease",
  );
  expect(screen.getByRole("link", { name: "My charges" })).toHaveAttribute(
    "href",
    "/workspace/home/charges",
  );
  expect(screen.getByRole("link", { name: "Invitations" })).toHaveAttribute(
    "href",
    "/workspace/home/invitations",
  );
  expect(screen.queryByRole("link", { name: "Maintenance" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Place settings" })).toBeNull();
  expect(screen.getByRole("link", { name: "All workspaces" })).toBeVisible();
});
it.each([
  ["/workspace/home/forums/topic/topic-1", "Community forum"],
  ["/workspace/home/movements/visitor-1", "Movement log"],
])("keeps the %s parent active on nested routes", async (path, label) => {
  m.path = path;
  mount();
  expect(await screen.findByRole("link", { name: label })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
it("keeps the workspace switcher on other Place pages", async () => {
  m.path = "/workspace/home/charges";
  mount();
  await screen.findByRole("navigation", { name: "Place workspace navigation" });
  fireEvent.click(screen.getAllByRole("button", { name: /My home/ })[0]);
  expect(screen.getByText("Sunset Estate management")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: /My office/ }));
  expect(m.push).toHaveBeenCalledWith("/workspace/office");
  // Switching a Place workspace keeps the Site as the operating context.
  expect(useAppStore.getState().selectedSite).toEqual({
    id: "site",
    name: "Sunset Estate",
  });
});
it("selects the authorized Site before leaving a different Site's Place", async () => {
  m.path = "/workspace/home/charges";
  mount();
  await screen.findByText("My dashboard");
  expect(useAppStore.getState().selectedSite?.id).toBe("site");
  const target = { id: "site-b", name: "Oak Court" };
  m.push.mockImplementation(() => useAppStore.getState().selectedSite);
  fireEvent.click(screen.getByRole("button", { name: /My home/ }));
  fireEvent.click(screen.getByRole("button", { name: /Oak Court management/ }));
  expect(m.push).toHaveBeenCalledWith("/admin?site_id=site-b");
  expect(m.push).toHaveReturnedWith(target);
  // The Place shell stays mounted until the new route is ready.
  expect(useAppStore.getState().selectedSite).toEqual(target);
});
it.each(["admin", "super_admin"])(
  "does not offer Site management for a Party %s role alone",
  async (role) => {
    m.homeRole = role;
    m.siteAdmin = false;
    mount();
    await screen.findByText("My dashboard");
    fireEvent.click(screen.getByRole("button", { name: /My home/ }));
    expect(screen.getByRole("button", { name: /My office/ })).toBeVisible();
    expect(
      screen.queryByText("Sunset Estate management", { exact: true }),
    ).toBeNull();
    expect(screen.queryByText("Administration")).toBeNull();
  },
);
it("shows the assistant entry when Place availability is enabled", async () => {
  vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
  m.context.mockResolvedValue({
    place: {
      id: "home",
      name: "My home",
      site_id: "site",
      site_name: "Sunset Estate",
    },
    party: { id: "party" },
    effective_use_case: "residential",
    modules: ["access_control", "ai_assistant"],
    is_place_admin: false,
    site_id: "site",
    assistant: {
      available: true,
      reason: null,
      module: "ai_assistant",
      workspace: "place",
      principal: "party",
      module_enabled: true,
      entitled: true,
      provider_configured: true,
      usage: null,
      entitlement: null,
    },
  });

  mount();

  fireEvent.click(await screen.findByRole("button", { name: "Ask" }));
  expect(
    await screen.findByText("Enfold assistant conversation home"),
  ).toBeVisible();
});
it("shows the assistant entry when the Site module is enabled but setup is incomplete", async () => {
  vi.stubEnv("NEXT_PUBLIC_AI_ASSISTANT_ENABLED", "true");
  m.context.mockResolvedValue({
    place: {
      id: "home",
      name: "My home",
      site_id: "site",
      site_name: "Sunset Estate",
    },
    party: { id: "party" },
    effective_use_case: "residential",
    modules: ["access_control", "ai_assistant"],
    is_place_admin: false,
    site_id: "site",
    assistant: {
      available: false,
      reason: "provider_not_configured",
      module: "ai_assistant",
      workspace: "place",
      principal: "party",
      module_enabled: true,
      entitled: true,
      provider_configured: false,
      usage: null,
      entitlement: null,
    },
  });

  mount();

  expect(await screen.findByRole("button", { name: "Ask" })).toBeVisible();
});

it("keeps the shell mounted while Place context resolves", () => {
  m.context.mockImplementation(() => new Promise(() => {}));
  mount();
  expect(
    screen.getByRole("navigation", { name: "Place workspace navigation" }),
  ).toBeVisible();
  expect(screen.getByRole("status")).toBeInTheDocument();
  expect(screen.queryByText("My dashboard")).toBeNull();
});
it("opens the mobile navigation as an isolated dialog and restores focus on Escape", async () => {
  mount();
  const trigger = screen.getByRole("button", { name: "Open workspace menu" });
  trigger.focus();
  await screen.findByText("My dashboard");
  fireEvent.click(trigger);
  const dialog = await screen.findByRole("dialog", { name: "Place workspace" });
  expect(dialog).toBeVisible();
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(document.body.style.overflow).toBe("hidden");
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(trigger).toHaveFocus();
  expect(document.body.style.overflow).not.toBe("hidden");
});
it("shows an API membership denial without rendering workspace content", async () => {
  m.context.mockRejectedValue(
    new Error("An active Party relationship to this Place is required"),
  );
  mount();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Party relationship",
  );
  expect(screen.queryByText("My dashboard")).toBeNull();
  expect(m.push).not.toHaveBeenCalled();
});
