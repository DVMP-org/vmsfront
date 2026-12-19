import { apiClient } from "@/lib/api-client";
import type { AssistantAvailability } from "@/features/ai-assistant/api";
import type { LeaseDocument } from "@/features/leases/api";
import type { PluginApiOperationDeclaration } from "@/types/plugin";
import type {
  ApiResponse,
  WorkspaceParty,
  WorkspacePlace,
  WorkspaceRelationship,
} from "@/types";
export interface PlaceContext {
  place: WorkspacePlace;
  party: WorkspaceParty;
  relationships: WorkspaceRelationship[];
  is_place_admin: boolean;
  guest_access_expired: boolean;
  effective_use_case:
    "residential" | "commercial" | "hospitality" | "mixed_use";
  modules: string[];
  maintenance_categories: string[];
  organization_id?: string;
  site_id: string;
  site_timezone: string | null;
  /** Plugin slugs active on this Place's Site. */
  active_plugins?: string[];
  /** Server-owned assistant availability for this workspace. */
  assistant?: AssistantAvailability;
  /** Navigation contributed by those plugins for the party workspace. */
  plugin_navigation?: Array<{
    plugin: string;
    key: string;
    label: string;
    route: string;
    permission: string;
  }>;
  /** Bundled plugin routes and operations active plugins project here. */
  plugin_pages?: PlacePluginPage[];
}

export interface PlacePluginRoute {
  key: string;
  title: string;
  path: string;
  permission: string;
  layout: "admin" | "workspace";
  exportName: string;
  domains?: string[];
}

export interface PlacePluginPage {
  plugin: string;
  plugin_id?: string;
  version?: string;
  prefix?: string;
  routes: PlacePluginRoute[];
  operations: PluginApiOperationDeclaration[];
}
export interface Announcement {
  id: string;
  title: string;
  body: string;
  /** low | normal | high | urgent — drives the dashboard alert badge. */
  priority?: string;
  published_at: string;
  is_pinned: boolean;
}
export interface PersonalMaintenance {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  created_at: string;
}
/** One charge inside the tenant's lease plan. */
export interface LeaseChargeSummary {
  id: string;
  name: string;
  /** The total this line bills for the whole term; the cadence splits it. */
  amount: string;
  currency: string;
  recurrence: string;
  /** The coarser cadence the Party accepted, when it differs. */
  accepted_recurrence?: string | null;
  /** The payments the cadence makes of that total, when the term is bounded. */
  installment_count?: number | null;
  installment_amount?: string | null;
  last_installment_amount?: string | null;
  status: string;
}

/** One cadence choice supplied while accepting a lease offer. */
export interface LeaseCadenceChoice {
  line_id: string;
  cadence: string;
}

/**
 * The tenant's own agreement for this Place.
 *
 * `accepted_at` is the Party's acknowledgement. On leaseable Places, canonical
 * charge schedules are prepared then so payment policy can be met before the
 * Party activates the lease.
 */
export interface LeaseAgreement {
  id: string;
  reference: string | null;
  kind: string;
  status: string;
  starts_at: string;
  ends_at: string | null;
  rent_amount: string | null;
  currency: string;
  rent_cadence: string | null;
  deposit_amount: string | null;
  notice_days: number;
  signed_at: string | null;
  accepted_at: string | null;
  activation_payment_requirement?:
    | "first_installment_required"
    | "due_charges_required"
    | "no_prepayment_required"
    | null;
  /** Whether the Site lets the Party choose a coarser cadence. */
  cadence_selection?: "party_selectable" | "admin_only" | null;
  charge_lines: LeaseChargeSummary[];
  documents?: LeaseDocument[];
  document_folders?: Array<{ id: string; name: string }>;
}

