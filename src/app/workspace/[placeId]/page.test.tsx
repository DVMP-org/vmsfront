import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { PlaceWorkspacePage } from "@/features/place-workspace/PlaceWorkspacePage";
vi.mock("next/navigation", () => ({
  usePathname: () => "/workspace/unit",
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
const m = vi.hoisted(() => ({
  context: {} as any,
  announcements: vi.fn(),
  maintenance: vi.fn(),
  request: vi.fn(),
  members: vi.fn(),
  charges: vi.fn(),
  chargeHistory: vi.fn(),
  chargeDefinitions: vi.fn(),
  leases: vi.fn(),
  acknowledge: vi.fn(),
  movements: vi.fn(),
  invitations: vi.fn(),
}));
const generatedPlugins = vi.hoisted(() => ({
  PartyPluginPage: () => null,
}));
vi.mock("@/plugins/generated/plugin-registry.generated", () => ({
  GENERATED_PLUGINS: [
    {
      manifest: {
        name: "electricity",
        title: "Electricity",
        version: "0.1.1",
        frontend: { basePath: "/electricity" },
      },
      contributions: {
        routes: { "electricity.party": generatedPlugins.PartyPluginPage },
      },
    },
  ],
}));
vi.mock("@/features/place-workspace/PlaceWorkspaceShell", () => ({
  usePlaceWorkspace: () => m.context,
}));
vi.mock("@/features/place-workspace/api", () => ({
  placeWorkspaceApi: {
    announcements: m.announcements,
    maintenance: m.maintenance,
    requestMaintenance: m.request,
    members: m.members,
    charges: m.charges,
    chargeHistory: m.chargeHistory,
    chargeDefinitions: m.chargeDefinitions,
    leases: m.leases,
    acknowledgeCharge: m.acknowledge,
    movements: m.movements,
  },
}));
vi.mock("@/features/access-journey/AccessWorkspace", () => ({
  AccessWorkspace: () => <section>Invitation tools</section>,
}));
vi.mock("@/features/access-journey/api", () => ({
  accessJourneyApi: { list: m.invitations, cancel: vi.fn() },
}));
vi.mock("@/features/profile/ProfilePage", () => ({
  ProfilePage: ({ audience }: { audience: string }) => (
    <section>Shared profile ({audience})</section>
  ),
}));
vi.mock("@/features/guest-stay/GuestStayDashboard", () => ({
  GuestStayDashboard: () => <section>Stay details</section>,
}));
vi.mock("@/hooks/use-auth", () => ({
  useVerifyToken: () => ({
    data: { user: { name: "Resident", email: "resident@example.test" } },
  }),
}));
beforeEach(() => {
  vi.resetAllMocks();
  window.history.replaceState({}, "", "/workspace/unit");
  window.localStorage.clear();
  m.context = {
    place: { id: "unit", name: "APT 01", kind: "unit", is_active: true },
    party: {
      id: "party",
      display_name: "Resident",
      email: "resident@example.test",
    },
    relationships: [
      {
        id: "rel",
        role: "resident",
        place: { id: "unit" },
        party: { id: "party" },
      },
    ],
    is_place_admin: false,
    effective_use_case: "residential",
    modules: [
      "access_control",
      "maintenance",
      "communication",
      "billing",
      "people",
    ],
    maintenance_categories: ["plumbing", "other"],
  };
  m.announcements.mockResolvedValue([]);
  m.maintenance.mockResolvedValue({ items: [], total: 0 });
  m.charges.mockResolvedValue({ items: [], total: 0 });
  m.chargeHistory.mockResolvedValue({ items: [], total: 0, truncated: false });
  m.chargeDefinitions.mockResolvedValue({ items: [], total: 0 });
  m.leases.mockResolvedValue({ items: [], total: 0 });
  m.members.mockResolvedValue([]);
  m.movements.mockResolvedValue({ items: [], has_more: false });
  m.invitations.mockResolvedValue({ items: [], total: 0 });
  m.request.mockResolvedValue({ id: "request" });
});
function mount(section: string) {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <PlaceWorkspacePage section={section} />
    </QueryClientProvider>,
  );
}

const pendingLease = {
  id: "lease-1",
  reference: "LSE-2026-014",
  kind: "lease",
  status: "pending_signature",
  starts_at: "2026-01-01T00:00:00Z",
  ends_at: "2027-01-01T00:00:00Z",
  rent_amount: "500000.00",
  currency: "NGN",
  rent_cadence: "monthly",
  deposit_amount: "1000000.00",
  notice_days: 30,
  signed_at: null,
  accepted_at: null,
  activation_payment_requirement: "first_installment_required",
  cadence_selection: "party_selectable",
  charge_lines: [
    {
      id: "line-1",
      name: "Rent",
      amount: "500000.00",
      currency: "NGN",
      recurrence: "monthly",
      status: "applied",
    },
  ],
  documents: [],
};

it("summarizes the lease on the home and links to the lease workspace", async () => {
  m.context.modules = [...m.context.modules, "leases"];
  m.leases.mockResolvedValue({ items: [pendingLease], total: 1 });

  mount("overview");

  expect(await screen.findByText("Agreement")).toBeVisible();
  expect((await screen.findAllByText(/LSE-2026-014/)).length).toBeGreaterThan(
    0,
  );
  expect((await screen.findAllByText(/500,000/)).length).toBeGreaterThan(0);
  expect(screen.getByText(/Pending Signature/i)).toBeVisible();
  expect(
    screen.getByRole("link", { name: /Review agreement/ }),
  ).toHaveAttribute("href", "/workspace/unit/lease");
});

it("runs the lease cadence and activation flow on the lease workspace", async () => {
  m.context.modules = [...m.context.modules, "leases"];
  m.leases.mockResolvedValue({ items: [pendingLease], total: 1 });

  mount("lease");

  expect(
    await screen.findByRole("heading", { name: /Lease · LSE-2026-014/ }),
  ).toBeVisible();
  expect(
    screen.getAllByText("Choose your payment cadence").length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByRole("list", { name: "Lease progress" }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Rent")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Accept lease" }),
  ).toBeInTheDocument();
});
it("renders the configured resident dashboard with live empty states", async () => {
  mount("overview");
  expect((await screen.findAllByText("APT 01")).length).toBeGreaterThan(0);
  expect(await screen.findByText("Nothing scheduled")).toBeVisible();
  expect(screen.getByText("Coming up")).toBeVisible();
  expect(m.members).not.toHaveBeenCalled();
});
it("summarizes several due charges as readable dated installments", async () => {
  m.charges.mockResolvedValue({
    items: [
      {
        id: "schedule-1",
        title: "Quarterly service charge",
        due_date: "2026-12-01T00:00:00Z",
        amount: "12000.00",
        balance: "12000.00",
        currency: "NGN",
        status: "overdue",
        can_pay: true,
      },
      {
        id: "schedule-2",
        title: "Water charge",
        due_date: "2026-12-10T00:00:00Z",
        amount: "3500.00",
        balance: "3500.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
      },
      {
        id: "schedule-3",
        title: "Security levy",
        due_date: "2027-01-01T00:00:00Z",
        amount: "5000.00",
        balance: "5000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: false,
      },
      {
        id: "schedule-4",
        title: "Waste collection",
        due_date: "2027-02-01T00:00:00Z",
        amount: "1800.00",
        balance: "1800.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: false,
      },
    ],
    total: 4,
  });

  mount("overview");

  expect(await screen.findByText("Quarterly service charge")).toBeVisible();
  const viewCharge = screen.getByRole("link", { name: "View charge" });
  expect(viewCharge).toHaveAttribute(
    "href",
    "/workspace/unit/charges?charges_definition=&charge=schedule-1",
  );
  expect(viewCharge).toHaveClass(
    "bg-[var(--vms-action)]",
    "text-[var(--vms-on-action)]",
    "h-10",
  );
  expect(
    screen.getByRole("link", { name: "3 other open charges" }),
  ).toHaveAttribute("href", "/workspace/unit/charges");
  expect(screen.getAllByText(/^Due /).length).toBeGreaterThan(0);
  const comingUp = (await screen.findByText("Coming up")).closest("section");
  expect(comingUp).not.toBeNull();
  expect(
    within(comingUp as HTMLElement).queryByText(
      /Charge — Quarterly service charge/,
    ),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "3 other open charges" }),
  ).toBeVisible();
});

