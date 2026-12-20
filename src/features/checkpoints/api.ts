import { apiClient } from "@/lib/api-client";
import { ApiResponse, PaginatedResponse } from "@/types";
export interface Gate {
  id: string;
  name: string;
  slug?: string;
  site_id?: string;
  dependency_id?: string | null;
  place_id?: string | null;
  allowed_entry?: boolean;
  allowed_exit?: boolean;
  automatic_direction?: boolean;
  manual_direction_override?: boolean;
  policy_version?: number;
}
export interface ActiveCheckpoint {
  id: string;
  name: string;
  site_id: string;
  site_name: string;
  place_id?: string | null;
  place_name?: string | null;
  allowed_entry: boolean;
  allowed_exit: boolean;
  automatic_direction: boolean;
  manual_direction_override: boolean;
  offline_policy?: "deny" | "queue" | "allow_verified";
  allowed_credential_types?: string[];
  policy_version: number;
  operator_site_employee_id: string;
  operator_name: string;
}
export interface CheckpointConsoleContext extends ActiveCheckpoint {
  /** False when the manager may read this checkpoint but is not posted to it. */
  can_record: boolean;
  lanes: import("@/services/access-control-service").AccessLane[];
}
export interface CheckpointOperatorAssignment {
  id: string;
  gate_id: string;
  gate_name: string;
  site_id?: string;
  place?: {
    id: string;
    name: string;
    slug: string;
    kind: string;
    is_active: boolean;
  } | null;
  site_employee: {
    id: string;
    employee_number?: string | null;
    status?: string;
    user: {
      id: string;
      name?: string;
      first_name?: string | null;
      last_name?: string | null;
      email: string;
      is_active: boolean;
    };
  };
  assigned_by_site_admin_id?: string | null;
  assigned_at: string;
  is_active: boolean;
}
export interface CheckpointOperatorAssignments {
  place_id?: string | null;
  assignments: CheckpointOperatorAssignment[];
}
export interface Passage {
  id: string;
  organization_id?: string;
  visit_authorization_id?: string | null;
  visit_session_id?: string | null;
  visit_guest_id?: string | null;
  party_id?: string | null;
  subject_site_employee_id?: string | null;
  person_name?: string | null;
  subject_type?: "visitor" | "party" | "site_employee" | "unknown";
  gate_id: string;
  gate_name?: string | null;
  next_gate_id?: string | null;
  next_gate_name?: string | null;
  place_id?: string;
  place_name?: string | null;
  lane_id?: string | null;
  direction: "entry" | "exit";
  outcome: string;
  reason_code: string;
  credential_type?: string | null;
  credential_reference?: string | null;
  state_before?: string | null;
  state_after?: string | null;
  policy_version?: number;
  operator_site_employee_id?: string | null;
  operator_name?: string | null;
  device_id?: string | null;
  manual_override?: boolean;
  override_reason?: string | null;
  idempotency_key?: string;
  occurred_at: string;
  created_at?: string;
  replayed?: boolean;
}
export interface PassageInput {
  authorization_code?: string;
  credential?: string;
  guest_suffix?: string;
  direction?: "entry" | "exit";
  lane_id?: string;
  idempotency_key: string;
  device_id?: string;
  manual_override?: boolean;
  override_reason?: string;
}
export interface CredentialPreviewGuest {
  suffix: string;
  display_name: string;
  phone?: string | null;
  state: string;
  /** Checkpoint holding the guest's active presence, when checked in. */
  checked_in_at?: string | null;
  /** Checkpoint the guest must still pass in their current direction. */
  next_checkpoint?: string | null;
}
export interface CredentialPreviewInvitation {
  code: string;
  status: string;
  purpose?: string | null;
  valid_from: string;
  valid_to: string;
  max_uses?: number | null;
  uses_count: number;
  host_name?: string | null;
  place_name?: string | null;
}
export interface CredentialPreview {
  credential_reference: string;
  subject_type: "visitor" | "party" | "site_employee" | "unknown";
  credential_type: string;
  person_name?: string | null;
  invitation?: CredentialPreviewInvitation | null;
  guests: CredentialPreviewGuest[];
  requires_guest_selection: boolean;
  selected_guest_suffix?: string | null;
  suggested_direction?: "entry" | "exit" | null;
  can_check_in: boolean;
  can_check_out: boolean;
  blocking_reason?: string | null;
  /** The visitor passed this checkpoint but still owes a dependent one. */
  onward_required?: boolean;
  next_gate_id?: string | null;
  next_checkpoint?: string | null;
}
export interface AccessEventFilters {
  page?: number;
  page_size?: number;
  search?: string;
  place_id?: string;
  gate_id?: string;
  party_id?: string;
  subject_site_employee_id?: string;
  subject_type?: string;
  credential_type?: string;
  direction?: string;
  outcome?: string;
  occurred_from?: string;
  occurred_to?: string;
  sort?: string;
}
export interface AccessPresence {
  subject_type: string;
  party_id?: string | null;
  site_employee_id?: string | null;
  person_name: string;
  /** Absent when the person is on site but not in a specific place. */
  place_id?: string | null;
  place_name?: string | null;
  gate_id?: string | null;
  gate_name?: string | null;
  state: string;
  since: string;
}
export interface CheckpointMovement {
  id: string;
  place_id: string;
  source_gate_id: string;
  source_gate_name: string;
  target_gate_id: string;
  target_gate_name: string;
  direction: "entry" | "exit";
  route_group: string;
  is_active: boolean;
  description?: string | null;
  created_at: string;
  updated_at: string;
}
export const checkpointsApi = {
  gates: async (page: number, search: string) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<Gate>>>(
        "/admin/gates",
        { params: { page, page_size: 20, ...(search ? { search } : {}) } },
      )
    ).data,
  gate: async (id: string) =>
    (await apiClient.get<ApiResponse<Gate>>(`/admin/gate/${id}`)).data,
  active: async () =>
    (
      await apiClient.get<ApiResponse<ActiveCheckpoint>>(
        "/staff/checkpoints/active",
      )
    ).data,
  console: async () =>
    (
      await apiClient.get<ApiResponse<CheckpointConsoleContext>>(
        "/staff/checkpoints/console",
      )
    ).data,
  myAssignments: async () =>
    (
      await apiClient.get<ApiResponse<CheckpointOperatorAssignments>>(
        "/staff/checkpoints/operators/mine",
      )
    ).data,
  history: async (checkpointId: string, page: number) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<Passage>>>(
        "/staff/checkpoints/passages",
        {
          params: { page, page_size: 20 },
          headers: { "X-Checkpoint": checkpointId },
        },
      )
    ).data,
  preview: async (
    body: { credential: string; guest_suffix?: string },
    gateId?: string,
  ) =>
    (
      await apiClient.post<ApiResponse<CredentialPreview>>(
        "/staff/checkpoints/credentials/preview",
        body,
        gateId ? { headers: { "X-Checkpoint": gateId } } : undefined,
      )
    ).data,
  record: async (checkpointId: string, body: PassageInput) =>
    (
      await apiClient.post<ApiResponse<Passage>>(
        "/staff/checkpoints/passages",
        body,
        { headers: { "X-Checkpoint": checkpointId } },
      )
    ).data,
  operators: async (siteId?: string | null) =>
    (
      await apiClient.get<ApiResponse<CheckpointOperatorAssignments>>(
        "/admin/checkpoints/operators",
        { params: siteId ? { site_id: siteId } : {} },
      )
    ).data,
  assignOperator: async (gateId: string, siteEmployeeId: string) =>
    (
      await apiClient.put<ApiResponse<CheckpointOperatorAssignment>>(
        `/admin/checkpoints/${gateId}/operator`,
        { site_employee_id: siteEmployeeId },
      )
    ).data,
  setOperators: async (gateId: string, siteEmployeeIds: string[]) =>
    (
      await apiClient.put<ApiResponse<CheckpointOperatorAssignments>>(
        `/admin/checkpoints/${gateId}/operators`,
        { site_employee_ids: siteEmployeeIds },
      )
    ).data,
  event: async (id: string) =>
    (
      await apiClient.get<ApiResponse<Passage>>(
        `/admin/checkpoints/events/${id}`,
      )
    ).data,
  accessEvents: async (params: AccessEventFilters = {}) =>
    (
      await apiClient.get<ApiResponse<PaginatedResponse<Passage>>>(
        "/admin/access-events",
        { params },
      )
    ).data,
  accessEvent: async (id: string) =>
    (await apiClient.get<ApiResponse<Passage>>(`/admin/access-events/${id}`))
      .data,
  presence: async (params: { place_id?: string; gate_id?: string } = {}) =>
    (
      await apiClient.get<
        ApiResponse<{ items: AccessPresence[]; total: number }>
      >("/admin/access-events/presence", { params })
    ).data,
  movements: async (placeId: string) =>
    (
      await apiClient.get<ApiResponse<CheckpointMovement[]>>(
        "/admin/checkpoint-policy/movements",
        { params: { place_id: placeId } },
      )
    ).data,
  createMovement: async (body: {
    place_id: string;
    source_gate_id: string;
    target_gate_id: string;
    direction: "entry" | "exit";
    route_group?: string;
    description?: string;
  }) =>
    (
      await apiClient.post<ApiResponse<CheckpointMovement>>(
        "/admin/checkpoint-policy/movements",
        body,
      )
    ).data,
  deleteMovement: async (movementId: string) =>
    (
      await apiClient.delete<ApiResponse<unknown>>(
        `/admin/checkpoint-policy/movements/${movementId}`,
      )
    ).data,
};