export interface PlaceCharge {
  id: string;
  title: string;
  /** Definition this charge was billed from, used to group the ledger. */
  definition_id?: string;
  due_date: string;
  amount: string;
  balance: string;
  currency: string;
  status: string;
  /** `paid` when a waiver settled your own charge, `closed` when a waiver wrote off someone else's. */
  display_status?: string | null;
  /** Whether the caller is the Party accountable for this charge. */
  is_mine?: boolean;
  /** Party that holds this charge, and whether that responsibility is still active. */
  responsible_party_name?: string | null;
  responsible_party_status?: string | null;
  can_pay: boolean;
  /** Why this schedule has no Pay action, when the server blocks settlement. */
  pay_blocked_reason?: string | null;
  /** Assignment the schedule belongs to, needed to acknowledge a cadence. */
  assignment_id?: string;
  /** Baseline billing rhythm of the charge definition. */
  recurrence?: string;
  is_recurring?: boolean;
  /** Fees priced flexibly let the payer acknowledge a coarser cadence. */
  is_flexible?: boolean;
  /** Whether the Site policy lets the payer choose the cadence. */
  cadence_selectable?: boolean;
  /** False once a payment or adjustment exists: the run can no longer be re-split. */
  cadence_changeable?: boolean;
  acknowledged_cadence?: string | null;
  acknowledged_at?: string | null;
  responsible_party_id?: string | null;
}
export interface ChargeInstallmentOption {
  cadence: string;
  installment_count: number;
  installment_amount: string;
  last_installment_amount: string;
}

/** What each allowed cadence costs, computed by the server from the tenure total. */
export interface ChargeInstallmentPlan {
  assignment_id: string;
  currency: string;
  tenure_total: string;
  tenure_start: string;
  tenure_end: string | null;
  is_flexible: boolean;
  /** False when money has already moved, so the frequency is frozen. */
  changeable: boolean;
  options: ChargeInstallmentOption[];
}

/** One row per charge definition billed at a Place, with ledger totals. */
export interface PlaceChargeDefinition {
  definition_id: string;
  title: string;
  recurrence: string;
  is_recurring: boolean;
  is_flexible: boolean;
  cadence_selectable?: boolean;
  amount: string;
  currency: string;
  schedule_count: number;
  open_count: number;
  outstanding: string | number;
  /** Outstanding share the caller is accountable for; the rest belongs to others. */
  outstanding_mine?: string | number;
  paid: string | number;
  next_due_date?: string | null;
  last_due_date?: string | null;
  can_pay: boolean;
  acknowledged_cadence?: string | null;
  status: "outstanding" | "paid" | "awaiting_acknowledgement" | string;
}
export interface ChargeAcknowledgement {
  id: string;
  charge_assignment_id: string;
  party_id: string;
  cadence: string;
  baseline_cadence: string;
  note: string | null;
  acknowledged_at: string;
}
export interface Movement {
  id: string;
  gate_name: string;
  /** Destination Place for the movement (invitation destination fallback). */
  place_name?: string | null;
  direction: string;
  outcome: string;
  reason_code: string;
  subject_type: string;
  occurred_at: string;
  /** Name of the person the event belongs to, when known. */
  person_name?: string | null;
  credential_type?: string | null;
  credential_reference?: string | null;
  /** Groups a person's events into one journey. */
  subject_key?: string | null;
  invitation_code?: string | null;
  guest_suffix?: string | null;
}
export interface MaintenanceInput {
  title: string;
  description: string;
  category: string;
  priority: "low" | "normal" | "high" | "urgent";
}
const path = (id: string) => `/workspace/places/${encodeURIComponent(id)}`;

interface ChargePage {
  items: PlaceCharge[];
  total: number;
  page: number;
  page_size: number;
}

async function fetchChargePage(
  id: string,
  page = 1,
  definitionId?: string,
  pageSize = 20,
): Promise<ChargePage> {
  return (
    await apiClient.get<ApiResponse<ChargePage>>(`${path(id)}/charges`, {
      params: {
        page,
        page_size: pageSize,
        ...(definitionId ? { definition_id: definitionId } : {}),
      },
    })
  ).data;
}

