import type { Page, Route } from "@playwright/test";
import { vmsConfig } from "../configs/vms.config";

type Json = Record<string, any>;

export const WORK_MANAGEMENT_PLUGIN = "work-management";

export const WM_IDS = {
  placeId: "a1000000-0000-4000-8000-000000000001",
  orderId: "11223344-5566-4788-99aa-bbccddeeff00",
  taskId: "22334455-6677-4889-aabb-ccddeeff0011",
  newTaskId: "44556677-8899-4aab-bbcc-ddeeff001122",
  newOrderId: "33445566-7788-499a-aabb-ccddeeff0022",
  requestId: "55667788-99aa-4bbc-8dde-eff001122334",
  convertedOrderId: "778899aa-bbcc-4dde-8eff-001122334455",
  employeeId: "30000000-0000-4000-8000-000000000001",
  secondEmployeeId: "30000000-0000-4000-8000-000000000002",
  assignmentId: "60000000-0000-4000-8000-000000000001",
  templateId: "70000000-0000-4000-8000-000000000001",
  newTemplateId: "70000000-0000-4000-8000-000000000002",
  calendarId: "80000000-0000-4000-8000-000000000001",
} as const;

const VIEW = `${WORK_MANAGEMENT_PLUGIN}.work_orders.view`;
const MANAGE = `${WORK_MANAGEMENT_PLUGIN}.work_orders.manage`;
const ASSIGN = `${WORK_MANAGEMENT_PLUGIN}.work_orders.assign`;

const MAINTENANCE_STATUSES = [
  "open",
  "triaged",
  "assigned",
  "pending_approval",
  "in_progress",
  "resolved",
  "closed",
];
const PRIORITIES = ["low", "normal", "high", "urgent"];
const TASK_STATUSES = ["open", "in_progress", "blocked", "completed", "cancelled"];
const REVIEW_STATUSES = [
  "not_submitted",
  "pending",
  "changes_requested",
  "approved",
];
const ASSIGNMENT_ROLES = [
  "lead_manager",
  "supporting_manager",
  "task_owner",
  "assignee",
  "reviewer",
  "follower",
];

const uuid = { type: "string", format: "uuid" };
const text = (extra: Json = {}) => ({ type: "string", ...extra });
const numberSchema = (extra: Json = {}) => ({ type: "number", ...extra });
const integerSchema = (extra: Json = {}) => ({ type: "integer", ...extra });
const dateTime = { type: "string", format: "date-time" };
const dateOnly = { type: "string", format: "date" };
const uuidPath = (name: string) => ({ [name]: { type: "string", format: "uuid" } });

const viewProperties = {
  page: integerSchema({ minimum: 1 }),
  page_size: integerSchema({ minimum: 1, maximum: 100 }),
  search: text({ maxLength: 180 }),
  status: { type: "string", enum: MAINTENANCE_STATUSES },
  priority: { type: "string", enum: PRIORITIES },
  category: text({ maxLength: 48 }),
  place_id: uuid,
  assigned_to_employee_id: uuid,
  review_status: { type: "string", enum: REVIEW_STATUSES },
  hold: { type: "boolean" },
  cancelled: { type: "boolean" },
  view: {
    type: "string",
    enum: [
      "all",
      "open",
      "overdue",
      "due_today",
      "completed",
      "on_hold",
      "review_pending",
      "cancelled",
    ],
  },
  sort: {
    type: "string",
    enum: ["risk", "due_at", "priority", "created", "updated"],
  },
};

const reportProperties = {
  from_date: dateOnly,
  to_date: dateOnly,
  priority: { type: "string", enum: PRIORITIES },
  category: text({ maxLength: 48 }),
};

function operation(
  key: string,
  method: "GET" | "POST" | "PATCH" | "PUT",
  route: string,
  capability: string,
  properties: Json = {},
  required: string[] = [],
  pathParameters: Json = {},
) {
  return {
    key: `${WORK_MANAGEMENT_PLUGIN}.work_orders.${key}`,
    method,
    route,
    capability: `${WORK_MANAGEMENT_PLUGIN}.work_orders.${capability}`,
    path_parameters: pathParameters,
    request_schema: {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    },
  };
}

