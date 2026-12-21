import { Badge } from "@/components/ui/Badge";

import type { SiteEmployeeStatus } from "../api";
import { EMPLOYEE_STATUS_LABELS, employeeStatusTone } from "../lib";

export function EmployeeStatusBadge({
  status,
}: {
  status: SiteEmployeeStatus;
}) {
  return (
    <Badge variant={employeeStatusTone(status)}>
      {EMPLOYEE_STATUS_LABELS[status]}
    </Badge>
  );
}
