"use client";

import { FormEvent, useMemo, useState } from "react";
import { BriefcaseBusiness, Plus, Upload } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { getFullName } from "@/lib/utils";
import { useAppStore } from "@/store/app-store";

import type { SiteEmployee, SiteEmployeeStatus } from "./api";
import { EmployeeBadgeDialog } from "./EmployeeBadgeDialog";
import { EmployeeImportDrawer } from "./EmployeeImportDrawer";
import {
  useAddSiteEmployee,
  useEmployeeRoles,
  useReplaceSiteEmployeeRoles,
  useSiteEmployees,
  useUpdateSiteEmployee,
} from "./queries";

const STATUS_LABELS: Record<SiteEmployeeStatus, string> = {
  active: "Active",
  suspended: "Suspended",
  ended: "Ended",
};

type AddDraft = {
  display_name: string;
  email: string;
  phone: string;
  employee_number: string;
  role_ids: string[];
};

const EMPTY_ADD: AddDraft = {
  display_name: "",
  email: "",
  phone: "",
  employee_number: "",
  role_ids: [],
};

export function EmployeesWorkspace() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const siteId = selectedSite?.id;
  const canList = access.isAdministrator && access.allowed("employees.list");
  const canCreate = access.isAdministrator && access.allowed("employees.create");
  const canUpdate = access.isAdministrator && access.allowed("employees.update");
  const canListRoles = access.isAdministrator && access.allowed("roles.list");
  const canAssignRoles = canListRoles && access.allowed("roles.update");
  const canListBadges =
    access.isAdministrator && access.allowed("employees.show");

  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addDraft, setAddDraft] = useState<AddDraft>(EMPTY_ADD);
  const [editing, setEditing] = useState<SiteEmployee | null>(null);
  const [editStatus, setEditStatus] = useState<SiteEmployeeStatus>("active");
  const [editNumber, setEditNumber] = useState("");
  const [rolesFor, setRolesFor] = useState<SiteEmployee | null>(null);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const [badgesFor, setBadgesFor] = useState<SiteEmployee | null>(null);

  const employees = useSiteEmployees(siteId, canList);
  const roles = useEmployeeRoles(siteId, canListRoles);
  const addEmployee = useAddSiteEmployee(siteId);
  const updateEmployee = useUpdateSiteEmployee(siteId);
  const replaceRoles = useReplaceSiteEmployeeRoles(siteId);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (employees.data?.employees ?? []).filter((employee) =>
      [
        getFullName(
          employee.user.first_name,
          employee.user.last_name,
          employee.user.name || "",
        ),
        employee.user.email,
        employee.employee_number || "",
        employee.roles.map((role) => role.name).join(" "),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [employees.data?.employees, search]);

  function openAdd() {
    addEmployee.reset();
    setAddDraft(EMPTY_ADD);
    setAddOpen(true);
  }

  function submitAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = addDraft.email.trim();
    if (!email) return;
    addEmployee.mutate(
      {
        display_name: addDraft.display_name.trim() || undefined,
        email,
        phone: addDraft.phone.trim() || undefined,
        employee_number: addDraft.employee_number.trim() || undefined,
        role_ids: addDraft.role_ids.length ? addDraft.role_ids : undefined,
      },
      {
        onSuccess: () => {
          setAddOpen(false);
          setAddDraft(EMPTY_ADD);
        },
      },
    );
  }

  function openEdit(employee: SiteEmployee) {
    updateEmployee.reset();
    setEditing(employee);
    setEditStatus(employee.status);
    setEditNumber(employee.employee_number || "");
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    updateEmployee.mutate(
      {
        employeeId: editing.id,
        body: {
          status: editStatus,
          employee_number: editNumber.trim() || null,
        },
      },
      { onSuccess: () => setEditing(null) },
    );
  }

  function openRoles(employee: SiteEmployee) {
    replaceRoles.reset();
    setRolesFor(employee);
    setRoleIds(employee.roles.map((role) => role.id));
  }

  function submitRoles(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!rolesFor) return;
    replaceRoles.mutate(
      { employeeId: rolesFor.id, roleIds },
      { onSuccess: () => setRolesFor(null) },
    );
  }

  function toggleAddRole(roleId: string, checked: boolean) {
    setAddDraft((current) => ({
      ...current,
      role_ids: checked
        ? [...new Set([...current.role_ids, roleId])]
        : current.role_ids.filter((id) => id !== roleId),
    }));
  }

  function toggleRole(roleId: string, checked: boolean) {
    setRoleIds((current) =>
      checked
        ? [...new Set([...current, roleId])]
        : current.filter((id) => id !== roleId),
    );
  }

  const columns: Column<SiteEmployee>[] = [
    {
      key: "employee",
      header: "Employee",
      minWidth: 240,
      accessor: (employee) => (
        <span>
          <strong className="block">
            {getFullName(
              employee.user.first_name,
              employee.user.last_name,
              employee.user.name || employee.user.email,
            )}
          </strong>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {employee.user.email}
            {employee.employee_number
              ? ` · ${employee.employee_number}`
              : ""}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      minWidth: 120,
      accessor: (employee) => (
        <Badge
          variant={
            employee.status === "active"
              ? "success"
              : employee.status === "suspended"
                ? "warning"
                : "neutral"
          }
        >
          {STATUS_LABELS[employee.status]}
        </Badge>
      ),
    },
    {
      key: "roles",
      header: "Employee roles",
      minWidth: 220,
      accessor: (employee) =>
        employee.roles.length ? (
          <span className="flex flex-wrap gap-1">
            {employee.roles.map((role) => (
              <Badge key={role.id} variant="neutral">
                {role.name}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-xs text-[var(--vms-ink-muted)]">
            No roles assigned
          </span>
        ),
    },
    {
      key: "categories",
      header: "Work categories",
      minWidth: 180,
      accessor: (employee) => (
        <span className="text-xs text-[var(--vms-ink-muted)]">
          {employee.maintenance_categories.length
            ? employee.maintenance_categories.join(", ")
            : "—"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      minWidth: 240,
      mobileHide: true,
      accessor: (employee) => (
        <span className="flex flex-wrap gap-2">
          {canUpdate ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openEdit(employee)}
            >
              Edit
            </Button>
          ) : null}
          {canListBadges ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setBadgesFor(employee)}
            >
              Badges
            </Button>
          ) : null}
          {canAssignRoles ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => openRoles(employee)}
            >
              Roles
            </Button>
          ) : null}
        </span>
      ),
    },
  ];

  if (!siteId) {
    return (
      <main className="space-y-5 pb-10">
        <EmptyState
          title="Select a Site"
          description="Choose the Site whose employees you want to manage."
        />
      </main>
    );
  }

  const addError = addEmployee.isError ? parseApiError(addEmployee.error) : null;
  const editError = updateEmployee.isError
    ? parseApiError(updateEmployee.error)
    : null;
  const roleError = replaceRoles.isError
    ? parseApiError(replaceRoles.error)
    : null;

  return (
    <main className="space-y-5 pb-10">
      <PageHeader
        title="Site employees"
        description="Keep the Site workforce register: security, cleaning, maintenance and other staff, with explicit employee roles that decide what they can work on."
        secondaryActions={
          canCreate ? (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Import employees
            </Button>
          ) : undefined
        }
        primaryAction={
          canCreate ? (
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add employee
            </Button>
          ) : undefined
        }
      />

      {!canList ? (
        <InlineAlert tone="info">
          Listing employees requires the employees.list Site permission.
        </InlineAlert>
      ) : (
        <DataTable
          data={filtered}
          columns={columns}
          tableLabel="Site employees"
          searchPlaceholder="Search employees, numbers or roles"
          initialSearch={search}
          onSearchChange={setSearch}
          isLoading={employees.isPending}
          isFetching={employees.isFetching}
          errorMessage={
            employees.isError && !employees.data
              ? parseApiError(employees.error).message
              : undefined
          }
          isStale={employees.isError && !!employees.data}
          onRetry={() => void employees.refetch()}
          emptyMessage={
            search
              ? "No employees match this search"
              : "No Site employees have been registered yet. Add the first staff member to start the register."
          }
          getRowId={(employee) => employee.id}
          mobileSummary={(employee) => (
            <div className="space-y-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {getFullName(
                    employee.user.first_name,
                    employee.user.last_name,
                    employee.user.name || employee.user.email,
                  )}
                </p>
                <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                  {employee.user.email}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    employee.status === "active"
                      ? "success"
                      : employee.status === "suspended"
                        ? "warning"
                        : "neutral"
                  }
                >
                  {STATUS_LABELS[employee.status]}
                </Badge>
                {employee.roles.map((role) => (
                  <Badge key={role.id} variant="neutral">
                    {role.name}
                  </Badge>
                ))}
              </div>
              {canUpdate || canAssignRoles || canListBadges ? (
                <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                  {canUpdate ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => openEdit(employee)}
                    >
                      Edit
                    </Button>
                  ) : null}
                  {canListBadges ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => setBadgesFor(employee)}
                    >
                      Badges
                    </Button>
                  ) : null}
                  {canAssignRoles ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => openRoles(employee)}
                    >
                      Roles
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        />
      )}

      <FormDrawer
        isOpen={addOpen}
        onClose={() => (addEmployee.isPending ? undefined : setAddOpen(false))}
        title="Add Site employee"
        description="Create the employee, add them to the register and optionally assign employee roles."
        onSubmit={submitAdd}
        submitLabel="Add employee"
        isSubmitting={addEmployee.isPending}
        error={addError?.message ?? null}
      >
        <FormErrorSummary errors={addError?.fieldErrors ?? {}} />
        <FormSection title="Person">
          <Field id="employee-display-name" label="Full name">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.display_name}
                onChange={(event) =>
                  setAddDraft({ ...addDraft, display_name: event.target.value })
                }
                autoComplete="name"
              />
            )}
          </Field>
          <Field id="employee-email" label="Email" required>
            {(control) => (
              <input
                {...control}
                type="email"
                required
                className={fieldControlClassName}
                value={addDraft.email}
                onChange={(event) =>
                  setAddDraft({ ...addDraft, email: event.target.value })
                }
                autoComplete="email"
              />
            )}
          </Field>
          <Field id="employee-phone" label="Phone">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.phone}
                onChange={(event) =>
                  setAddDraft({ ...addDraft, phone: event.target.value })
                }
                autoComplete="tel"
              />
            )}
          </Field>
          <Field id="employee-number" label="Employee number">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.employee_number}
                onChange={(event) =>
                  setAddDraft({
                    ...addDraft,
                    employee_number: event.target.value,
                  })
                }
              />
            )}
          </Field>
        </FormSection>

        <FormSection
          title="Employee roles"
          description="Employee roles are separate from Site administrator roles. Only explicit employee permissions are granted."
        >
          {canListRoles ? (
            roles.data?.length ? (
              <div className="space-y-2">
                {roles.data.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2"
                  >
                    <Checkbox
                      checked={addDraft.role_ids.includes(role.id)}
                      onChange={(event) =>
                        toggleAddRole(role.id, event.target.checked)
                      }
                      aria-label={role.name}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {role.name}
                      </span>
                      <span className="block text-xs text-[var(--vms-ink-muted)]">
                        {role.description ||
                          `${role.permissions_parsed.length} explicit permissions`}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--vms-ink-muted)]">
                No employee roles are available yet.
              </p>
            )
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              Role assignment requires roles.list and roles.update.
            </p>
          )}
        </FormSection>
      </FormDrawer>

      <FormDrawer
        isOpen={Boolean(editing)}
        onClose={() => (updateEmployee.isPending ? undefined : setEditing(null))}
        title="Edit Site employee"
        description="Update the employee record without changing their sign-in identity."
        onSubmit={submitEdit}
        submitLabel="Save changes"
        isSubmitting={updateEmployee.isPending}
        error={editError?.message ?? null}
      >
        <FormErrorSummary errors={editError?.fieldErrors ?? {}} />
        <FormSection title="Employment">
          <Field id="edit-employee-number" label="Employee number">
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={editNumber}
                onChange={(event) => setEditNumber(event.target.value)}
              />
            )}
          </Field>
          <Field id="edit-employee-status" label="Status">
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={editStatus}
                onChange={(event) =>
                  setEditStatus(event.target.value as SiteEmployeeStatus)
                }
              >
                {Object.entries(STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </FormSection>
      </FormDrawer>

      <FormDrawer
        isOpen={Boolean(rolesFor)}
        onClose={() => (replaceRoles.isPending ? undefined : setRolesFor(null))}
        title="Assign employee roles"
        description={
          rolesFor
            ? `Choose what ${getFullName(
                rolesFor.user.first_name,
                rolesFor.user.last_name,
                rolesFor.user.name || rolesFor.user.email,
              )} can work on.`
            : ""
        }
        onSubmit={submitRoles}
        submitLabel="Save roles"
        isSubmitting={replaceRoles.isPending}
        error={roleError?.message ?? null}
      >
        <FormErrorSummary errors={roleError?.fieldErrors ?? {}} />
        {roles.data?.length ? (
          <div className="space-y-2">
            {roles.data.map((role) => (
              <label
                key={role.id}
                className="flex items-start gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 py-2"
              >
                <Checkbox
                  checked={roleIds.includes(role.id)}
                  onChange={(event) =>
                    toggleRole(role.id, event.target.checked)
                  }
                  aria-label={role.name}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-medium">{role.name}</span>
                  <span className="block text-xs text-[var(--vms-ink-muted)]">
                    {role.description ||
                      `${role.permissions_parsed.length} explicit permissions`}
                  </span>
                  {role.maintenance_categories?.length ? (
                    <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
                      Work: {role.maintenance_categories.join(", ")}
                    </span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--vms-ink-muted)]">
            No employee roles are available. Create employee roles in Site
            configuration first.
          </p>
        )}
      </FormDrawer>

      <EmployeeImportDrawer
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        siteId={siteId}
      />

      <EmployeeBadgeDialog
        siteId={siteId}
        employee={badgesFor}
        canManage={canUpdate}
        onClose={() => setBadgesFor(null)}
      />
    </main>
  );
}