const workManagementOperations = [
  operation("list", "GET", "work-orders", VIEW, viewProperties),
  operation("my_work", "GET", "work-orders/my-work", VIEW),
  operation("options", "GET", "work-orders/options", VIEW),
  operation("assignable_workers", "GET", "work-orders/assignable-workers", ASSIGN, {
    category: text({ maxLength: 48 }),
  }),
  operation("get", "GET", "work-orders/{order_id}", VIEW, {}, [], uuidPath("order_id")),
  operation(
    "create",
    "POST",
    "work-orders",
    MANAGE,
    {
      title: text({ minLength: 3, maxLength: 180 }),
      description: text({ minLength: 10, maxLength: 10000 }),
      place_id: uuid,
      category: text({ minLength: 1, maxLength: 48 }),
      priority: { type: "string", enum: PRIORITIES },
      due_at: dateTime,
      scheduled_for: dateTime,
    },
    ["title", "description", "place_id", "category"],
  ),
  operation(
    "update",
    "PATCH",
    "work-orders/{order_id}",
    VIEW,
    {
      title: text({ minLength: 3, maxLength: 180 }),
      description: text({ minLength: 10, maxLength: 10000 }),
      place_id: uuid,
      category: text({ minLength: 1, maxLength: 48 }),
      priority: { type: "string", enum: PRIORITIES },
      due_at: dateTime,
      status: { type: "string", enum: MAINTENANCE_STATUSES },
    },
    [],
    uuidPath("order_id"),
  ),
  operation(
    "tasks.create",
    "POST",
    "work-orders/{order_id}/tasks",
    MANAGE,
    {
      title: text({ minLength: 1, maxLength: 180 }),
      description: text({ maxLength: 10000 }),
      parent_task_id: uuid,
      due_at: dateTime,
      estimated_hours: numberSchema({ minimum: 0 }),
      position: integerSchema({ minimum: 0 }),
      scheduled_start_at: dateTime,
      scheduled_end_at: dateTime,
    },
    ["title"],
    uuidPath("order_id"),
  ),
  operation(
    "tasks.update",
    "PATCH",
    "work-orders/{order_id}/tasks/{task_id}",
    VIEW,
    {
      title: text({ minLength: 1, maxLength: 180 }),
      description: text({ maxLength: 10000 }),
      parent_task_id: uuid,
      due_at: dateTime,
      estimated_hours: numberSchema({ minimum: 0 }),
      actual_hours: numberSchema({ minimum: 0 }),
      position: integerSchema({ minimum: 0 }),
      status: { type: "string", enum: TASK_STATUSES },
      scheduled_start_at: dateTime,
      scheduled_end_at: dateTime,
    },
    [],
    { ...uuidPath("order_id"), ...uuidPath("task_id") },
  ),
  operation(
    "assignments.create",
    "POST",
    "work-orders/{order_id}/assignments",
    ASSIGN,
    {
      site_employee_id: uuid,
      task_id: uuid,
      assignment_role: { type: "string", enum: ASSIGNMENT_ROLES },
    },
    ["site_employee_id", "assignment_role"],
    uuidPath("order_id"),
  ),
  operation("working_calendar.get", "GET", "work-orders/working-calendar", VIEW),
  operation(
    "working_calendar.update",
    "PUT",
    "work-orders/working-calendar",
    MANAGE,
    {
      timezone: text({ minLength: 1, maxLength: 64 }),
      working_days: { type: "array" },
      day_start: text(),
      day_end: text(),
      holidays: { type: "array" },
    },
  ),
  operation(
    "forecast",
    "GET",
    "work-orders/{order_id}/forecast",
    VIEW,
    {},
    [],
    uuidPath("order_id"),
  ),
  operation("templates.list", "GET", "templates", VIEW),
  operation(
    "templates.create",
    "POST",
    "templates",
    MANAGE,
    {
      name: text({ minLength: 1, maxLength: 180 }),
      description: text({ maxLength: 10000 }),
      category: text({ minLength: 1, maxLength: 48 }),
      default_priority: { type: "string", enum: PRIORITIES },
      tasks: { type: "array" },
      dependencies: { type: "array" },
    },
    ["name", "tasks"],
  ),
  operation(
    "intake.list",
    "GET",
    "work-orders/intake",
    VIEW,
    {
      page: integerSchema({ minimum: 1 }),
      page_size: integerSchema({ minimum: 1, maximum: 100 }),
      search: text({ maxLength: 180 }),
      status: { type: "string", enum: MAINTENANCE_STATUSES },
      priority: { type: "string", enum: PRIORITIES },
      category: text({ maxLength: 48 }),
    },
  ),
  operation(
    "intake.convert",
    "POST",
    "work-orders/intake/{maintenance_request_id}",
    MANAGE,
    {},
    [],
    uuidPath("maintenance_request_id"),
  ),
  operation("analytics.workload", "GET", "work-orders/analytics/workload", VIEW),
  operation(
    "reports.sla",
    "GET",
    "work-orders/reports/sla",
    VIEW,
    reportProperties,
  ),
  operation(
    "reports.kpis",
    "GET",
    "work-orders/reports/kpis",
    VIEW,
    reportProperties,
  ),
  operation(
    "assignment_suggestions",
    "GET",
    "work-orders/{order_id}/assignment-suggestions",
    ASSIGN,
    {},
    [],
    uuidPath("order_id"),
  ),
];

const domains = ["residential", "commercial", "hospitality", "mixed_use"];

export function workManagementManifest() {
  const route = (
    key: string,
    title: string,
    path: string,
    exportName: string,
    menu?: string,
    menuIcon?: string,
    icon?: string,
  ) => ({
    key: `${WORK_MANAGEMENT_PLUGIN}.${key}`,
    title,
    path: `/${path}`,
    permission: VIEW,
    layout: "admin",
    exportName,
    domains,
    ...(menu ? { menu } : {}),
    ...(menuIcon ? { menuIcon } : {}),
    ...(icon ? { icon } : {}),
  });

  return {
    name: WORK_MANAGEMENT_PLUGIN,
    title: "Work Management",
    version: "0.9.0",
    prefix: `/${WORK_MANAGEMENT_PLUGIN}`,
    supported_domains: domains,
    contributes: {
      routes: [
        route(
          "work-orders",
          "Work orders",
          "work-orders",
          "WorkOrdersPage",
          "Operations",
          "wrench",
          "clipboard-list",
        ),
        route(
          "my-work",
          "My work",
          "my-work",
          "MyWorkPage",
          "Operations",
          "wrench",
          "list-checks",
        ),
        route(
          "work-order-detail",
          "Work order detail",
          "work-orders/:orderId",
          "WorkOrderDetailPage",
        ),
        route(
          "work-calendar",
          "Work calendar",
          "calendar",
          "WorkCalendarPage",
          "Operations",
          "wrench",
          "calendar-days",
        ),
        route(
          "work-order-timeline",
          "Work order timeline",
          "work-orders/:orderId/timeline",
          "WorkOrderTimelinePage",
        ),
        route(
          "work-templates",
          "Work templates",
          "templates",
          "WorkTemplatesPage",
          "Planning",
          "calendar-clock",
          "layout-template",
        ),
        route(
          "work-intake",
          "Work intake",
          "intake",
          "WorkIntakePage",
          "Planning",
          "calendar-clock",
          "inbox",
        ),
        route(
          "work-reports",
          "Work reports",
          "reports",
          "WorkReportsPage",
          "Insights",
          "gauge",
          "bar-chart-3",
        ),
      ],
      widgets: [
        {
          key: `${WORK_MANAGEMENT_PLUGIN}.my_work`,
          title: "My work",
          slot: "site.dashboard.after_metrics",
          permission: VIEW,
          domains,
          grid_span: 6,
          exportName: "MyWorkWidget",
        },
        {
          key: `${WORK_MANAGEMENT_PLUGIN}.work_order_summary`,
          title: "Work order summary",
          slot: "site.work_order.summary",
          permission: VIEW,
          grid_span: 12,
          exportName: "WorkOrderSummaryWidget",
        },
        {
          key: `${WORK_MANAGEMENT_PLUGIN}.work_order_pulse`,
          title: "Work order pulse",
          slot: "site.dashboard.after_metrics",
          permission: VIEW,
          domains,
          grid_span: 6,
          exportName: "WorkOrderSummaryWidget",
        },
      ],
      operations: workManagementOperations,
    },
  };
}

