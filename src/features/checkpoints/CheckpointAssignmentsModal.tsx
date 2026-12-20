"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Modal } from "@/components/ui/Modal";
import { useSiteEmployees } from "@/features/employees/queries";
import { parseApiError } from "@/lib/error-utils";
import { checkpointsApi } from "./api";
import PageLoader from "@/components/ui/PageLoader";

export function CheckpointAssignmentsModal({
  gate,
  siteId,
  onClose,
}: {
  gate: { id: string; name: string };
  siteId: string;
  onClose: () => void;
}) {
  const client = useQueryClient();
  const [selected, setSelected] = useState<string[] | null>(null);
  const employees = useSiteEmployees(siteId);
  const assignments = useQuery({
    queryKey: ["checkpoint-operators", siteId],
    queryFn: () => checkpointsApi.operators(siteId),
    retry: false,
  });
  const active = (employees.data?.employees ?? []).filter(
    (item) =>
      item.status === "active" &&
      item.user.is_active &&
      item.effective_permissions.includes("checkpoint_events.record"),
  );
  useEffect(() => {
    if (selected === null && assignments.data && employees.data) {
      const eligible = new Set(active.map((item) => item.id));
      setSelected(
        assignments.data.assignments
          .filter(
            (item) =>
              item.gate_id === gate.id && eligible.has(item.site_employee.id),
          )
          .map((item) => item.site_employee.id),
      );
    }
  }, [selected, assignments.data, employees.data, gate.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: () => checkpointsApi.setOperators(gate.id, selected ?? []),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["checkpoint-operators", siteId],
        }),
        client.invalidateQueries({ queryKey: ["checkpoint-console"] }),
        client.invalidateQueries({ queryKey: ["checkpoint-my-assignments"] }),
      ]);
      onClose();
    },
  });
  const failed = employees.isError || assignments.isError;
  const loading = employees.isPending || assignments.isPending;
  return (
    <Modal
      isOpen
      onClose={save.isPending ? () => {} : onClose}
      title={`Assign checkpoint employees — ${gate.name}`}
      description="Choose the active Site employee who can operate this checkpoint, including security staff. The employee needs an employee role with the checkpoint recording permission."
    >
      <form
        className="space-y-4 p-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!loading && !failed) save.mutate();
        }}
      >
        {loading && <main className="mx-auto w-full max-w-[1440px] pb-10 pt-3 text-[var(--vms-ink)]">
          <PageLoader message="Loading Site employees…" />
        </main>
        }
        {failed && (
          <div role="alert">
            <p>{parseApiError(employees.error || assignments.error).message}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void employees.refetch();
                void assignments.refetch();
              }}
            >
              Retry
            </Button>
          </div>
        )}
        {!loading && !failed && (
          <fieldset disabled={save.isPending} className="space-y-2">
            <legend className="mb-2 text-sm font-semibold">
              Site employees (required)
            </legend>
            {!active.length && (
              <p>
                No active employee has a role with checkpoint recording
                permission for this Site.
              </p>
            )}
            {active.map((employee) => {
              const name =
                employee.user.name ||
                [employee.user.first_name, employee.user.last_name]
                  .filter(Boolean)
                  .join(" ") ||
                employee.user.email;
              const roleNames = employee.roles
                .map((role) => role.name)
                .filter(Boolean)
                .join(" · ");
              return (
                <div
                  key={employee.id}
                  className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3"
                >
                  <Checkbox
                    id={`checkpoint-employee-${gate.id}-${employee.id}`}
                    label={name}
                    description={
                      [employee.user.email, roleNames]
                        .filter(Boolean)
                        .join(" · ") || "Site employee"
                    }
                    checked={selected?.includes(employee.id) ?? false}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...(current ?? []), employee.id]
                          : (current ?? []).filter((id) => id !== employee.id),
                      )
                    }
                    className="mt-0.5"
                  />
                </div>
              );
            })}
            {selected?.length === 0 && (
              <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
                No employee selected. Saving leaves this checkpoint unassigned;
                passages cannot be recorded until an employee is assigned.
              </p>
            )}
          </fieldset>
        )}
        {save.isError && (
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {parseApiError(save.error).message}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={loading || failed}
            isLoading={save.isPending}
          >
            Save assignments
          </Button>
        </div>
      </form>
    </Modal>
  );
}
