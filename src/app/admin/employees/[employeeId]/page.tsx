"use client";

import { useParams } from "next/navigation";

import { EmployeeDetailScreen } from "@/features/employees/components/EmployeeDetailScreen";

export default function AdminEmployeeDetailPage() {
  const params = useParams<{ employeeId: string }>();
  const employeeId =
    typeof params.employeeId === "string" ? params.employeeId : "";

  if (!employeeId) {
    return null;
  }

  return <EmployeeDetailScreen employeeId={employeeId} />;
}
