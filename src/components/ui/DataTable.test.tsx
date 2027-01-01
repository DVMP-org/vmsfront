import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useLayoutEffect, useRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Column, DataTable, type FilterConfig } from "@dvmp-org/ui";
import { PaginationBar } from "./PaginationBar";

type Person = { id: string; name: string; role: string };

const columns: Column<Person>[] = [
  { key: "name", header: "Name", sortable: true },
  { key: "role", header: "Role" },
];

function PaginatedSelectionHarness({
  onArchive,
}: {
  onArchive: (ids: string[]) => void;
}) {
  const [page, setPage] = useState(1);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const rows =
    page === 1
      ? [
          { id: "row-1", name: "Ada", role: "Resident" },
          { id: "row-2", name: "Bea", role: "Resident" },
        ]
      : [
          { id: "row-3", name: "Chen", role: "Resident" },
          { id: "row-4", name: "Devi", role: "Resident" },
        ];

  return (
    <DataTable
      data={rows}
      columns={columns}
      selectable
      serverSide
      total={4}
      pageSize={2}
      currentPage={page}
      onPageChange={setPage}
      selectedRows={selectedRows}
      onSelectionChange={setSelectedRows}
      bulkActions={[{ label: "Export", onClick: onArchive }]}
    />
  );
}