it("shows charge-definition balances on the Party charges register", async () => {
  m.chargeDefinitions.mockResolvedValue({
    items: [
      {
        definition_id: "rent-definition",
        title: "Monthly rent",
        recurrence: "monthly",
        is_recurring: true,
        is_flexible: false,
        amount: "950000.00",
        currency: "NGN",
        schedule_count: 4,
        open_count: 2,
        outstanding: "950000.00",
        paid: "2850000.00",
        next_due_date: "2026-12-12T00:00:00Z",
        can_pay: true,
        status: "outstanding",
      },
    ],
    total: 1,
  });

  m.chargeHistory.mockResolvedValue({
    items: [
      {
        id: "rent-december",
        title: "Monthly rent",
        due_date: "2026-12-12T00:00:00Z",
        amount: "950000.00",
        balance: "700000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
      },
      {
        id: "rent-november",
        title: "Monthly rent",
        due_date: "2026-11-12T00:00:00Z",
        amount: "950000.00",
        balance: "0.00",
        currency: "NGN",
        status: "paid",
        can_pay: false,
      },
    ],
    total: 2,
    truncated: false,
  });

  mount("charges");

  expect(
    await screen.findByRole("heading", { name: "Charge activity · NGN" }),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: /Outstanding:/ }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Paid:/ })).toBeInTheDocument();
});