function currentMonthDate(day = 15) {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-${String(day).padStart(2, "0")}T10:00:00Z`;
}

export function makeOptions(overrides: Json = {}) {
  return {
    domain: "residential",
    categories: [
      "plumbing",
      "electrical",
      "hvac",
      "structure",
      "elevator",
      "security",
      "cleaning",
      "common_area",
      "other",
    ],
    default_category: "other",
    places: [
      {
        id: WM_IDS.placeId,
        name: "Harbour Court · Lobby",
        kind: "space",
      },
    ],
    priorities: PRIORITIES,
    statuses: MAINTENANCE_STATUSES,
    task_statuses: TASK_STATUSES,
    review_statuses: REVIEW_STATUSES,
    assignment_roles: ASSIGNMENT_ROLES,
    dependency_kinds: ["hard", "soft"],
    dependency_types: [
      "finish_to_start",
      "start_to_start",
      "finish_to_finish",
      "start_to_finish",
    ],
    ...overrides,
  };
}

export function makeOrder(overrides: Json = {}) {
  return {
    id: WM_IDS.orderId,
    maintenance_request_id: null,
    reference: "WO-2026-0042",
    organization_id: "org-harbour",
    site_id: "site-harbour",
    created_by_user_id: "user-e2e",
    title: "Repair lobby lift",
    description: "Lift B stops between floors during the morning peak.",
    domain: "residential",
    request_type: "maintenance",
    category: "elevator",
    place_id: WM_IDS.placeId,
    place_name: "Harbour Court · Lobby",
    priority: "urgent",
    status: "open",
    due_at: currentMonthDate(15),
    scheduled_for: null,
    resolved_at: null,
    closed_at: null,
    assigned_to_employee_id: null,
    assigned_to_employee_name: "Maya Chen",
    approval_status: "approved",
    resolution_notes: null,
    currency: "NGN",
    cost_estimate: "520000.00",
    actual_cost: "487500.00",
    sla: {
      state: "tracked",
      response_due_at: "2026-12-29T12:00:00Z",
      resolution_due_at: "2026-12-31T17:00:00Z",
      first_response_at: "2026-12-29T10:30:00Z",
      response_breached: false,
      resolution_breached: false,
    },
    review_status: "not_submitted",
    completion_submitted_at: null,
    completion_submitted_by_user_id: null,
    completion_notes: null,
    reviewed_at: null,
    reviewed_by_user_id: null,
    review_notes: null,
    is_on_hold: false,
    hold_reason: null,
    cancelled_at: null,
    cancelled_by_user_id: null,
    cancellation_reason: null,
    is_overdue: false,
    is_cancelled: false,
    task_count: 1,
    completed_task_count: 0,
    created_at: "2026-12-28T09:00:00Z",
    updated_at: "2026-12-29T09:00:00Z",
    ...overrides,
  };
}

export function makeTask(overrides: Json = {}) {
  const orderId = String(overrides.work_order_id ?? WM_IDS.orderId);
  const taskId =
    orderId === WM_IDS.orderId ? WM_IDS.taskId : WM_IDS.newTaskId;
  return {
    id: taskId,
    work_order_id: orderId,
    parent_task_id: null,
    title: "Inspect lift controller",
    description: "Check controller fault codes and safety circuit.",
    status: "in_progress",
    due_at: null,
    scheduled_start_at: null,
    scheduled_end_at: null,
    estimated_hours: 2,
    actual_hours: null,
    position: 0,
    completed_at: null,
    completed_by_user_id: null,
    assignee_name: "Maya Chen",
    waiting_on_task_ids: [],
    completion_waiting_on_task_ids: [],
    soft_dependency_warnings: [],
    active_blocker_count: 0,
    running_time_entry_id: null,
    created_at: "2026-12-28T09:00:00Z",
    updated_at: "2026-12-28T09:00:00Z",
    ...overrides,
  };
}

export function makeDetail(overrides: Json = {}) {
  const base = makeOrder(overrides);
  const task = makeTask({
    work_order_id: base.id,
    title: "Inspect lift controller",
  });
  return {
    ...base,
    tasks: [task],
    checklist_items: [],
    assignments: [],
    dependencies: [],
    task_blockers: [],
    labour_allocations: [],
    time_entries: [],
    workload_warnings: [],
    events: [],
    activities: [],
    attachments: [],
    completion_blockers: {},
    ...overrides,
  };
}

export function makeCalendar(overrides: Json = {}) {
  return {
    id: WM_IDS.calendarId,
    organization_id: "org-harbour",
    site_id: "site-harbour",
    timezone: "Africa/Lagos",
    working_days: [0, 1, 2, 3, 4],
    day_start: "08:00",
    day_end: "17:00",
    holidays: ["2026-12-25"],
    created_by_user_id: "user-e2e",
    updated_by_user_id: "user-e2e",
    created_at: "2026-01-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    ...overrides,
  };
}

export function makeIntakeRequest(overrides: Json = {}) {
  return {
    maintenance_request_id: WM_IDS.requestId,
    title: "Lobby intercom buzzing continuously",
    description: "Residents report a constant buzz from the main entrance panel.",
    category: "electrical",
    priority: "high",
    status: "triaged",
    request_type: "maintenance",
    place_id: WM_IDS.placeId,
    place_name: "Harbour Court · Lobby",
    reported_by_name: "Ada Okafor",
    assigned_to_employee_id: null,
    assigned_to_employee_name: null,
    approval_status: "approved",
    due_at: "2026-12-31T10:00:00Z",
    scheduled_for: null,
    created_at: "2026-12-28T09:15:00Z",
    updated_at: "2026-12-28T09:15:00Z",
    sla: {
      state: "tracked",
      response_due_at: "2026-12-28T11:15:00Z",
      resolution_due_at: "2026-12-30T09:15:00Z",
      first_response_at: null,
      response_breached: true,
      resolution_breached: false,
    },
    ...overrides,
  };
}

export function makeWorkers() {
  return [
    {
      id: WM_IDS.employeeId,
      user_id: "user-maya",
      display_name: "Maya Chen",
      employee_number: "EMP-001",
      maintenance_categories: ["elevator", "electrical"],
      eligible: true,
    },
    {
      id: WM_IDS.secondEmployeeId,
      user_id: "user-daniel",
      display_name: "Daniel Okafor",
      employee_number: "EMP-002",
      maintenance_categories: ["plumbing", "elevator"],
      eligible: true,
    },
  ];
}

export function makeSuggestions(
  orderId: string = WM_IDS.orderId,
  reference: string = "WO-2026-0042",
) {
  return {
    order_id: orderId,
    order_reference: reference,
    category: "elevator",
    generated_at: "2026-12-29T10:00:00Z",
    suggestions: [
      {
        site_employee_id: WM_IDS.employeeId,
        user_id: "user-maya",
        display_name: "Maya Chen",
        employee_number: "EMP-001",
        maintenance_categories: ["elevator", "electrical"],
        eligible: true,
        available: true,
        already_assigned: false,
        recommended: true,
        score: 92,
        active_orders: 1,
        open_tasks: 2,
        blocked_tasks: 0,
        overdue_tasks: 0,
        planned_hours: 8,
        reasons: ["Available", "Category match", "Low open workload"],
      },
      {
        site_employee_id: WM_IDS.secondEmployeeId,
        user_id: "user-daniel",
        display_name: "Daniel Okafor",
        employee_number: "EMP-002",
        maintenance_categories: ["plumbing", "elevator"],
        eligible: true,
        available: true,
        already_assigned: false,
        recommended: false,
        score: 74,
        active_orders: 2,
        open_tasks: 3,
        blocked_tasks: 1,
        overdue_tasks: 0,
        planned_hours: 12,
        reasons: ["Category match", "Carrying an open blocker"],
      },
    ],
  };
}

export function makeSlaReport(overrides: Json = {}) {
  return {
    generated_at: "2026-12-29T10:00:00Z",
    summary: {
      total_orders: 12,
      response_tracked: 10,
      response_met: 8,
      response_breached: 2,
      response_pending: 0,
      response_compliance_rate: 0.875,
      resolution_tracked: 8,
      resolution_met: 6,
      resolution_breached: 2,
      resolution_pending: 0,
      resolution_compliance_rate: 0.625,
    },
    by_priority: [
      {
        priority: "urgent",
        total_orders: 5,
        response_tracked: 5,
        response_met: 4,
        response_breached: 1,
        response_pending: 0,
        response_compliance_rate: 0.8,
        resolution_tracked: 4,
        resolution_met: 3,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.75,
      },
      {
        priority: "high",
        total_orders: 7,
        response_tracked: 5,
        response_met: 4,
        response_breached: 1,
        response_pending: 0,
        response_compliance_rate: 0.8,
        resolution_tracked: 4,
        resolution_met: 3,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.75,
      },
    ],
    by_category: [
      {
        category: "plumbing",
        total_orders: 4,
        response_tracked: 4,
        response_met: 3,
        response_breached: 1,
        response_pending: 0,
        response_compliance_rate: 0.75,
        resolution_tracked: 3,
        resolution_met: 2,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.67,
      },
      {
        category: "elevator",
        total_orders: 8,
        response_tracked: 6,
        response_met: 5,
        response_breached: 1,
        response_pending: 0,
        response_compliance_rate: 0.83,
        resolution_tracked: 5,
        resolution_met: 4,
        resolution_breached: 1,
        resolution_pending: 0,
        resolution_compliance_rate: 0.8,
      },
    ],
    ...overrides,
  };
}

export function makeKpiReport(overrides: Json = {}) {
  return {
    generated_at: "2026-12-29T10:00:00Z",
    summary: {
      total_orders: 14,
      active_orders: 5,
      completed_orders: 8,
      cancelled_orders: 1,
      response_time_hours: 2.5,
      mttr_hours: 18,
      backlog_age_hours: 6,
      oldest_backlog_age_hours: 52,
      backlog_buckets: {
        under_24h: 2,
        days_1_to_3: 1,
        days_3_to_7: 1,
        over_7_days: 1,
      },
    },
    costs: [
      {
        currency: "NGN",
        orders_with_cost: 4,
        estimated_total: 520000,
        actual_total: 487500,
        variance: -32500,
      },
    ],
    ...overrides,
  };
}

export function makeWorkload(overrides: Json = {}) {
  return {
    generated_at: "2026-12-29T10:00:00Z",
    summary: {
      total_employees: 3,
      active_employees: 2,
      active_orders: 5,
      unassigned_active_orders: 2,
      overdue_orders: 1,
      on_hold_orders: 1,
      blocked_tasks: 2,
      planned_hours: 34,
      estimated_hours: 42,
      actual_hours: 19.5,
      warnings_count: 1,
    },
    employees: [
      {
        site_employee_id: WM_IDS.employeeId,
        user_id: "user-maya",
        display_name: "Maya Chen",
        employee_number: "EMP-001",
        active: true,
        maintenance_categories: ["elevator", "electrical"],
        active_orders: 2,
        active_assignments: 2,
        open_tasks: 3,
        completed_tasks: 4,
        blocked_tasks: 1,
        overdue_tasks: 0,
        planned_hours: 16,
        estimated_hours: 20,
        actual_hours: 11.5,
        blockers_owned: 1,
        warnings: ["Over capacity next week."],
      },
      {
        site_employee_id: WM_IDS.secondEmployeeId,
        user_id: "user-daniel",
        display_name: "Daniel Okafor",
        employee_number: "EMP-002",
        active: true,
        maintenance_categories: ["plumbing"],
        active_orders: 1,
        active_assignments: 1,
        open_tasks: 2,
        completed_tasks: 2,
        blocked_tasks: 0,
        overdue_tasks: 0,
        planned_hours: 8,
        estimated_hours: 10,
        actual_hours: 8,
        blockers_owned: 0,
        warnings: [],
      },
    ],
    ...overrides,
  };
}

export function makeTemplate(overrides: Json = {}) {
  return {
    id: WM_IDS.templateId,
    organization_id: "org-harbour",
    site_id: "site-harbour",
    name: "Lift fault response",
    description: "Standard response to a trapped lift or controller fault.",
    category: "elevator",
    default_priority: "urgent",
    tasks: [
      {
        key: "inspect",
        title: "Inspect lift controller",
        description: "Check fault codes and safety circuits.",
        estimated_hours: 1.5,
        parent_key: null,
        checklist_items: [
          { label: "Confirm lift is isolated", is_required: true },
        ],
      },
    ],
    dependencies: [],
    created_by_user_id: "user-e2e",
    created_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    ...overrides,
  };
}

export function makeForecast(
  orderId: string = WM_IDS.orderId,
  overrides: Json = {},
) {
  return {
    order_id: orderId,
    reference: "WO-2026-0042",
    title: "Repair lobby lift",
    status: "in_progress",
    generated_at: "2026-12-29T10:00:00Z",
    working_calendar: makeCalendar(),
    project_start_at: "2026-12-29T08:00:00Z",
    forecast_finish_at: "2026-12-30T17:00:00Z",
    tasks: [
      {
        task_id: WM_IDS.taskId,
        title: "Inspect lift controller",
        status: "completed",
        position: 0,
        duration_hours: 2,
        remaining_hours: 0,
        forecast_start_at: "2026-12-29T08:00:00Z",
        forecast_end_at: "2026-12-29T10:00:00Z",
        scheduled_start_at: null,
        scheduled_end_at: null,
        total_float_hours: 0,
        is_critical: true,
      },
      {
        task_id: WM_IDS.newTaskId,
        title: "Replace controller board",
        status: "open",
        position: 1,
        duration_hours: 4,
        remaining_hours: 4,
        forecast_start_at: "2026-12-29T10:00:00Z",
        forecast_end_at: "2026-12-30T14:00:00Z",
        scheduled_start_at: null,
        scheduled_end_at: null,
        total_float_hours: 0,
        is_critical: true,
      },
    ],
    dependencies: [
      {
        id: "90000000-0000-4000-8000-000000000001",
        work_order_id: orderId,
        predecessor_task_id: WM_IDS.taskId,
        successor_task_id: WM_IDS.newTaskId,
        dependency_kind: "hard",
        dependency_type: "finish_to_start",
        lag_hours: 0,
        created_by_user_id: "user-e2e",
        created_at: "2026-12-28T09:00:00Z",
      },
    ],
    ...overrides,
  };
}

export type CapturedRequest = {
  method: string;
  path: string;
  query: Record<string, string>;
  body: Json;
};

export type WorkManagementState = {
  options: Json;
  orders: Json[];
  details: Record<string, Json>;
  myWork: Json[];
  intake: Json[];
  workers: Json[];
  suggestions: Record<string, Json>;
  sla: Json;
  kpi: Json;
  workload: Json;
  filteredSla?: Json;
  filteredKpi?: Json;
  filteredWorkload?: Json;
  calendar: Json;
  templates: Json[];
  forecast: Record<string, Json>;
  requests: CapturedRequest[];
};

export function createWorkManagementState(
  overrides: Partial<WorkManagementState> = {},
): WorkManagementState {
  const defaultOrder = makeOrder();
  const orders = overrides.orders ?? [defaultOrder];
  return {
    options: overrides.options ?? makeOptions(),
    orders,
    details: overrides.details ?? {
      [defaultOrder.id]: makeDetail(),
    },
    myWork:
      overrides.myWork ??
      orders.filter((order) => Boolean(order.assigned_to_employee_name)),
    intake: overrides.intake ?? [],
    workers: overrides.workers ?? makeWorkers(),
    suggestions: overrides.suggestions ?? {
      [defaultOrder.id]: makeSuggestions(),
    },
    sla: overrides.sla ?? makeSlaReport(),
    kpi: overrides.kpi ?? makeKpiReport(),
    workload: overrides.workload ?? makeWorkload(),
    filteredSla: overrides.filteredSla,
    filteredKpi: overrides.filteredKpi,
    filteredWorkload: overrides.filteredWorkload,
    calendar: overrides.calendar ?? makeCalendar(),
    templates: overrides.templates ?? [makeTemplate()],
    forecast: overrides.forecast ?? {
      [defaultOrder.id]: makeForecast(),
    },
    requests: overrides.requests ?? [],
  };
}

function fixtureResponse(
  route: Route,
  payload: unknown,
  status = 200,
) {
  const origin = route.request().headers().origin;
  if (route.request().method() === "OPTIONS") {
    return route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": origin || "*",
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
        "access-control-allow-headers":
          route.request().headers()["access-control-request-headers"] || "*",
      },
    });
  }
  const isSuccess = status >= 200 && status < 300;
  return route.fulfill({
    status,
    json: isSuccess
      ? {
          success: true,
          status_code: status,
          message: "Success",
          data: payload,
        }
      : payload,
    headers: {
      "access-control-allow-origin": origin || "*",
      "access-control-allow-credentials": "true",
    },
  });
}

function asRecord(value: unknown): Json {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Json)
    : {};
}

function updateListOrder(state: WorkManagementState, id: string, patch: Json) {
  const index = state.orders.findIndex((order) => String(order.id) === id);
  if (index >= 0) {
    state.orders[index] = { ...state.orders[index], ...patch };
  }
  const detail = state.details[id];
  if (detail) {
    state.details[id] = { ...detail, ...patch };
  }
}

export async function installWorkManagementFixture(
  page: Page,
  state: WorkManagementState,
) {
  await page.route(
    `${vmsConfig.apiOrigin}/workspace/context**`,
    async (route) => {
      await fixtureResponse(route, {
        data: {
          contract_version: "vmscore.context/v2",
          organization_id: "org-harbour",
          organization_use_case: "residential",
          effective_use_case: "residential",
          site_id: "site-harbour",
          site_timezone: "Africa/Lagos",
          place_id: WM_IDS.placeId,
          context_scope: "administration",
          modules: ["dashboard", "plugins"],
          module_groups: [],
          active_plugins: [WORK_MANAGEMENT_PLUGIN],
          management: {
            mode: "local",
            management_required: true,
            is_administrator: true,
            effective_permissions: ["*"],
            roles: [
              {
                id: "role-admin",
                name: "Site Admin",
                code: "site_admin",
                permissions: ["*"],
              },
            ],
            selected_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
            authoritative_site: {
              id: "site-harbour",
              name: "Harbour Court",
              slug: "harbour-court",
              use_case: "residential",
              parent_site_id: null,
            },
          },
        },
      });
    },
  );

  await page.route(`${vmsConfig.apiOrigin}/admin/plugins**`, async (route) => {
    await fixtureResponse(route, {
      data: [
        {
          id: "plugin-work-management",
          name: WORK_MANAGEMENT_PLUGIN,
          version: "0.9.0",
          enabled: true,
          manifest: workManagementManifest(),
        },
      ],
    });
  });

  await page.route(
    `${vmsConfig.apiOrigin}/${WORK_MANAGEMENT_PLUGIN}/**`,
    async (route) => {
      if (route.request().method() === "OPTIONS") {
        await fixtureResponse(route, null);
        return;
      }
      const request = route.request();
      const method = request.method();
      const url = new URL(request.url());
      const pathname = url.pathname;
      const query = Object.fromEntries(url.searchParams.entries());
      let body: Json = {};
      if (method !== "GET" && method !== "DELETE" && method !== "HEAD") {
        try {
          body = asRecord(request.postDataJSON());
        } catch {
          body = {};
        }
      }
      state.requests.push({ method, path: pathname, query, body });
      const prefix = `/${WORK_MANAGEMENT_PLUGIN}`;
      const path = pathname.startsWith(prefix)
        ? pathname.slice(prefix.length)
        : pathname;

      if (method === "GET" && path === "/work-orders/options") {
        await fixtureResponse(route, state.options);
        return;
      }
      if (method === "GET" && path === "/work-orders/my-work") {
        await fixtureResponse(route, state.myWork);
        return;
      }
      if (method === "GET" && path === "/work-orders/intake") {
        const filtered = state.intake.filter((item) => {
          if (query.status && String(item.status) !== query.status) return false;
          if (query.priority && String(item.priority) !== query.priority) {
            return false;
          }
          if (
            query.category &&
            !String(item.category)
              .toLowerCase()
              .includes(query.category.toLowerCase())
          ) {
            return false;
          }
          if (query.search) {
            const haystack = `${item.title} ${item.description} ${item.category}`;
            if (!haystack.toLowerCase().includes(query.search.toLowerCase())) {
              return false;
            }
          }
          return true;
        });
        const pageNumber = Number(query.page || 1);
        const pageSize = Number(query.page_size || 20);
        const totalPages = pageSize > 0 ? Math.ceil(filtered.length / pageSize) : 0;
        const items = filtered.slice(
          (pageNumber - 1) * pageSize,
          pageNumber * pageSize,
        );
        await fixtureResponse(route, {
          items,
          total: filtered.length,
          page: pageNumber,
          page_size: pageSize,
          total_pages: totalPages,
        });
        return;
      }
      const intakeMatch = path.match(
        /^\/work-orders\/intake\/([0-9a-f-]{36})$/i,
      );
      if (method === "POST" && intakeMatch) {
        const requestId = intakeMatch[1];
        const index = state.intake.findIndex(
          (item) => String(item.maintenance_request_id) === requestId,
        );
        if (index < 0) {
          await fixtureResponse(route, { detail: "Maintenance request not found" }, 404);
          return;
        }
        const item = state.intake[index];
        const detail = makeDetail({
          id: WM_IDS.convertedOrderId,
          maintenance_request_id: requestId,
          reference: "WO-2026-0148",
          title: item.title,
          description: item.description,
          category: item.category,
          priority: item.priority,
          place_id: item.place_id,
          place_name: item.place_name,
          status: "triaged",
          request_type: item.request_type,
          created_at: "2026-12-29T11:00:00Z",
          updated_at: "2026-12-29T11:00:00Z",
          tasks: [],
          task_count: 0,
          completed_task_count: 0,
        });
        state.intake.splice(index, 1);
        state.orders.unshift(detail);
        state.details[detail.id] = detail;
        await fixtureResponse(route, detail, 201);
        return;
      }
      if (method === "GET" && path === "/work-orders/analytics/workload") {
        await fixtureResponse(route, state.workload);
        return;
      }
      if (method === "GET" && path === "/work-orders/reports/sla") {
        const filtered = Boolean(query.priority || query.category);
        await fixtureResponse(
          route,
          filtered && state.filteredSla ? state.filteredSla : state.sla,
        );
        return;
      }
      if (method === "GET" && path === "/work-orders/reports/kpis") {
        const filtered = Boolean(query.priority || query.category);
        await fixtureResponse(
          route,
          filtered && state.filteredKpi ? state.filteredKpi : state.kpi,
        );
        return;
      }
      if (method === "GET" && path === "/work-orders/assignable-workers") {
        await fixtureResponse(route, state.workers);
        return;
      }
      if (method === "GET" && path === "/work-orders/working-calendar") {
        await fixtureResponse(route, state.calendar);
        return;
      }
      if (method === "PUT" && path === "/work-orders/working-calendar") {
        state.calendar = {
          ...state.calendar,
          ...body,
          updated_at: "2026-12-29T11:30:00Z",
        };
        await fixtureResponse(route, state.calendar);
        return;
      }
      if (method === "GET" && path === "/templates") {
        await fixtureResponse(route, state.templates);
        return;
      }
      if (method === "POST" && path === "/templates") {
        const created = {
          id: WM_IDS.newTemplateId,
          organization_id: "org-harbour",
          site_id: "site-harbour",
          name: body.name,
          description: body.description ?? null,
          category: body.category ?? null,
          default_priority: body.default_priority ?? "normal",
          tasks: body.tasks ?? [],
          dependencies: body.dependencies ?? [],
          created_by_user_id: "user-e2e",
          created_at: "2026-12-29T11:30:00Z",
          updated_at: "2026-12-29T11:30:00Z",
        };
        state.templates = [...state.templates, created];
        await fixtureResponse(route, created, 201);
        return;
      }
      const suggestionMatch = path.match(
        /^\/work-orders\/([0-9a-f-]{36})\/assignment-suggestions$/i,
      );
      if (method === "GET" && suggestionMatch) {
        const orderId = suggestionMatch[1];
        const detail = state.details[orderId];
        await fixtureResponse(
          route,
          state.suggestions[orderId] ?? {
            order_id: orderId,
            order_reference: detail?.reference ?? "Work order",
            category: detail?.category ?? "other",
            generated_at: "2026-12-29T10:00:00Z",
            suggestions: [],
          },
        );
        return;
      }
      const forecastMatch = path.match(
        /^\/work-orders\/([0-9a-f-]{36})\/forecast$/i,
      );
      if (method === "GET" && forecastMatch) {
        const orderId = forecastMatch[1];
        const detail = state.details[orderId] ?? state.orders.find(
          (order) => String(order.id) === orderId,
        );
        await fixtureResponse(
          route,
          state.forecast[orderId] ??
            makeForecast(orderId, {
              reference: detail?.reference ?? "Work order",
              title: detail?.title ?? "Work order",
              status: detail?.status ?? "open",
            }),
        );
        return;
      }
      const tasksCreateMatch = path.match(
        /^\/work-orders\/([0-9a-f-]{36})\/tasks$/i,
      );
      if (method === "POST" && tasksCreateMatch) {
        const orderId = tasksCreateMatch[1];
        const detail = state.details[orderId];
        if (!detail) {
          await fixtureResponse(route, { detail: "Work order not found" }, 404);
          return;
        }
        const task = makeTask({
          id: WM_IDS.newTaskId,
          work_order_id: orderId,
          title: body.title,
          description: body.description ?? null,
          status: "open",
          position: detail.tasks?.length ?? 0,
          estimated_hours: body.estimated_hours ?? null,
          due_at: body.due_at ?? null,
          scheduled_start_at: body.scheduled_start_at ?? null,
          scheduled_end_at: body.scheduled_end_at ?? null,
          assignee_name: null,
        });
        detail.tasks = [...(detail.tasks ?? []), task];
        detail.task_count = detail.tasks.length;
        detail.completed_task_count = detail.tasks.filter(
          (item: Json) => item.status === "completed",
        ).length;
        updateListOrder(state, orderId, {
          task_count: detail.task_count,
          completed_task_count: detail.completed_task_count,
        });
        await fixtureResponse(route, task, 201);
        return;
      }
      const taskUpdateMatch = path.match(
        /^\/work-orders\/([0-9a-f-]{36})\/tasks\/([0-9a-f-]{36})$/i,
      );
      if (method === "PATCH" && taskUpdateMatch) {
        const orderId = taskUpdateMatch[1];
        const taskId = taskUpdateMatch[2];
        const detail = state.details[orderId];
        const task = detail?.tasks?.find(
          (item: Json) => String(item.id) === taskId,
        );
        if (!detail || !task) {
          await fixtureResponse(route, { detail: "Task not found" }, 404);
          return;
        }
        Object.assign(task, body, {
          completed_at:
            body.status === "completed"
              ? "2026-12-29T12:00:00Z"
              : task.completed_at,
          updated_at: "2026-12-29T12:00:00Z",
        });
        detail.completed_task_count = detail.tasks.filter(
          (item: Json) => item.status === "completed",
        ).length;
        updateListOrder(state, orderId, {
          completed_task_count: detail.completed_task_count,
        });
        await fixtureResponse(route, task);
        return;
      }
      const assignmentsCreateMatch = path.match(
        /^\/work-orders\/([0-9a-f-]{36})\/assignments$/i,
      );
      if (method === "POST" && assignmentsCreateMatch) {
        const orderId = assignmentsCreateMatch[1];
        const detail = state.details[orderId];
        if (!detail) {
          await fixtureResponse(route, { detail: "Work order not found" }, 404);
          return;
        }
        const worker = state.workers.find(
          (item) => String(item.id) === String(body.site_employee_id),
        );
        const assignment = {
          id: WM_IDS.assignmentId,
          work_order_id: orderId,
          task_id: body.task_id ?? null,
          site_employee_id: body.site_employee_id,
          user_id: worker?.user_id ?? null,
          user_name: worker?.display_name ?? "Site employee",
          assignment_role: body.assignment_role,
          assigned_by_user_id: "user-e2e",
          assigned_at: "2026-12-29T12:00:00Z",
          revoked_at: null,
          revocation_reason: null,
        };
        detail.assignments = [...(detail.assignments ?? []), assignment];
        detail.assigned_to_employee_id = assignment.site_employee_id;
        detail.assigned_to_employee_name = assignment.user_name;
        updateListOrder(state, orderId, {
          assigned_to_employee_id: assignment.site_employee_id,
          assigned_to_employee_name: assignment.user_name,
        });
        await fixtureResponse(route, assignment, 201);
        return;
      }
      const orderMatch = path.match(/^\/work-orders\/([0-9a-f-]{36})$/i);
      if (method === "GET" && orderMatch) {
        const detail = state.details[orderMatch[1]];
        if (!detail) {
          await fixtureResponse(route, { detail: "Work order not found" }, 404);
          return;
        }
        await fixtureResponse(route, detail);
        return;
      }
      if (method === "PATCH" && orderMatch) {
        const orderId = orderMatch[1];
        const detail = state.details[orderId];
        if (!detail) {
          await fixtureResponse(route, { detail: "Work order not found" }, 404);
          return;
        }
        const patch: Json = { ...body };
        if (patch.place_id) {
          const place = state.options.places.find(
            (item: Json) => String(item.id) === String(patch.place_id),
          );
          if (place) patch.place_name = place.name;
        }
        Object.assign(detail, patch, { updated_at: "2026-12-29T12:00:00Z" });
        updateListOrder(state, orderId, patch);
        await fixtureResponse(route, detail);
        return;
      }
      if (method === "GET" && path === "/work-orders") {
        const orders = state.orders;
        const isActive = (order: Json) =>
          !order.is_cancelled && !["resolved", "closed"].includes(String(order.status));
        const counts = {
          all: orders.length,
          open: orders.filter(isActive).length,
          overdue: orders.filter((order) => order.is_overdue).length,
          due_today: 0,
          completed: orders.filter(
            (order) =>
              order.status === "resolved" || order.status === "closed",
          ).length,
          on_hold: orders.filter((order) => order.is_on_hold && isActive(order))
            .length,
          review_pending: orders.filter(
            (order) =>
              order.review_status === "pending" && isActive(order),
          ).length,
          cancelled: orders.filter((order) => order.is_cancelled).length,
        };
        let filtered = orders;
        const view = query.view || "all";
        if (view === "open") filtered = filtered.filter(isActive);
        else if (view === "overdue") {
          filtered = filtered.filter((order) => order.is_overdue);
        } else if (view === "completed") {
          filtered = filtered.filter(
            (order) =>
              order.status === "resolved" || order.status === "closed",
          );
        } else if (view === "on_hold") {
          filtered = filtered.filter(
            (order) => order.is_on_hold && isActive(order),
          );
        } else if (view === "review_pending") {
          filtered = filtered.filter(
            (order) => order.review_status === "pending" && isActive(order),
          );
        } else if (view === "cancelled") {
          filtered = filtered.filter((order) => order.is_cancelled);
        } else if (view === "due_today") {
          filtered = filtered.filter(
            (order) =>
              order.due_at &&
              new Date(order.due_at).toDateString() === new Date().toDateString() &&
              isActive(order),
          );
        }
        if (query.status) {
          filtered = filtered.filter(
            (order) => String(order.status) === query.status,
          );
        }
        if (query.priority) {
          filtered = filtered.filter(
            (order) => String(order.priority) === query.priority,
          );
        }
        if (query.category) {
          filtered = filtered.filter(
            (order) => String(order.category) === query.category,
          );
        }
        if (query.place_id) {
          filtered = filtered.filter(
            (order) => String(order.place_id) === query.place_id,
          );
        }
        if (query.search) {
          const needle = query.search.toLowerCase();
          filtered = filtered.filter((order) =>
            `${order.reference} ${order.title} ${order.category} ${order.status} ${order.description}`
              .toLowerCase()
              .includes(needle),
          );
        }
        const pageNumber = Number(query.page || 1);
        const pageSize = Number(query.page_size || 20);
        const totalPages = pageSize > 0 ? Math.ceil(filtered.length / pageSize) : 0;
        const items = filtered.slice(
          (pageNumber - 1) * pageSize,
          pageNumber * pageSize,
        );
        await fixtureResponse(route, {
          items,
          total: filtered.length,
          page: pageNumber,
          page_size: pageSize,
          total_pages: totalPages,
          counts,
        });
        return;
      }
      if (method === "POST" && path === "/work-orders") {
        const place = state.options.places.find(
          (item: Json) => String(item.id) === String(body.place_id),
        );
        const detail = makeDetail({
          id: WM_IDS.newOrderId,
          reference: "WO-2026-0043",
          title: body.title,
          description: body.description,
          place_id: body.place_id,
          place_name: place?.name ?? "Harbour Court",
          category: body.category ?? "other",
          priority: body.priority ?? "normal",
          due_at: body.due_at ?? null,
          scheduled_for: body.scheduled_for ?? null,
          status: "open",
          tasks: [],
          task_count: 0,
          completed_task_count: 0,
          assigned_to_employee_name: null,
          created_at: "2026-12-29T11:00:00Z",
          updated_at: "2026-12-29T11:00:00Z",
        });
        state.orders.unshift(detail);
        state.details[detail.id] = detail;
        await fixtureResponse(route, detail, 201);
        return;
      }
      await fixtureResponse(
        route,
        { detail: `Unexpected Work Management operation: ${method} ${path}` },
        404,
      );
    },
  );
  return state;
}
