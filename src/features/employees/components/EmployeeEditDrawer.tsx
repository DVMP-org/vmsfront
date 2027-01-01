"use client";

import { FormEvent, useState } from "react";

import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";

import type {
  SiteEmployee,
  SiteEmployeeStatus,
  SiteEmployeeUpdateInput,
} from "../api";
import {
  EMPLOYEE_STATUS_LABELS,
  allowedEmployeeStatuses,
  reasonRequiredForStatusChange,
} from "../lib";
import { useUpdateSiteEmployee } from "../queries";

/**
 * Edit the employment record. Shared by the register and the detail hub so
 * status transitions and their audit reason use one implementation.
 */
export function EmployeeEditDrawer({
  siteId,
  employee,
  onClose,
}: {
  siteId: string | undefined;
  employee: SiteEmployee | null;
  onClose: () => void;
}) {
  if (!employee) return null;
  return (
    <EmployeeEditDrawerContent
      key={employee.id}
      siteId={siteId}
      employee={employee}
      onClose={onClose}
    />
  );
}

function EmployeeEditDrawerContent({
  siteId,
  employee,
  onClose,
}: {
  siteId: string | undefined;
  employee: SiteEmployee;
  onClose: () => void;
}) {
  const updateEmployee = useUpdateSiteEmployee(siteId);
  const [employeeNumber, setEmployeeNumber] = useState(
    employee.employee_number || "",
  );
  const [status, setStatus] = useState<SiteEmployeeStatus>(employee.status);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string | undefined>();
  const statusOptions = allowedEmployeeStatuses(employee.status);
  const requiresReason = reasonRequiredForStatusChange(employee.status, status);
  const requestError = updateEmployee.isError
    ? parseApiError(updateEmployee.error)
    : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        employee_number: "edit-employee-number",
        status: "edit-employee-status",
        reason: "edit-employee-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;
  const dirty =
    employeeNumber.trim() !== (employee.employee_number || "") ||
    status !== employee.status;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requiresReason && !reason.trim()) {
      setReasonError(
        status === "ended"
          ? "Add a reason for ending this employment."
          : "Add a reason for suspending this employee.",
      );
      return;
    }
    const body: SiteEmployeeUpdateInput = {
      employee_number: employeeNumber.trim() || null,
      status,
    };
    if (status !== employee.status && reason.trim()) {
      body.reason = reason.trim();
    }
    updateEmployee.mutate(
      { employeeId: employee.id, body },
      { onSuccess: onClose },
    );
  }

  return (
    <FormDrawer
      isOpen
      onClose={onClose}
      title="Edit employee"
      description="Update employment details and status. This does not change the employee's sign-in identity."
      onSubmit={submit}
      submitLabel="Save changes"
      isSubmitting={updateEmployee.isPending}
      canSubmit={dirty && !updateEmployee.isPending}
      error={requestErrorAlert}
      footerNote="Status changes appear on the activity timeline."
    >
      <FormErrorSummary errors={mappedRequestErrors.errors} />
      <FormSection title="Employment">
        <Field
          id="edit-employee-number"
          label="Employee number"
          error={mappedRequestErrors.errors["edit-employee-number"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={employeeNumber}
              onChange={(event) => {
                setEmployeeNumber(event.target.value);
                if (updateEmployee.isError) updateEmployee.reset();
              }}
            />
          )}
        </Field>
        <Field
          id="edit-employee-status"
          label="Status"
          error={mappedRequestErrors.errors["edit-employee-status"]}
          description={
            employee.status === "ended"
              ? "Ended is final. Rehiring requires a new employee record."
              : "Suspending or ending removes checkpoint operator assignments."
          }
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as SiteEmployeeStatus);
                setReasonError(undefined);
                if (updateEmployee.isError) updateEmployee.reset();
              }}
            >
              {statusOptions.map((value) => (
                <option key={value} value={value}>
                  {EMPLOYEE_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          )}
        </Field>
        {requiresReason ? (
          <Field
            id="edit-employee-reason"
            label="Reason"
            required
            error={
              reasonError ?? mappedRequestErrors.errors["edit-employee-reason"]
            }
            description="Shown on the activity timeline."
          >
            {(control) => (
              <textarea
                {...control}
                className={`${fieldControlClassName} min-h-20`}
                maxLength={255}
                value={reason}
                placeholder={
                  status === "ended"
                    ? "Reason for ending employment"
                    : "Reason for suspension"
                }
                onChange={(event) => {
                  setReason(event.target.value);
                  if (reasonError) setReasonError(undefined);
                  if (updateEmployee.isError) updateEmployee.reset();
                }}
              />
            )}
          </Field>
        ) : null}
      </FormSection>
    </FormDrawer>
  );
}