it("shows filtered schedule balances by due month in charge detail", async () => {
  window.history.replaceState({}, "", "?charges_definition=rent-definition");
  m.chargeDefinitions.mockResolvedValue({ items: [], total: 0 });
  m.charges.mockResolvedValue({
    items: [
      {
        id: "rent-schedule",
        title: "Monthly rent",
        due_date: "2026-12-12T00:00:00Z",
        amount: "950000.00",
        balance: "700000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
      },
    ],
    total: 1,
    page: 1,
    page_size: 20,
  });
  m.chargeHistory.mockResolvedValue({
    items: [
      {
        id: "rent-schedule",
        title: "Monthly rent",
        due_date: "2026-12-12T00:00:00Z",
        amount: "950000.00",
        balance: "700000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
      },
    ],
    total: 1,
    truncated: false,
  });

  mount("charges");

  expect(
    await screen.findByRole("button", { name: "All charges" }),
  ).toBeVisible();
  expect(await screen.findByText("Next due")).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: /Charge activity/ }),
  ).not.toBeInTheDocument();
});
it("lists only visits that are still upcoming and not yet active", async () => {
  const future = new Date(Date.now() + 5 * 86_400_000).toISOString();
  const past = new Date(Date.now() - 3_600_000).toISOString();
  const base = {
    code: "INV-000001",
    qr_code_url: null,
    valid_from: future,
    valid_to: future,
    max_uses: 1,
    uses_count: 0,
    purpose: null,
    additional_information: null,
    requested_at: past,
    decided_at: null,
    host_party: { display_name: "Resident" },
    destination_place: {
      id: "unit",
      name: "APT 01",
      kind: "unit",
      address: "",
    },
  };
  m.invitations.mockResolvedValue({
    items: [
      {
        ...base,
        id: "active",
        status: "approved",
        display_status: "active",
        guests: [
          {
            id: "g-active",
            display_name_snapshot: "Active Visitor",
            suffix: "001",
            state: "checked_in",
            has_checked_in: true,
          },
        ],
      },
      {
        ...base,
        id: "upcoming",
        status: "approved",
        display_status: "approved",
        guests: [
          {
            id: "g-upcoming",
            display_name_snapshot: "Upcoming Visitor",
            suffix: "002",
            state: "not_checked_in",
            has_checked_in: false,
          },
        ],
      },
      {
        ...base,
        id: "requested",
        status: "requested",
        display_status: "requested",
        guests: [
          {
            id: "g-requested",
            display_name_snapshot: "Requested Visitor",
            suffix: "003",
            state: "not_checked_in",
            has_checked_in: false,
          },
        ],
      },
    ],
    total: 3,
  });

  mount("overview");

  const card = (await screen.findByText("Coming up")).closest("section");
  expect(card).not.toBeNull();
  expect(
    await within(card as HTMLElement).findByText(/Upcoming Visitor/),
  ).toBeVisible();
  expect(within(card as HTMLElement).queryByText("Active Visitor")).toBeNull();
});

