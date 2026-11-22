import type { FilterDefinition } from "@/components/ui/DataTable";
import type { VisitorRegisterItem } from "./api";

/** One row per visitor, not per invitation. */
export interface VisitorRow {
  key: string;
  guestName: string;
  visitorId: string;
  guestId: string;
  invitationId: string;
  host: string;
  destination: string;
  validTo: string;
  guestState: string;
  status: string;
}

export function toVisitorRow(item: VisitorRegisterItem): VisitorRow {
  const visitorId = `${item.code}-${item.suffix}`;
  return {
    key: `${item.invitation_id}:${item.guest_id}`,
    guestName: item.guest_name,
    visitorId,
    guestId: item.guest_id,
    invitationId: item.invitation_id,
    host: item.host_name,
    destination: item.destination_name ?? "—",
    validTo: item.valid_to,
    guestState: item.guest_state,
    status: item.status,
  };
}

export function visitorStatusLabel(row: Pick<VisitorRow, "status">): string {
  if (row.status === "checked_in") return "Checked in";
  if (row.status === "requested") return "Awaiting approval";
  if (row.status === "approved") return "Expected";
  return row.status.replaceAll("_", " ");
}

export function visitorStatusVariant(
  status: string,
): "info" | "success" | "warning" | "danger" | "neutral" {
  if (status === "checked_in") return "info";
  if (status === "approved") return "success";
  if (status === "requested") return "warning";
  if (status === "declined" || status === "revoked" || status === "expired") {
    return "danger";
  }
  return "neutral";
}

export const visitorFilters: FilterDefinition[] = [
  {
    field: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "checked_in", label: "Checked in" },
      { value: "requested", label: "Awaiting approval" },
      { value: "approved", label: "Expected" },
      { value: "declined", label: "Declined" },
      { value: "expired", label: "Expired" },
      { value: "cancelled", label: "Cancelled" },
      { value: "revoked", label: "Revoked" },
    ],
    operator: "eq",
  },
];