export const placeWorkspaceApi = {
  context: async (id: string) =>
    (await apiClient.get<ApiResponse<PlaceContext>>(`${path(id)}/context`))
      .data,
  announcements: async (id: string) =>
    (
      await apiClient.get<ApiResponse<Announcement[]>>(
        `${path(id)}/announcements`,
      )
    ).data,
  maintenance: async (id: string, page = 1) =>
    (
      await apiClient.get<
        ApiResponse<{
          items: PersonalMaintenance[];
          total: number;
          page: number;
          page_size: number;
        }>
      >(`${path(id)}/maintenance`, { params: { page, page_size: 20 } })
    ).data,
  requestMaintenance: async (id: string, body: MaintenanceInput) =>
    (
      await apiClient.post<ApiResponse<{ id: string }>>(
        `${path(id)}/maintenance`,
        body,
      )
    ).data,
  movements: async (id: string, page = 1, subjectKey?: string, pageSize = 20) =>
    (
      await apiClient.get<
        ApiResponse<{ items: Movement[]; has_more: boolean }>
      >(`${path(id)}/movements`, {
        params: {
          page,
          page_size: pageSize,
          ...(subjectKey ? { subject_key: subjectKey } : {}),
        },
      })
    ).data,
  charges: async (id: string, page = 1, definitionId?: string, pageSize = 20) =>
    fetchChargePage(id, page, definitionId, pageSize),
  /**
   * Every schedule for the Place (or one charge definition), used by the
   * activity chart. The workspace list stays paginated; this bounded walk keeps
   * the chart's monthly totals independent of the current table page.
   */
  chargeHistory: async (id: string, definitionId?: string) => {
    const pageSize = 100;
    const seen = new Map<string, PlaceCharge>();
    let page = 1;
    let total = 0;
    do {
      const result = await fetchChargePage(id, page, definitionId, pageSize);
      total = result.total;
      for (const item of result.items) seen.set(item.id, item);
      page += 1;
    } while (seen.size < total && page <= 10);
    return {
      items: [...seen.values()],
      total,
      truncated: seen.size < total,
    };
  },
  chargeDefinitions: async (id: string) =>
    (
      await apiClient.get<
        ApiResponse<{ items: PlaceChargeDefinition[]; total: number }>
      >(`${path(id)}/charges/definitions`)
    ).data,
  chargeInstallmentPlan: async (id: string, assignmentId: string) =>
    (
      await apiClient.get<ApiResponse<ChargeInstallmentPlan>>(
        `${path(id)}/charges/assignments/${encodeURIComponent(assignmentId)}/plan`,
      )
    ).data,
  acknowledgeCharge: async (
    id: string,
    assignmentId: string,
    body: { cadence: string; note?: string | null },
  ) =>
    (
      await apiClient.post<ApiResponse<ChargeAcknowledgement>>(
        `/charges/assignments/${encodeURIComponent(assignmentId)}/acknowledge`,
        body,
      )
    ).data,
  members: async (id: string) =>
    (
      await apiClient.get<ApiResponse<WorkspaceRelationship[]>>(
        `${path(id)}/members`,
      )
    ).data,
  leases: async (id: string) =>
    (
      await apiClient.get<
        ApiResponse<{ items: LeaseAgreement[]; total: number }>
      >(`${path(id)}/leases`)
    ).data,
  acceptLease: async (
    id: string,
    leaseId: string,
    body: { charge_lines?: LeaseCadenceChoice[] } = {},
  ) =>
    (
      await apiClient.post<ApiResponse<LeaseAgreement>>(
        `${path(id)}/leases/${encodeURIComponent(leaseId)}/accept`,
        body,
      )
    ).data,
  activateLease: async (id: string, leaseId: string) =>
    (
      await apiClient.post<ApiResponse<LeaseAgreement>>(
        `${path(id)}/leases/${encodeURIComponent(leaseId)}/activate`,
        {},
      )
    ).data,
  acknowledgeLeaseDocument: async (
    id: string,
    leaseId: string,
    documentId: string,
  ) =>
    (
      await apiClient.post<
        ApiResponse<{ document_id: string; acknowledged_at: string }>
      >(
        `${path(id)}/leases/${encodeURIComponent(leaseId)}/documents/${encodeURIComponent(documentId)}/acknowledge`,
        {},
      )
    ).data,
  addMember: async (
    id: string,
    body: { display_name: string; email: string; role: string },
  ) =>
    (
      await apiClient.post<ApiResponse<WorkspaceRelationship>>(
        `${path(id)}/members`,
        body,
      )
    ).data,
  removeMember: async (id: string, relationshipId: string) =>
    (
      await apiClient.delete<ApiResponse<unknown>>(
        `${path(id)}/members/${relationshipId}`,
      )
    ).data,
};