it("shows the latest notice above the dashboard", async () => {
  m.announcements.mockResolvedValue([
    {
      id: "announcement-1",
      title: "Water supply maintenance",
      body: "Water will be unavailable between 10:00 and 12:00.",
      priority: "urgent",
      published_at: "2026-11-18T09:00:00Z",
      is_pinned: false,
    },
    {
      id: "announcement-2",
      title: "New gym hours",
      body: "The gym now opens at 05:00.",
      priority: "normal",
      published_at: "2026-11-17T09:00:00Z",
      is_pinned: false,
    },
  ]);

  mount("overview");
  expect(await screen.findByText("Latest notice")).toBeVisible();
  expect(await screen.findByText("Water supply maintenance")).toBeVisible();
  expect(
    screen.getByRole("link", {
      name: "View notice: Water supply maintenance",
    }),
  ).toHaveAttribute("href", "/workspace/unit/announcements");
  expect(
    screen.getByRole("button", {
      name: "Dismiss notice: Water supply maintenance",
    }),
  ).toBeInTheDocument();
});

it("renders a single announcement without layering", async () => {
  m.announcements.mockResolvedValue([
    {
      id: "announcement-single",
      title: "Lift service",
      body: "The lift will be serviced on Friday.",
      priority: "high",
      published_at: "2026-11-18T09:00:00Z",
      is_pinned: false,
    },
  ]);

  mount("overview");
  expect(await screen.findByText("Lift service")).toBeVisible();
});

it("keeps a dismissed announcement off the dashboard after a reload", async () => {
  m.announcements.mockResolvedValue([
    {
      id: "announcement-dismiss",
      title: "Water shutdown",
      body: "Water off between 10:00 and 12:00.",
      priority: "urgent",
      published_at: "2026-11-18T09:00:00Z",
      is_pinned: false,
    },
  ]);

  const view = mount("overview");
  fireEvent.click(
    await screen.findByRole("button", {
      name: "Dismiss notice: Water shutdown",
    }),
  );
  await waitFor(() =>
    expect(screen.queryByText("Water shutdown")).not.toBeInTheDocument(),
  );
  expect(
    JSON.parse(
      window.localStorage.getItem("vms.announcements.dismissed.party.unit") ??
        "[]",
    ),
  ).toContain("announcement-dismiss");

  view.unmount();
  mount("overview");
  expect(await screen.findByText("Latest notice")).toBeVisible();
  expect(screen.queryByText("Water shutdown")).not.toBeInTheDocument();
});

it("denies direct settings navigation for an ordinary resident", () => {
  mount("settings");
  expect(screen.getByText("Page unavailable")).toBeVisible();
  expect(m.members).not.toHaveBeenCalled();
});

it("mounts the bundled party plugin page for an active navigation section", () => {
  m.context = {
    ...m.context,
    organization_id: "org-1",
    site_id: "site-1",
    active_plugins: ["electricity"],
    plugin_navigation: [
      {
        plugin: "electricity",
        key: "electricity.party",
        label: "Electricity",
        route: "/electricity",
        permission: "electricity.purchases.list",
      },
    ],
    plugin_pages: [
      {
        plugin: "electricity",
        plugin_id: "plugin-electricity",
        version: "0.1.1",
        prefix: "/electricity",
        routes: [
          {
            key: "electricity.party",
            title: "Electricity",
            path: "/electricity",
            permission: "electricity.purchases.list",
            layout: "workspace",
            exportName: "ElectricityPartyPage",
            domains: ["residential"],
          },
        ],
        operations: [],
      },
    ],
  };

  mount("electricity");

  expect(screen.getByRole("heading", { name: "Electricity" })).toBeVisible();
  expect(screen.queryByText("Plugin page unavailable")).not.toBeInTheDocument();
});

it("shows an unavailable state when the active plugin projects no bundled page", () => {
  m.context = {
    ...m.context,
    active_plugins: ["electricity"],
    plugin_navigation: [
      {
        plugin: "electricity",
        key: "electricity.party",
        label: "Electricity",
        route: "/electricity",
        permission: "electricity.purchases.list",
      },
    ],
    plugin_pages: [],
  };

  mount("electricity");

  expect(screen.getByText("Plugin page unavailable")).toBeVisible();
});

