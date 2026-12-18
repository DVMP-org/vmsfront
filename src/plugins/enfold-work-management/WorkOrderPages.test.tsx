import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { PluginPageProps } from "@dvmp-org/plugin-sdk";
import { WorkOrderDetailPage } from "./pages/WorkOrderDetailPage";
import { WorkOrdersPage } from "./pages/WorkOrdersPage";
import { operations, type WorkOrder } from "./types";

const orderId = "11223344-5566-4788-99aa-bbccddeeff00";
const taskId = "22334455-6677-4889-aabb-ccddeeff0011";
const workerId = "30000000-0000-4000-8000-000000000003";
const assignmentId = "40000000-0000-4000-8000-000000000004";

function makeOrder(overrides: Partial<WorkOrder> = {}): WorkOrder {
    return {
        id: orderId,
        reference: "WO-2026-0042",
        title: "Repair lobby lift",
        description: "Lift B stops between floors.",
        status: "in_progress",
        priority: "high",
        place_id: null,
        place_name: null,
        assignee_name: "Tunde Balogun",
        tasks: [],
        assignments: [],
        events: [],
        ...overrides,
    };
}

function makeContext(
    handler: (operation: string, request?: { pathParameters?: Record<string, string>; body?: Record<string, unknown> }) => Promise<unknown>,
) {
    return {
        pluginId: "enfold-work-management",
        pluginVersion: "0.1.6",
        scope: { organizationId: "org-1", siteId: "site-1", placeId: "place-1" },
        api: { request: vi.fn(handler), close: vi.fn() },
    } as unknown as PluginPageProps["context"];
}

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("work-order pages", () => {
    it("creates a work order from the drawer and refreshes the register", async () => {
        const orders: WorkOrder[] = [makeOrder()];
        const create = vi.fn();
        const context = makeContext(async (operation, request) => {
            if (operation === operations.list) return [...orders];
            if (operation === operations.places) {
                return [{ id: "place-1", name: "Block B · Unit 204", kind: "unit" }];
            }
            if (operation === operations.create) {
                create(request?.body);
                const created = makeOrder({
                    id: "new-order",
                    reference: "WO-2026-0043",
                    title: String(request?.body?.title),
                    status: "open",
                    priority: String(request?.body?.priority ?? "normal"),
                });
                orders.unshift(created);
                return created;
            }
            return [];
        });

        render(<WorkOrdersPage context={context} params={{}} />);
        expect(await screen.findByText("Repair lobby lift")).toBeVisible();

        fireEvent.click(screen.getByRole("button", { name: "New work order" }));
        const dialog = await screen.findByRole("dialog", { name: /Create a work order/i });
        fireEvent.change(within(dialog).getByRole("textbox", { name: /Title/ }), {
            target: { value: "Replace corridor lights" },
        });
        fireEvent.click(within(dialog).getByRole("button", { name: "Create work order" }));

        await waitFor(() =>
            expect(create).toHaveBeenCalledWith({
                title: "Replace corridor lights",
                priority: "normal",
            }),
        );
        expect(await screen.findByText("Replace corridor lights")).toBeVisible();
    });

    it("adds a task, assigns a worker and revokes the assignment on the detail page", async () => {
        let detail = makeOrder({
            tasks: [
                {
                    id: taskId,
                    title: "Inspect lift controller",
                    status: "in_progress",
                    assignee_name: "Chidi Nwosu",
                },
            ],
        });
        const context = makeContext(async (operation, request) => {
            if (operation === operations.get) return detail;
            if (operation === operations.list) return [detail];
            if (operation === operations.places) {
                return [{ id: "place-1", name: "Block B · Unit 204", kind: "unit" }];
            }
            if (operation === operations.assignableWorkers) {
                return [
                    { id: workerId, display_name: "Lara James", role: "employee", source: "staff" },
                ];
            }
            if (operation === operations.createTask) {
                detail = {
                    ...detail,
                    tasks: [
                        ...(detail.tasks ?? []),
                        {
                            id: "task-new",
                            title: String(request?.body?.title),
                            status: "open",
                        },
                    ],
                };
                return detail.tasks.at(-1);
            }
            if (operation === operations.assign) {
                detail = {
                    ...detail,
                    assignments: [
                        {
                            id: assignmentId,
                            user_id: workerId,
                            user_name: "Lara James",
                            assignment_role: String(request?.body?.assignment_role),
                            assigned_at: new Date().toISOString(),
                        },
                    ],
                };
                return detail.assignments[0];
            }
            if (operation === operations.revokeAssignment) {
                detail = {
                    ...detail,
                    assignments: (detail.assignments ?? []).map((assignment) => ({
                        ...assignment,
                        revoked_at: new Date().toISOString(),
                        revocation_reason: "Removed from work order",
                    })),
                };
                return detail.assignments[0];
            }
            return detail;
        });

        render(<WorkOrderDetailPage context={context} params={{ orderId }} />);
        expect(await screen.findByRole("heading", { name: "Repair lobby lift" })).toBeVisible();

        fireEvent.click(screen.getByRole("button", { name: "Add task" }));
        const taskDialog = await screen.findByRole("dialog", { name: /Add task/i });
        fireEvent.change(within(taskDialog).getByRole("textbox", { name: /Task title/ }), {
            target: { value: "Confirm replacement part" },
        });
        fireEvent.click(within(taskDialog).getByRole("button", { name: "Add task" }));
        await waitFor(() =>
            expect(context.api.request).toHaveBeenCalledWith(
                operations.createTask,
                expect.objectContaining({
                    body: expect.objectContaining({ title: "Confirm replacement part" }),
                }),
            ),
        );

        fireEvent.click(screen.getByRole("button", { name: "Assign" }));
        const assignDialog = await screen.findByRole("dialog", { name: /Assign worker/i });
        await within(assignDialog).findByRole("option", { name: /Lara James/ });
        fireEvent.change(within(assignDialog).getByRole("combobox", { name: /Worker/ }), {
            target: { value: workerId },
        });
        fireEvent.click(within(assignDialog).getByRole("button", { name: "Assign worker" }));
        await waitFor(() =>
            expect(context.api.request).toHaveBeenCalledWith(
                operations.assign,
                expect.objectContaining({
                    body: expect.objectContaining({
                        user_id: workerId,
                        assignment_role: "assignee",
                    }),
                }),
            ),
        );
        expect(await screen.findByText("Lara James")).toBeVisible();

        fireEvent.click(screen.getByRole("button", { name: "Revoke" }));
        const confirmDialog = await screen.findByRole("dialog", {
            name: /Revoke this assignment/i,
        });
        fireEvent.click(within(confirmDialog).getByRole("button", { name: "Revoke assignment" }));
        await waitFor(() =>
            expect(context.api.request).toHaveBeenCalledWith(
                operations.revokeAssignment,
                expect.objectContaining({
                    pathParameters: { order_id: orderId, assignment_id: assignmentId },
                }),
            ),
        );
    });
});
