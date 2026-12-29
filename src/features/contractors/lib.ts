import {
  formatCalendarDate,
  formatDateTime,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";

import type { Contractor, ContractorStatus } from "./api";

const STATUS_LABELS: Record<ContractorStatus, string> = {
  invited: "Invited",
  active: "Active",
  suspended: "Suspended",
  expired: "Window ended",
  revoked: "Revoked",
};

export function contractorStatusLabel(status: ContractorStatus) {
  return STATUS_LABELS[status] ?? status;
}

export type ContractorTone = "success" | "warning" | "danger" | "neutral";

export function contractorStatusTone(status: ContractorStatus): ContractorTone {
  switch (status) {
    case "active":
      return "success";
    case "invited":
      return "warning";
    case "expired":
      return "neutral";
    case "suspended":
      return "warning";
    case "revoked":
      return "danger";
    default:
      return "neutral";
  }
}

/** Full gate window with the Site time-zone abbreviation when available. */
export function contractorWindow(
  contractor: Contractor,
  timeZone?: string | null,
): string {
  const start = formatDateTime(contractor.access_from, timeZone);
  const end = formatDateTime(contractor.access_to, timeZone);
  return `${start} – ${end}`;
}

export function contractorDefaultAccessWindow(timeZone?: string | null) {
  if (!timeZone) return { access_from: "", access_to: "" };
  const siteNow = toZonedDateTimeInputValue(new Date(), timeZone);
  const [year, month, day] = siteNow.slice(0, 10).split("-").map(Number);
  const departureDate = new Date(Date.UTC(year, month - 1, day + 14));
  const departureDay = departureDate.toISOString().slice(0, 10);
  return {
    access_from: `${siteNow.slice(0, 10)}T08:00`,
    access_to: `${departureDay}T18:00`,
  };
}

export function contractorExtendedAccessEnd(
  currentEnd: string,
  days: number,
  timeZone?: string | null,
) {
  const baseDate =
    currentEnd.slice(0, 10) ||
    (timeZone
      ? toZonedDateTimeInputValue(new Date(), timeZone).slice(0, 10)
      : "");
  if (!baseDate) return "";
  const [year, month, day] = baseDate.split("-").map(Number);
  const departureDate = new Date(Date.UTC(year, month - 1, day + days));
  return `${departureDate.toISOString().slice(0, 10)}T18:00`;
}

export type PermitState = "not_required" | "missing" | "expired" | "valid";

export function contractorPermitState(contractor: Contractor): PermitState {
  if (!contractor.requires_permit) return "not_required";
  if (!contractor.permit_reference || !contractor.permit_expires_at) {
    return "missing";
  }
  return new Date(contractor.permit_expires_at).getTime() < Date.now()
    ? "expired"
    : "valid";
}

export function contractorPermitSummary(contractor: Contractor): string {
  switch (contractorPermitState(contractor)) {
    case "not_required":
      return "No permit required";
    case "missing":
      return "Permit details missing";
    case "expired":
      return `Permit expired ${formatCalendarDate(
        contractor.permit_expires_at?.slice(0, 10),
      )}`;
    case "valid":
      return `${contractor.permit_reference} · to ${formatCalendarDate(
        contractor.permit_expires_at?.slice(0, 10),
      )}`;
  }
}

/** Contractors whose window ends inside a week, or whose permit is expiring. */
export function contractorNeedsAttention(contractor: Contractor): boolean {
  const state = contractorPermitState(contractor);
  if (state === "missing" || state === "expired") return true;
  const end = new Date(contractor.access_to).getTime();
  return contractor.status !== "revoked" && end - Date.now() < 7 * 86_400_000;
}

export function contractorMeta(contractor: Contractor): string {
  return [contractor.company_name, contractor.purpose]
    .filter(Boolean)
    .join(" · ");
}