it("renders invitations through the Party workspace tools", () => {
  mount("invitations");
  expect(screen.getByText("Invitation tools")).toBeVisible();
});
it("submits a maintenance request for the current Place", async () => {
  mount("maintenance");
  fireEvent.click(screen.getByRole("button", { name: /Report an issue/ }));
  fireEvent.change(screen.getByRole("textbox", { name: /Title/ }), {
    target: { value: "Kitchen leak" },
  });
  fireEvent.change(
    screen.getByRole("textbox", { name: /Describe the issue/ }),
    { target: { value: "The kitchen tap is leaking continuously." } },
  );
  fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
  await waitFor(() =>
    expect(m.request).toHaveBeenCalledWith(
      "unit",
      expect.objectContaining({ title: "Kitchen leak", category: "plumbing" }),
    ),
  );
});
it("opens a maintenance request in a drawer below xl", async () => {
  m.maintenance.mockResolvedValue({
    items: [
      {
        id: "request-1",
        title: "Kitchen tap leaking",
        description: "Water pools under the sink cabinet.",
        category: "plumbing",
        priority: "high",
        status: "assigned",
        created_at: "2026-11-01T09:00:00Z",
      },
    ],
    total: 1,
  });

  mount("maintenance");
  fireEvent.click(
    await screen.findByRole("button", { name: "Kitchen tap leaking" }),
  );

  const drawer = await screen.findByRole("dialog", {
    name: "Maintenance request",
  });
  expect(
    within(drawer).getByText("Water pools under the sink cabinet."),
  ).toBeVisible();
  expect(within(drawer).getByText(/Current status · Assigned/)).toBeVisible();
});
it("renders visitors, movements, charges, announcements and profile sections", async () => {
  mount("visitors");
  expect(
    (
      await screen.findAllByText(
        /No visitors to show|Visitors on your invitations/,
      )
    ).length,
  ).toBeGreaterThan(0);
});

it("renders the movement log with audience controls", async () => {
  mount("movements");
  expect(
    await screen.findByRole("button", { name: "My visitors" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "My access" })).toBeInTheDocument();
  expect(await screen.findByText("No movement recorded")).toBeVisible();
});