describe("DataTable register foundation", () => {
  it("renders an optional labelled mobile representation without duplicating actions", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        tableLabel="People register"
        mobileSummary={(row) => (
          <div>
            <strong>{row.name}</strong>
            <span>{row.role}</span>
          </div>
        )}
      />,
    );

    expect(
      screen.getByRole("region", { name: "People register" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "People register row summaries" }),
    ).toHaveTextContent("AdaResident");
  });

  it("keeps the first data column sticky when requested", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        tableLabel="People register"
        stickyFirstColumn
      />,
    );

    const table = screen.getByRole("table", { name: "People register" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers[0]).toHaveClass("sticky", "left-0");
    expect(headers[1]).not.toHaveClass("sticky");
    const firstRow = within(table).getAllByRole("row")[1];
    expect(within(firstRow).getAllByRole("cell")[0]).toHaveClass(
      "sticky",
      "left-0",
    );
  });

  it("keeps stale data visible with an explicit retry action", () => {
    const retry = vi.fn();
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        isStale
        staleMessage="The latest update failed. Showing saved results."
        onRetry={retry}
      />,
    );

    expect(
      screen.getByText("The latest update failed. Showing saved results."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it("generates an accessible mobile summary when no custom card is supplied", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        tableLabel="People register"
      />,
    );

    expect(
      screen.getByRole("list", { name: "People register row summaries" }),
    ).toHaveTextContent("NameAdaRoleResident");
  });

  it("lets operators hide and restore columns", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
      />,
    );

    fireEvent.click(screen.getByText("Columns"));
    fireEvent.click(screen.getByRole("checkbox", { name: "Role" }));
    expect(screen.queryByRole("columnheader", { name: "Role" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Reset columns" }));
    expect(
      screen.getByRole("columnheader", { name: "Role" }),
    ).toBeInTheDocument();
  });

  it("toggles between the register and an optional card view", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        tableLabel="People register"
      />,
    );

    const cardToggle = screen.getByRole("button", { name: "Card view" });
    fireEvent.click(cardToggle);

    expect(
      screen.getByRole("list", { name: "People register cards" }),
    ).toHaveTextContent("NameAdaRoleResident");
    expect(cardToggle).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(cardToggle);

    expect(
      screen.queryByRole("list", { name: "People register cards" }),
    ).toBeNull();
    expect(cardToggle).toHaveAttribute("aria-pressed", "false");
  });

  it("can disable the optional card view", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        enableCardView={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Card view" })).toBeNull();
  });

  it("dismisses the column picker outside and on Escape without resetting choices", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
      />,
    );
    const trigger = screen.getByText("Columns").closest("summary")!;
    const picker = trigger.closest("details")!;
    fireEvent.click(trigger);
    const role = screen.getByRole("checkbox", { name: "Role" });
    fireEvent.pointerDown(role);
    fireEvent.click(role);
    expect(picker).toHaveAttribute("open");
    expect(role).not.toBeChecked();
    fireEvent.pointerDown(document.body, { pointerType: "touch" });
    expect(picker).not.toHaveAttribute("open");
    fireEvent.click(trigger);
    expect(role).not.toBeChecked();
    role.focus();
    fireEvent.keyDown(role, { key: "Escape" });
    expect(picker).not.toHaveAttribute("open");
    expect(trigger).toHaveFocus();
    expect(
      screen.queryByRole("columnheader", { name: "Role" }),
    ).not.toBeInTheDocument();
  });

  it("debounces remote search while keeping the input responsive", () => {
    vi.useFakeTimers();
    const onSearchChange = vi.fn();
    render(
      <DataTable
        data={[]}
        columns={columns}
        searchPlaceholder="Search people"
        onSearchChange={onSearchChange}
      />,
    );

    const search = screen.getByPlaceholderText("Search people");
    fireEvent.change(search, { target: { value: "Ada" } });
    expect(search).toHaveValue("Ada");
    expect(onSearchChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(onSearchChange).toHaveBeenCalledWith("Ada");
    vi.useRealTimers();
  });

  it("confirms a destructive bulk action for the selected rows", async () => {
    const archive = vi.fn();
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={columns}
        selectable
        bulkActions={[{ label: "Archive", onClick: archive }]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Select row" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(archive).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Archive?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(archive).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Archive?" })).getByRole(
        "button",
        { name: "Archive" },
      ),
    );
    await waitFor(() =>
      expect(archive).toHaveBeenCalledExactlyOnceWith(["one"]),
    );
  });

  it("selects and clears only the current page while keeping other page selections", () => {
    const archive = vi.fn();
    render(<PaginatedSelectionHarness onArchive={archive} />);

    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Page 2" }));
    expect(
      screen.getByRole("button", { name: "Select all" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    fireEvent.click(screen.getByRole("button", { name: "Page 1" }));
    expect(
      screen.getByRole("button", { name: "Deselect all" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Deselect all" }));
    expect(screen.getByText("2 items selected")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Export" }));

    expect(archive).toHaveBeenCalledExactlyOnceWith(["row-3", "row-4"]);
  });

  it("applies searchable select filters to client-side collections", async () => {
    render(
      <DataTable
        data={[
          { id: "one", name: "Ada", role: "Administrator" },
          { id: "two", name: "Tunde", role: "Resident" },
        ]}
        columns={columns}
        availableFilters={[
          {
            field: "role",
            label: "Scope",
            type: "select",
            options: [
              { value: "Administrator", label: "Administrator" },
              { value: "Resident", label: "Resident" },
            ],
          },
        ]}
      />,
    );

    fireEvent.change(
      screen.getAllByRole("combobox", { name: "Filter by Scope" })[0],
      {
        target: { value: "Resident" },
      },
    );
    await waitFor(() =>
      expect(screen.queryByText("Ada")).not.toBeInTheDocument(),
    );
    expect(screen.getAllByText("Tunde").length).toBeGreaterThan(0);
  });

  it("keeps common filters visible and groups the rest under More filters", () => {
    render(
      <DataTable
        data={[
          { id: "one", name: "Ada", role: "Resident" },
          { id: "two", name: "Tunde", role: "Administrator" },
        ]}
        columns={columns}
        availableFilters={[
          {
            field: "role",
            label: "Role",
            type: "select",
            options: [
              { value: "Resident", label: "Resident" },
              { value: "Administrator", label: "Administrator" },
            ],
          },
          {
            field: "site",
            label: "Site",
            type: "select",
            options: [{ value: "harbour", label: "Harbour Court" }],
          },
          {
            field: "created",
            label: "Created date",
            type: "date-range",
          },
        ]}
        initialFilters={[
          { field: "role", operator: "eq", value: "Resident" },
          { field: "created", operator: "gte", value: "2026-12-01" },
        ]}
      />,
    );

    expect(
      screen.getByRole("combobox", { name: "Filter by Role" }),
    ).toBeVisible();
    expect(
      screen.getByRole("combobox", { name: "Filter by Site" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Open filters, 2 applied" }),
    ).toBeInTheDocument();
    const moreFilters = screen.getByText("More filters").closest("details");
    expect(moreFilters).not.toHaveAttribute("open");
    expect(
      within(moreFilters!).getByLabelText("Filter by Created date range"),
    ).toBeInTheDocument();
    expect(screen.getByText("More filters")).toBeVisible();
    expect(
      screen.getAllByRole("button", { name: "Clear search and filters" })
        .length,
    ).toBeGreaterThan(0);

    fireEvent.click(screen.getByText("More filters"));

    expect(screen.getByLabelText("Filter by Created date range")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Clear additional" }));
    expect(
      screen.queryByRole("button", { name: "Remove Created date filter" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Remove Role filter" }),
    ).toBeVisible();
  });

  it("keeps filter edits made while the parent echoes an earlier filter list", async () => {
    const availableFilters = [
      {
        field: "role",
        label: "Role",
        type: "select" as const,
        options: [
          { value: "Resident", label: "Resident" },
          { value: "Administrator", label: "Administrator" },
        ],
      },
      {
        field: "site",
        label: "Site",
        type: "select" as const,
        options: [{ value: "harbour", label: "Harbour Court" }],
      },
    ];
    const onChange = vi.fn();
    function EchoRaceHarness() {
      const [filters, setFilters] = useState<FilterConfig[]>([]);
      const fired = useRef(false);
      // Simulate a second filter edit landing in the commit where the parent
      // echoes the first one back, before passive effects have flushed.
      useLayoutEffect(() => {
        if (fired.current || filters.length !== 1) return;
        fired.current = true;
        const select = document.querySelector<HTMLSelectElement>(
          'select[aria-label="Filter by Site"]',
        );
        if (!select) return;
        select.value = "harbour";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      }, [filters]);
      return (
        <DataTable
          data={[{ id: "one", name: "Ada", role: "Resident" }]}
          columns={columns}
          tableLabel="People"
          urlStateKey="people"
          availableFilters={availableFilters}
          initialFilters={filters}
          onFiltersChange={(next) => {
            onChange(next);
            if (onChange.mock.calls.length > 20) {
              throw new Error("Filter sync loop");
            }
            setFilters((current) =>
              JSON.stringify(current) === JSON.stringify(next)
                ? current
                : next,
            );
          }}
        />
      );
    }

    render(<EchoRaceHarness />);
    fireEvent.change(screen.getByLabelText("Filter by Role"), {
      target: { value: "Resident" },
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Filter by Role")).toHaveValue("Resident");
      expect(screen.getByLabelText("Filter by Site")).toHaveValue("harbour");
    });
    expect(onChange.mock.calls.length).toBeLessThanOrEqual(20);
    expect(window.location.search).toContain("list.people.filter.role=Resident");
    expect(window.location.search).toContain("list.people.filter.site=harbour");
  });

  it("applies filter changes driven by the parent", () => {
    function ExternalFilterHarness() {
      const [filters, setFilters] = useState<FilterConfig[]>([]);
      return (
        <>
          <button
            type="button"
            onClick={() =>
              setFilters([
                { field: "role", operator: "eq", value: "Administrator" },
              ])
            }
          >
            Only administrators
          </button>
          <DataTable
            data={[{ id: "one", name: "Ada", role: "Resident" }]}
            columns={columns}
            tableLabel="People"
            urlStateKey="people"
            availableFilters={[
              {
                field: "role",
                label: "Role",
                type: "select",
                options: [
                  { value: "Resident", label: "Resident" },
                  { value: "Administrator", label: "Administrator" },
                ],
              },
            ]}
            initialFilters={filters}
            onFiltersChange={(next) =>
              setFilters((current) =>
                JSON.stringify(current) === JSON.stringify(next)
                  ? current
                  : next,
              )
            }
          />
        </>
      );
    }

    render(<ExternalFilterHarness />);
    fireEvent.change(screen.getByLabelText("Filter by Role"), {
      target: { value: "Resident" },
    });
    expect(screen.getByLabelText("Filter by Role")).toHaveValue("Resident");

    fireEvent.click(screen.getByText("Only administrators"));
    expect(screen.getByLabelText("Filter by Role")).toHaveValue(
      "Administrator",
    );
    expect(window.location.search).toContain(
      "list.people.filter.role=Administrator",
    );
  });

  it("opens all filter criteria in the small-screen drawer", () => {
    render(
      <DataTable
        data={[]}
        columns={columns}
        tableLabel="People"
        availableFilters={[
          {
            field: "role",
            label: "Role",
            type: "select",
            options: [{ value: "Resident", label: "Resident" }],
          },
          {
            field: "created",
            label: "Created date",
            type: "date-range",
          },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Open filters" }));
    const drawer = screen.getByRole("dialog", { name: "People filters" });
    expect(within(drawer).getByLabelText("Filter by Role")).toBeInTheDocument();
    expect(
      within(drawer).getByLabelText("Filter by Created date range"),
    ).toBeInTheDocument();
    expect(
      within(drawer).getByRole("button", { name: "Show results" }),
    ).toBeVisible();
  });

  it("restores search, filters, and sorting from its URL namespace", async () => {
    window.history.replaceState(
      {},
      "",
      "/admin/people?keep=1&list.people.v=1&list.people.q=Tunde&list.people.filter.role=Resident&list.people.sort=name%3Adesc",
    );
    const onSearchChange = vi.fn();
    render(
      <DataTable
        data={[
          { id: "one", name: "Ada", role: "Resident" },
          { id: "two", name: "Tunde", role: "Resident" },
        ]}
        columns={columns}
        tableLabel="People"
        urlStateKey="people"
        searchPlaceholder="Search people"
        availableFilters={[
          {
            field: "role",
            label: "Role",
            type: "select",
            options: [
              { value: "Administrator", label: "Administrator" },
              { value: "Resident", label: "Resident" },
            ],
          },
        ]}
        onSearchChange={onSearchChange}
      />,
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText("Search people")).toHaveValue("Tunde");
      expect(
        screen.getAllByRole("combobox", { name: "Filter by Role" })[0],
      ).toHaveValue("Resident");
    });
    expect(screen.getAllByText("Tunde").length).toBeGreaterThan(0);
    expect(screen.queryByText("Ada")).not.toBeInTheDocument();
    expect(onSearchChange).toHaveBeenCalledWith("Tunde");
    expect(new URLSearchParams(window.location.search).get("keep")).toBe("1");
  });

  it("restores the requested page and page size from the URL", async () => {
    window.history.replaceState(
      {},
      "",
      "/admin/people?list.people.v=1&list.people.page=3&list.people.size=20",
    );
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();
    render(
      <DataTable
        data={[]}
        columns={columns}
        tableLabel="People"
        urlStateKey="people"
        serverSide
        total={60}
        currentPage={1}
        onPageChange={onPageChange}
        pageSize={10}
        pageSizeOptions={[10, 20]}
        onPageSizeChange={onPageSizeChange}
      />,
    );

    await waitFor(() => {
      expect(onPageChange).toHaveBeenCalledWith(3);
      expect(onPageSizeChange).toHaveBeenCalledWith(20);
    });
  });

  it("writes the selected page to its URL namespace", async () => {
    window.history.replaceState({}, "", "/admin/people?site=site-1");
    render(
      <DataTable
        data={Array.from({ length: 20 }, (_, index) => ({
          id: String(index + 1),
          name: `Person ${index + 1}`,
          role: "Resident",
        }))}
        columns={columns}
        tableLabel="People"
        urlStateKey="people"
        pageSize={10}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      const params = new URLSearchParams(window.location.search);
      expect(params.get("list.people.page")).toBe("2");
      expect(params.get("site")).toBe("site-1");
    });
  });

  it("writes filter and search changes into the URL without replacing other query values", async () => {
    window.history.replaceState({}, "", "/admin/people?site=site-1");
    render(
      <DataTable
        data={[
          { id: "one", name: "Ada", role: "Administrator" },
          { id: "two", name: "Tunde", role: "Resident" },
        ]}
        columns={columns}
        tableLabel="People"
        urlStateKey="people"
        searchPlaceholder="Search people"
        availableFilters={[
          {
            field: "role",
            label: "Role",
            type: "select",
            options: [
              { value: "Administrator", label: "Administrator" },
              { value: "Resident", label: "Resident" },
            ],
          },
        ]}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Search people"), {
      target: { value: "Tunde" },
    });
    fireEvent.change(
      screen.getAllByRole("combobox", { name: "Filter by Role" })[0],
      { target: { value: "Resident" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name" }));

    await waitFor(() => {
      const params = new URLSearchParams(window.location.search);
      expect(params.get("list.people.v")).toBe("1");
      expect(params.get("list.people.q")).toBe("Tunde");
      expect(params.get("list.people.filter.role")).toBe("Resident");
      expect(params.get("list.people.sort")).toBe("name:asc");
      expect(params.get("site")).toBe("site-1");
    });
  });

  it("lets Next's router see register URL updates made through history", async () => {
    window.history.replaceState(
      { __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: {} },
      "",
      "/admin/people/",
    );
    const originalReplaceState = window.history.replaceState;
    const routerUrls: string[] = [];
    window.history.replaceState = (data: unknown, unused, url) => {
      // Mirrors Next 15.5's patched replaceState: entries carrying __NA are
      // internal writes and are applied without reaching the router.
      if ((data as { __NA?: boolean } | null)?.__NA) {
        return originalReplaceState.call(window.history, data, unused, url);
      }
      if (url) routerUrls.push(String(url));
      return originalReplaceState.call(
        window.history,
        {
          ...((data as Record<string, unknown> | null) ?? {}),
          __NA: true,
          __PRIVATE_NEXTJS_INTERNALS_TREE: {},
        },
        unused,
        url,
      );
    };
    try {
      render(
        <DataTable
          data={[{ id: "one", name: "Ada", role: "Resident" }]}
          columns={columns}
          tableLabel="People"
          urlStateKey="people"
          availableFilters={[
            {
              field: "role",
              label: "Role",
              type: "select",
              options: [{ value: "Resident", label: "Resident" }],
            },
          ]}
        />,
      );

      fireEvent.change(
        screen.getAllByRole("combobox", { name: "Filter by Role" })[0],
        { target: { value: "Resident" } },
      );

      await waitFor(() => {
        expect(
          routerUrls.some((url) =>
            url.includes("list.people.filter.role=Resident"),
          ),
        ).toBe(true);
      });
      expect((window.history.state as { __NA?: boolean } | null)?.__NA).toBe(
        true,
      );
    } finally {
      window.history.replaceState = originalReplaceState;
    }
  });

  it("sorts formatted columns by their canonical value", () => {
    type Invoice = { id: string; name: string; amount: number };
    const invoiceColumns: Column<Invoice>[] = [
      { key: "name", header: "Invoice" },
      {
        key: "amountLabel",
        header: "Amount",
        sortable: true,
        sortValue: (row) => row.amount,
        accessor: (row) => `$${row.amount}`,
      },
    ];

    render(
      <DataTable
        data={[
          { id: "large", name: "Large", amount: 1000 },
          { id: "small", name: "Small", amount: 200 },
        ]}
        columns={invoiceColumns}
        tableLabel="Invoices"
        initialSort="amountLabel:asc"
      />,
    );

    const table = screen.getByRole("table", { name: "Invoices" });
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]).getByText("$200")).toBeInTheDocument();
    expect(within(rows[2]).getByText("$1000")).toBeInTheDocument();
  });
});

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState({}, "", "/");
});

describe("DataTable row identity", () => {
  it("gives rows without an id unique keys instead of [object Object]", () => {
    type Unidentified = { name: string; role: string };
    const unidentified: Column<Unidentified>[] = [
      { key: "name", header: "Name" },
      { key: "role", header: "Role" },
    ];
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <DataTable
        data={[
          { name: "Ada", role: "Manager" },
          { name: "Tunde", role: "Manager" },
        ]}
        columns={unidentified}
        tableLabel="Managers without ids"
        mobileSummary={(row) => <span>{row.name}</span>}
      />,
    );

    expect(screen.getAllByText("Ada").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Tunde").length).toBeGreaterThan(0);
    const duplicateKeyWarning = errorSpy.mock.calls.find((call) =>
      String(call[0]).includes("Encountered two children with the same key"),
    );
    expect(duplicateKeyWarning).toBeUndefined();
    errorSpy.mockRestore();
  });

  it("uses a primitive id when the row exposes one", () => {
    const rows = [{ assignment_id: "a-1", name: "Ada", role: "Manager" }];
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <DataTable
        data={rows}
        columns={columns as unknown as Column<(typeof rows)[0]>[]}
        tableLabel="Assigned managers"
        getRowId={(row: (typeof rows)[0]) => row.assignment_id}
      />,
    );

    expect(screen.getAllByText("Ada").length).toBeGreaterThan(0);
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});

describe("PaginationBar", () => {
  it("reports zero results without a nonsensical 1-0 range", () => {
    render(
      <PaginationBar
        page={1}
        pageSize={10}
        total={0}
        totalPages={0}
        resourceLabel="properties"
        onChange={() => undefined}
      />,
    );

    expect(
      screen.getByRole("navigation", { name: "properties pagination" }),
    ).toHaveTextContent("Showing 0-0 of 0 properties");
  });
});
