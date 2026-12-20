import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, expect, it, vi } from "vitest";
import { CheckpointAssignmentsModal } from "./CheckpointAssignmentsModal";
const m = vi.hoisted(() => ({
  employees: vi.fn(),
  operators: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@/features/employees/queries", () => ({
  useSiteEmployees: () => m.employees(),
}));
vi.mock("./api", () => ({
  checkpointsApi: { operators: m.operators, setOperators: m.save },
}));
beforeEach(() => {
  vi.resetAllMocks();
  m.employees.mockReturnValue({
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    data: {
      employees: [
        {
          id: "emp1",
          status: "active",
          effective_permissions: ["checkpoint_events.record"],
          roles: [{ id: "role-ops", name: "Operations officer" }],
          user: {
            name: "First employee",
            email: "one@example.test",
            is_active: true,
          },
        },
        {
          id: "emp2",
          status: "active",
          effective_permissions: ["checkpoint_events.record"],
          roles: [{ id: "role-security", name: "Security officer" }],
          user: {
            name: "Second employee",
            email: "two@example.test",
            is_active: true,
          },
        },
        {
          id: "emp3",
          status: "active",
          effective_permissions: ["maintenance_work.list"],
          roles: [{ id: "role-cleaner", name: "Cleaner" }],
          user: {
            name: "Third employee",
            email: "three@example.test",
            is_active: true,
          },
        },
      ],
    },
  });
  m.operators.mockResolvedValue({
    assignments: [{ gate_id: "gate", site_employee: { id: "emp1" } }],
  });
  m.save.mockResolvedValue({ assignments: [] });
});
function mount() {
  const close = vi.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <CheckpointAssignmentsModal
        gate={{ id: "gate", name: "Main Gate" }}
        siteId="site"
        onClose={close}
      />
    </QueryClientProvider>,
  );
  return { close };
}
it("loads current assignments and saves several Site employees", async () => {
  const { close } = mount();
  const first = await screen.findByRole("checkbox", { name: /First employee/ });
  await waitFor(() => expect(first).toBeChecked());
  expect(screen.getByText(/Security officer/)).toBeVisible();
  expect(
    screen.queryByRole("checkbox", { name: /Third employee/ }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: /Second employee/ }));
  fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
  await waitFor(() =>
    expect(m.save).toHaveBeenCalledWith("gate", ["emp1", "emp2"]),
  );
  await waitFor(() => expect(close).toHaveBeenCalled());
});
it("allows saving an empty selection to leave the checkpoint unassigned", async () => {
  const { close } = mount();
  const first = await screen.findByRole("checkbox", { name: /First employee/ });
  await waitFor(() => expect(first).toBeChecked());
  fireEvent.click(first);
  expect(screen.getByText(/leaves this checkpoint unassigned/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
  await waitFor(() => expect(m.save).toHaveBeenCalledWith("gate", []));
  await waitFor(() => expect(close).toHaveBeenCalled());
});
it("keeps the form open when the API rejects the selection", async () => {
  m.save.mockRejectedValue(
    new Error("Checkpoint assignment requires Site management"),
  );
  const { close } = mount();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Save assignments" }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Save assignments" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Checkpoint assignment requires Site management",
  );
  expect(close).not.toHaveBeenCalled();
});