it("lists charge definitions before opening the schedule ledger", async () => {
  m.chargeDefinitions.mockResolvedValue({
    items: [
      {
        definition_id: "definition",
        title: "Service charge",
        recurrence: "quarterly",
        is_recurring: true,
        is_flexible: false,
        amount: "100000.00",
        currency: "NGN",
        schedule_count: 4,
        open_count: 1,
        outstanding: "100000.00",
        paid: 0,
        next_due_date: "2026-11-20T00:00:00Z",
        last_due_date: "2027-08-20T00:00:00Z",
        can_pay: true,
        acknowledged_cadence: null,
        status: "outstanding",
      },
    ],
    total: 1,
  });
  m.chargeHistory.mockResolvedValue({
    items: [
      {
        id: "schedule",
        title: "Service charge",
        definition_id: "definition",
        due_date: "2026-11-20T00:00:00Z",
        amount: "100000.00",
        balance: "100000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
        assignment_id: "assignment",
        recurrence: "quarterly",
        is_recurring: true,
        is_flexible: false,
        acknowledged_cadence: null,
      },
    ],
    total: 1,
    truncated: false,
  });

  mount("charges");

  expect(await screen.findByText("Paid to date")).toBeVisible();
  expect((await screen.findAllByText("1 open / 4")).length).toBeGreaterThan(0);
  expect(m.charges).not.toHaveBeenCalled();
  expect(
    screen.getByPlaceholderText("Search charge definitions..."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Sort by Outstanding" }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("combobox", { name: "Filter by Status" }).length,
  ).toBeGreaterThan(0);

  const openCharge = await screen.findAllByRole("button", {
    name: "Open Service charge",
  });
  fireEvent.click(openCharge[0]);

  await waitFor(() =>
    expect(m.chargeHistory).toHaveBeenCalledWith("unit", "definition"),
  );
  expect(
    await screen.findByRole("button", { name: "All charges" }),
  ).toBeVisible();
  expect(await screen.findByText("Next due")).toBeVisible();
  expect(
    screen.getAllByRole("button", { name: /^Pay/ }).length,
  ).toBeGreaterThan(0);
});

it("shows next payment details and acknowledges a flexible frequency", async () => {
  m.acknowledge.mockResolvedValue({
    id: "ack",
    charge_assignment_id: "assignment",
    party_id: "party",
    cadence: "quarterly",
    baseline_cadence: "monthly",
    note: null,
    acknowledged_at: "2026-11-10T10:00:00Z",
  });
  m.chargeDefinitions.mockResolvedValue({
    items: [
      {
        definition_id: "definition",
        title: "Service charge",
        recurrence: "monthly",
        is_recurring: true,
        is_flexible: true,
        amount: "15000.00",
        currency: "NGN",
        schedule_count: 1,
        open_count: 1,
        outstanding: "15000.00",
        paid: 0,
        next_due_date: "2026-12-01T00:00:00Z",
        last_due_date: "2026-12-01T00:00:00Z",
        can_pay: true,
        acknowledged_cadence: null,
        status: "outstanding",
      },
    ],
    total: 1,
  });
  m.chargeHistory.mockResolvedValue({
    items: [
      {
        id: "schedule",
        title: "Service charge",
        due_date: "2026-12-01T00:00:00Z",
        amount: "15000.00",
        balance: "15000.00",
        currency: "NGN",
        status: "scheduled",
        can_pay: true,
        assignment_id: "assignment",
        recurrence: "monthly",
        is_recurring: true,
        is_flexible: true,
        acknowledged_cadence: null,
      },
    ],
    total: 1,
    truncated: false,
  });

  mount("charges");
  const openCharge = await screen.findAllByRole("button", {
    name: "Open Service charge",
  });
  fireEvent.click(openCharge[0]);

  expect(await screen.findByText(/Next payment/)).toBeVisible();
  expect(await screen.findByText(/not acknowledged yet/i)).toBeVisible();
  expect(await screen.findByText(/frequency not acknowledged/i)).toBeVisible();
  expect(screen.getAllByText(/Monthly/).length).toBeGreaterThan(0);
  expect(
    screen.getByPlaceholderText("Search due dates, amounts or status..."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Sort by Due date" }),
  ).toBeInTheDocument();
  expect(
    screen.getAllByRole("combobox", { name: "Filter by Type" }).length,
  ).toBeGreaterThan(0);

  fireEvent.click(
    screen.getByRole("button", { name: "Acknowledge frequency" }),
  );
  const modal = await screen.findByRole("dialog", {
    name: "Acknowledge this fee",
  });
  fireEvent.change(within(modal).getByLabelText(/How often will you pay/), {
    target: { value: "quarterly" },
  });
  fireEvent.click(
    within(modal).getByRole("button", { name: /Acknowledge Quarterly/ }),
  );

  await waitFor(() =>
    expect(m.acknowledge).toHaveBeenCalledWith("unit", "assignment", {
      cadence: "quarterly",
      note: null,
    }),
  );
});

it("renders published announcements", async () => {
  m.announcements.mockResolvedValue([
    {
      id: "announcement",
      title: "Water supply maintenance",
      body: "Water will be unavailable between 10:00 and 12:00.",
      published_at: "2026-11-18T09:00:00Z",
      is_pinned: true,
    },
  ]);
  mount("announcements");
  expect(
    (await screen.findAllByText("Water supply maintenance")).length,
  ).toBeGreaterThan(0);
  expect(
    screen.getByRole("textbox", { name: "Search announcements" }),
  ).toBeInTheDocument();
});

it("renders the shared profile inside the workspace shell", async () => {
  mount("profile");
  expect(await screen.findByText("Shared profile (resident)")).toBeVisible();
});

it("shows Place settings to a Place administrator", async () => {
  m.context.is_place_admin = true;
  mount("settings");
  expect(
    await screen.findByRole("heading", {
      name: "Account notification preferences",
    }),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("tab", { name: "Household access" }));
  expect(
    await screen.findByRole("button", { name: "Add household member" }),
  ).toBeVisible();
  await waitFor(() => expect(m.members).toHaveBeenCalledWith("unit"));
});

it("offers account notification settings and saves Place visitor preferences", async () => {
  m.context.is_place_admin = true;
  mount("settings");

  const tabs = await screen.findByRole("navigation", {
    name: "Place settings",
  });
  expect(
    await screen.findByRole("link", {
      name: /Manage notification preferences/,
    }),
  ).toHaveAttribute("href", "/notifications/preferences");
  fireEvent.click(
    within(tabs).getByRole("tab", { name: "Visitor preferences" }),
  );

  const approval = await screen.findByRole("switch", {
    name: "Require visitor approval",
  });
  expect(approval).toBeChecked();
  expect(screen.queryByText("Unsaved changes")).toBeNull();

  fireEvent.click(approval);

  expect(approval).not.toBeChecked();
  expect(await screen.findByText("Unsaved changes")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(screen.queryByText("Unsaved changes")).toBeNull());
});
