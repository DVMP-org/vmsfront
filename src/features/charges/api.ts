import { apiClient } from "@/lib/api-client";
import type { ApiResponse, PaginatedResponse } from "@/types";

export interface Definition {
  id: string;
  site_id: string;
  name: string;
  description: string | null;
  amount: string;
  currency: string;
  recurrence: string;
  start_date?: string | null;
  /** Last date a schedule may fall on. NULL means the charge runs on. */
  end_date?: string | null;
  is_active: boolean;
  /** Fees priced flexibly let the payer acknowledge a coarser cadence. */
  is_flexible?: boolean;
  created_by_site_admin_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface DefinitionActivity {
  definition_id: string;
  currency: string;
  assignment_count: number;
  active_assignment_count: number;
  suspended_assignment_count: number;
  ended_assignment_count: number;
  lease_assignment_count: number;
  schedule_count: number;
  scheduled_schedule_count: number;
  paid_schedule_count: number;
  void_schedule_count: number;
  partial_schedule_count: number;
  billed_amount: string;
  paid_amount: string;
  outstanding_amount: string;
  waived_amount: string;
  monthly_activity: DefinitionActivityPoint[];
}

export interface DefinitionActivityPoint {
  month: string;
  count: number;
  billed: string;
  paid: string;
  outstanding: string;
}

export interface Assignment {
  id: string;
  charge_definition_id: string;
  charge_definition: Definition;
  target_site_id?: string;
  target_place: { id: string; name: string };
  target_place_group_id?: string | null;
  target_place_group_name?: string | null;
  current_responsibility: {
    id: string;
    created_by_site_admin_id?: string | null;
    responsible_party: {
      id?: string;
      kind?: string;
      display_name: string;
      email?: string | null;
    };
  } | null;
  outstanding_amount: string;
  /** Cadence the payer acknowledged for a flexible fee, if any. */
  acknowledged_cadence?: string | null;
  schedule_count?: number;
  open_schedule_count?: number;
  next_due_date?: string | null;
  status?: string;
  effective_from?: string | null;
  created_by_site_admin_id?: string | null;
}

export interface Schedule {
  id: string;
  charge_assignment_id: string;
  due_date: string;
  amount: string;
  amount_paid: string;
  waived_amount: string;
  balance: string;
  currency: string;
  status: string;
  charge_definition: Definition;
  target_place: { id: string; name: string };
  current_responsibility?: {
    id: string;
    responsible_party: { display_name: string };
  } | null;
  adjustments: ScheduleAdjustment[];
}

export interface ScheduleAdjustment {
  id: string;
  charge_schedule_id: string;
  kind: "waiver" | "reversal";
  amount: string;
  reason: string;
  reverses_adjustment_id?: string | null;
  created_at: string;
}

export interface AssignmentSkip {
  place_id: string;
  place_name: string;
  reason: string;
}

export interface AssignTargetsResult {
  created: Assignment[];
  skipped: AssignmentSkip[];
  target_count: number;
}

const base = "/admin/charges";
const get = async <T>(path: string, params?: object) =>
  (await apiClient.get<ApiResponse<T>>(base + path, { params })).data;
const post = async <T>(path: string, body: object) =>
  (await apiClient.post<ApiResponse<T>>(base + path, body)).data;

export const chargesApi = {
  definitions: (page: number, siteId?: string | null) =>
    get<PaginatedResponse<Definition>>("/definitions", {
      page,
      page_size: 20,
      ...(siteId ? { site_id: siteId } : {}),
    }),
  definition: (id: string) => get<Definition>(`/definitions/${id}`),
  definitionActivity: (id: string) =>
    get<DefinitionActivity>(`/definitions/${id}/activity`),
  create: (body: object) => post<Definition>("/definitions", body),
  update: async (id: string, body: object) =>
    (
      await apiClient.patch<ApiResponse<Definition>>(
        `${base}/definitions/${id}`,
        body,
      )
    ).data,
  assignments: (id: string, page = 1, status?: string, search?: string) =>
    get<PaginatedResponse<Assignment>>("/assignments", {
      charge_definition_id: id,
      status,
      search,
      page,
      page_size: 20,
    }),
  assignment: (id: string) => get<Assignment>(`/assignments/${id}`),
  allAssignments: async (page = 1, pageSize = 100) =>
    get<PaginatedResponse<Assignment>>("/assignments", {
      page,
      page_size: pageSize,
    }),
  assign: (body: object) => post<Assignment>("/assignments", body),
  assignGroup: (body: object) => post<Assignment[]>("/assignments/group", body),
  assignTargets: (body: object) =>
    post<AssignTargetsResult>("/assignments/targets", body),
  schedules: (id: string, page = 1) =>
    get<PaginatedResponse<Schedule>>("/schedules", {
      assignment_id: id,
      page,
      page_size: 20,
    }),
  waiveSchedule: (id: string, body: { amount: string; reason: string }) =>
    post<Schedule>(`/schedules/${id}/waivers`, body),
  waiveSchedules: (body: { schedule_ids: string[]; reason: string }) =>
    post<Schedule[]>("/schedules/waivers/bulk", body),
  reverseScheduleWaiver: (
    scheduleId: string,
    adjustmentId: string,
    body: { reason: string },
  ) =>
    post<Schedule>(
      `/schedules/${scheduleId}/waivers/${adjustmentId}/reverse`,
      body,
    ),
  allSchedules: (page = 1, status?: string, search?: string) =>
    get<PaginatedResponse<Schedule>>("/schedules", {
      page,
      page_size: 20,
      ...(status ? { status } : {}),
      ...(search ? { search } : {}),
    }),
  transfer: (id: string, body: object) =>
    post(`/assignments/${id}/transfer`, body),
  assignResponsibility: (id: string, body: object) =>
    post(`/assignments/${id}/responsibility`, body),
};
