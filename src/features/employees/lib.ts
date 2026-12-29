import { humanize } from "@/lib/strings";
import { getFullName } from "@/lib/utils";

import type { SiteEmployeeStatus } from "./api";

export const EMPLOYEE_STATUS_LABELS: Record<SiteEmployeeStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  ended: "Ended",
};

export const EMPLOYEE_STATUS_OPTIONS = (
  Object.entries(EMPLOYEE_STATUS_LABELS) as Array<[SiteEmployeeStatus, string]>
).map(([value, label]) => ({ value, label }));

export function employeeStatusTone(
  status: SiteEmployeeStatus,
): "success" | "warning" | "neutral" {
  if (status === "active") return "success";
  if (status === "suspended") return "warning";
  return "neutral";
}

const STATUS_TRANSITIONS: Record<SiteEmployeeStatus, SiteEmployeeStatus[]> = {
  active: ["active", "suspended", "ended"],
  suspended: ["suspended", "active", "ended"],
  ended: ["ended"],
};

/** Employee status changes follow the server lifecycle state machine. */
export function allowedEmployeeStatuses(
  current: SiteEmployeeStatus,
): SiteEmployeeStatus[] {
  return STATUS_TRANSITIONS[current];
}

export function reasonRequiredForStatusChange(
  current: SiteEmployeeStatus,
  next: SiteEmployeeStatus,
): boolean {
  return next !== current && (next === "suspended" || next === "ended");
}

export function employeeDisplayName(employee: {
  user: {
    first_name?: string | null;
    last_name?: string | null;
    name?: string | null;
    email: string;
  };
}): string {
  return getFullName(
    employee.user.first_name,
    employee.user.last_name,
    employee.user.name || employee.user.email,
  );
}

export function employeeBadgeTypeLabel(type: string): string {
  if (type === "badge_qr") return "Badge QR";
  if (type === "permanent_code") return "Permanent code";
  return humanize(type);
}

export function permissionCountLabel(count: number): string {
  return `${count} permission${count === 1 ? "" : "s"}`;
}

export function workforceAlertTone(
  severity: string,
): "info" | "warning" | "danger" {
  const tone = severity.toLowerCase();
  if (
    tone === "critical" ||
    tone === "danger" ||
    tone === "high" ||
    tone === "error"
  ) {
    return "danger";
  }
  if (tone === "warning" || tone === "medium" || tone === "warn") {
    return "warning";
  }
  return "info";
}

export function workforceAlertHref(kind: string, siteId: string): string {
  const query = `site_id=${encodeURIComponent(siteId)}`;
  if (kind === "employees_without_roles") {
    return `/admin/site/configuration?tab=roles&${query}`;
  }
  if (kind === "expired_badges" || kind === "expiring_badges") {
    return `/admin/employees?${query}`;
  }
  return `/admin/employees?${query}`;
}

function withSiteIdSearch(
  searchParamsString: string,
  siteId: string | undefined,
): string {
  const params = new URLSearchParams(searchParamsString);
  if (siteId && !params.get("site_id") && !params.get("site")) {
    params.set("site_id", siteId);
  }
  return params.toString();
}

export function employeeRegisterHref(
  searchParamsString: string,
  siteId: string | undefined,
): string {
  const query = withSiteIdSearch(searchParamsString, siteId);
  return `/admin/employees${query ? `?${query}` : ""}`;
}

export function employeeDetailHref(
  employeeId: string,
  searchParamsString: string,
  siteId: string | undefined,
): string {
  const query = withSiteIdSearch(searchParamsString, siteId);
  return `/admin/employees/${employeeId}${query ? `?${query}` : ""}`;
}

/** Namespace used by the register DataTable for URL-backed list state. */
export const EMPLOYEE_REGISTER_URL_PREFIX = "list.site-employees.";
export const EMPLOYEE_REGISTER_URL_KEY = "site-employees";

export interface EmployeeRegisterUrlState {
  search: string;
  status: SiteEmployeeStatus | "";
  roleId: string;
  page: number;
}

const EMPLOYEE_STATUS_VALUES: SiteEmployeeStatus[] = [
  "active",
  "suspended",
  "ended",
];

/** Read the register's URL state once so hydrated controls do not reset it. */
export function readEmployeeRegisterUrlState(
  search: string,
): EmployeeRegisterUrlState {
  const params = new URLSearchParams(search);
  if (params.get(`${EMPLOYEE_REGISTER_URL_PREFIX}v`) !== "1") {
    return { search: "", status: "", roleId: "", page: 1 };
  }
  const requestedPage = Number(
    params.get(`${EMPLOYEE_REGISTER_URL_PREFIX}page`) || 1,
  );
  const requestedStatus = params.get(
    `${EMPLOYEE_REGISTER_URL_PREFIX}filter.status`,
  );
  return {
    search: params.get(`${EMPLOYEE_REGISTER_URL_PREFIX}q`) || "",
    status: EMPLOYEE_STATUS_VALUES.includes(
      requestedStatus as SiteEmployeeStatus,
    )
      ? (requestedStatus as SiteEmployeeStatus)
      : "",
    roleId: params.get(`${EMPLOYEE_REGISTER_URL_PREFIX}filter.role_id`) || "",
    page:
      Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  };
}
