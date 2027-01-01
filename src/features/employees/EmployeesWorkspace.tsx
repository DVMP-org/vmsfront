"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useMemo, useState } from "react";
import { Plus, Upload } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import {
  DataTable,
  type Column,
  type FilterConfig,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";

import type { SiteEmployee, SiteEmployeeStatus } from "./api";
import { EmployeeBadgeDialog } from "./EmployeeBadgeDialog";
import { EmployeeImportDrawer } from "./EmployeeImportDrawer";
import { EmployeeEditDrawer } from "./components/EmployeeEditDrawer";
import { EmployeeRolesDrawer } from "./components/EmployeeRolesDrawer";
import { EmployeeStatusBadge } from "./components/EmployeeStatusBadge";
import { WorkforceOverviewPanel } from "./components/WorkforceOverviewPanel";
import {
  EMPLOYEE_REGISTER_URL_KEY,
  EMPLOYEE_STATUS_OPTIONS,
  employeeDetailHref,
  employeeDisplayName,
  permissionCountLabel,
  readEmployeeRegisterUrlState,
} from "./lib";
import {
  useAddSiteEmployee,
  useEmployeeRoles,
  useSiteEmployees,
  useWorkforceOverview,
} from "./queries";

const PAGE_SIZE = 10;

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

function filterValue(filters: FilterConfig[], field: string): string {
  const match = filters.find((filter) => filter.field === field);
  return match ? String(match.value ?? "") : "";
}

function initialRegisterState() {
  if (typeof window === "undefined") {
    return {
      search: "",
      status: "" as SiteEmployeeStatus | "",
      roleId: "",
      page: 1,
    };
  }
  return readEmployeeRegisterUrlState(window.location.search);
}

export function EmployeesWorkspace() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const searchParams = useSearchParams();
  const siteId = selectedSite?.id;
  const canList = access.isAdministrator && access.allowed("employees.list");
  const canCreate =
    access.isAdministrator && access.allowed("employees.create");
  const canUpdate =
    access.isAdministrator && access.allowed("employees.update");
  const canListRoles = access.isAdministrator && access.allowed("roles.list");
  const canAssignRoles = canListRoles && access.allowed("roles.update");
  const canListBadges =
    access.isAdministrator && access.allowed("employees.show");

  const [initialState] = useState(initialRegisterState);
  const [search, setSearch] = useState(initialState.search);
  const [page, setPage] = useState(initialState.page);
  const [statusFilter, setStatusFilter] = useState<SiteEmployeeStatus | "">(
    initialState.status,
  );
  const [roleFilter, setRoleFilter] = useState(initialState.roleId);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [addDraft, setAddDraft] = useState<AddDraft>(EMPTY_ADD);
  const [editing, setEditing] = useState<SiteEmployee | null>(null);
  const [rolesFor, setRolesFor] = useState<SiteEmployee | null>(null);
  const [badgesFor, setBadgesFor] = useState<SiteEmployee | null>(null);

  const employees = useSiteEmployees(
    siteId,
    {
      page,
      page_size: PAGE_SIZE,
      search: search.trim() || undefined,
      status: statusFilter || undefined,
      role_id: roleFilter || undefined,
    },
    canList,
  );
  const workforce = useWorkforceOverview(siteId, canList);
  const roles = useEmployeeRoles(siteId, canListRoles);
  const addEmployee = useAddSiteEmployee(siteId);
  const addDirty = Boolean(
    addDraft.display_name.trim() ||
    addDraft.email.trim() ||
    addDraft.phone.trim() ||
    addDraft.employee_number.trim() ||
    addDraft.role_ids.length,
  );

  const activeFilters = useMemo<FilterConfig[]>(
    () => [
      ...(statusFilter
        ? [{ field: "status", operator: "eq" as const, value: statusFilter }]
        : []),
      ...(roleFilter
        ? [{ field: "role_id", operator: "eq" as const, value: roleFilter }]
        : []),
    ],
    [statusFilter, roleFilter],
  );

  const availableFilters = useMemo<FilterDefinition[]>(
    () => [
      {
        field: "status",
        label: "Status",
        type: "select",
        options: EMPLOYEE_STATUS_OPTIONS,
      },
      ...(canListRoles
        ? [
            {
              field: "role_id",
              label: "Employee role",
              type: "select" as const,
              isSearchable: true,
              options: roles.data?.map((role) => ({
                value: role.id,
                label: role.name,
              })),
            },
          ]
        : []),
    ],
    [canListRoles, roles.data],
  );

  const registerSearch = searchParams.toString();
  const employeeHref = (employeeId: string) =>
    employeeDetailHref(employeeId, registerSearch, siteId);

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

  function toggleAddRole(roleId: string, checked: boolean) {
    if (addEmployee.isError) addEmployee.reset();
    setAddDraft((current) => ({
      ...current,
      role_ids: checked
        ? [...new Set([...current.role_ids, roleId])]
        : current.role_ids.filter((id) => id !== roleId),
    }));
  }

  function applyStatusFilter(status: SiteEmployeeStatus) {
    setStatusFilter((current) => (current === status ? "" : status));
    setPage(1);
  }

  function handleSearchChange(value: string) {
    if (value === search) return;
    setSearch(value);
    setPage(1);
  }

  function handleFiltersChange(next: FilterConfig[]) {
    const nextStatus = filterValue(next, "status") as SiteEmployeeStatus | "";
    const nextRole = filterValue(next, "role_id");
    if (nextStatus === statusFilter && nextRole === roleFilter) return;
    setStatusFilter(nextStatus);
    setRoleFilter(nextRole);
    setPage(1);
  }

  const columns: Column<SiteEmployee>[] = [
    {
      key: "employee",
      header: "Employee",
      minWidth: 240,
      accessor: (employee) => (
        <span>
          <Link
            href={employeeHref(employee.id)}
            className="block font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            {employeeDisplayName(employee)}
          </Link>
          <span className="block text-xs text-[var(--vms-ink-muted)]">
            {employee.user.email}
            {employee.employee_number ? ` · ${employee.employee_number}` : ""}
          </span>
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      minWidth: 120,
      accessor: (employee) => <EmployeeStatusBadge status={employee.status} />,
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
            No employee roles
          </span>
        ),
    },
    {
      key: "categories",
      header: "Work categories",
      minWidth: 180,
      accessor: (employee) =>
        employee.maintenance_categories.length ? (
          <span className="flex flex-wrap gap-1">
            {employee.maintenance_categories.map((category) => (
              <Badge key={category} variant="outline">
                {humanize(category)}
              </Badge>
            ))}
          </span>
        ) : (
          <span className="text-xs text-[var(--vms-ink-muted)]">—</span>
        ),
    },
    {
      key: "actions",
      header: "Actions",
      minWidth: 300,
      mobileHide: true,
      accessor: (employee) => (
        <span className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={employeeHref(employee.id)}>View</Link>
          </Button>
          {canUpdate ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditing(employee)}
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
              onClick={() => setRolesFor(employee)}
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
          description="Choose a Site to manage its employees."
        />
      </main>
    );
  }

  const addError = addEmployee.isError
    ? parseApiError(addEmployee.error)
    : null;
  const mappedAddErrors = addError
    ? mapApiFieldErrors(addError.fieldErrors, {
        display_name: "employee-display-name",
        email: "employee-email",
        phone: "employee-phone",
        employee_number: "employee-number",
        role_ids: "employee-roles",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const addErrorAlert =
    addError &&
    (mappedAddErrors.hasUnmappedErrors ||
      !Object.keys(mappedAddErrors.errors).length)
      ? addError.message
      : null;
  const addRoleError = mappedAddErrors.errors["employee-roles"];

  return (
    <main className="space-y-5 pb-10">
      <PageHeader
        title="Site employees"
        description="Manage Site staff, employee roles and checkpoint badges."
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
          You do not have permission to view Site employees.
        </InlineAlert>
      ) : (
        <>
          <WorkforceOverviewPanel
            siteId={siteId}
            overview={workforce.data}
            isPending={workforce.isPending}
            isError={workforce.isError}
            isFetching={workforce.isFetching}
            errorMessage={
              workforce.isError ? parseApiError(workforce.error).message : null
            }
            onRetry={() => void workforce.refetch()}
            canViewRoles={canListRoles}
            activeStatus={statusFilter}
            onFilterStatus={applyStatusFilter}
          />
          <DataTable
            data={employees.data?.employees ?? []}
            columns={columns}
            tableLabel="Site employees"
            urlStateKey={EMPLOYEE_REGISTER_URL_KEY}
            serverSide
            total={
              employees.data?.total ?? employees.data?.employees.length ?? 0
            }
            currentPage={employees.data?.page ?? page}
            onPageChange={setPage}
            pageSize={PAGE_SIZE}
            pageSizeOptions={[PAGE_SIZE]}
            searchPlaceholder="Search by name, email, number or role"
            initialSearch={search}
            onSearchChange={handleSearchChange}
            availableFilters={availableFilters}
            initialFilters={activeFilters}
            onFiltersChange={handleFiltersChange}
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
              search || statusFilter || roleFilter
                ? "No employees match these filters."
                : "No Site employees yet. Add a staff member to start the register."
            }
            getRowId={(employee) => employee.id}
            mobileSummary={(employee) => (
              <div className="space-y-2">
                <div className="min-w-0">
                  <Link
                    href={employeeHref(employee.id)}
                    className="truncate text-sm font-semibold underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                  >
                    {employeeDisplayName(employee)}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                    {employee.user.email}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <EmployeeStatusBadge status={employee.status} />
                  {employee.roles.map((role) => (
                    <Badge key={role.id} variant="neutral">
                      {role.name}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2">
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="min-h-11"
                  >
                    <Link href={employeeHref(employee.id)}>View</Link>
                  </Button>
                  {canUpdate ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setEditing(employee)}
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
                      onClick={() => setRolesFor(employee)}
                    >
                      Roles
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          />
        </>
      )}

      <FormDrawer
        isOpen={addOpen}
        onClose={() => (addEmployee.isPending ? undefined : setAddOpen(false))}
        title="Add employee"
        description="Create the employment record and choose the employee roles."
        onSubmit={submitAdd}
        submitLabel="Add employee"
        isSubmitting={addEmployee.isPending}
        canSubmit={addDirty && Boolean(addDraft.email.trim())}
        footerNote="You can change employee roles later."
        error={addErrorAlert}
      >
        <FormErrorSummary errors={mappedAddErrors.errors} />
        <FormSection title="Employee details">
          <Field
            id="employee-display-name"
            label="Full name"
            error={mappedAddErrors.errors["employee-display-name"]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.display_name}
                onChange={(event) => {
                  setAddDraft({
                    ...addDraft,
                    display_name: event.target.value,
                  });
                  if (addEmployee.isError) addEmployee.reset();
                }}
                autoComplete="name"
              />
            )}
          </Field>
          <Field
            id="employee-email"
            label="Email"
            required
            error={mappedAddErrors.errors["employee-email"]}
          >
            {(control) => (
              <input
                {...control}
                type="email"
                required
                className={fieldControlClassName}
                value={addDraft.email}
                onChange={(event) => {
                  setAddDraft({ ...addDraft, email: event.target.value });
                  if (addEmployee.isError) addEmployee.reset();
                }}
                autoComplete="email"
              />
            )}
          </Field>
          <Field
            id="employee-phone"
            label="Phone"
            error={mappedAddErrors.errors["employee-phone"]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.phone}
                onChange={(event) => {
                  setAddDraft({ ...addDraft, phone: event.target.value });
                  if (addEmployee.isError) addEmployee.reset();
                }}
                autoComplete="tel"
              />
            )}
          </Field>
          <Field
            id="employee-number"
            label="Employee number"
            error={mappedAddErrors.errors["employee-number"]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={addDraft.employee_number}
                onChange={(event) => {
                  setAddDraft({
                    ...addDraft,
                    employee_number: event.target.value,
                  });
                  if (addEmployee.isError) addEmployee.reset();
                }}
              />
            )}
          </Field>
        </FormSection>

        <FormSection
          title="Employee roles"
          description="Employee roles control Site access and assigned work. They are separate from Site administrator roles."
        >
          <div
            id="employee-roles"
            tabIndex={-1}
            aria-invalid={addRoleError ? true : undefined}
            aria-describedby={addRoleError ? "employee-roles-error" : undefined}
            aria-errormessage={addRoleError ? "employee-roles-error" : undefined}
            className="rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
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
                          permissionCountLabel(role.permissions_parsed.length)}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[var(--vms-ink-muted)]">
                No employee roles exist. Create them in Site configuration
                first.
              </p>
            )
          ) : (
            <p className="text-sm text-[var(--vms-ink-muted)]">
              You do not have permission to assign employee roles.
            </p>
          )}
          </div>
          <ErrorMessage id="employee-roles-error" error={addRoleError} />
        </FormSection>
      </FormDrawer>

      <EmployeeEditDrawer
        siteId={siteId}
        employee={editing}
        onClose={() => setEditing(null)}
      />

      <EmployeeRolesDrawer
        siteId={siteId}
        employee={rolesFor}
        canListRoles={canListRoles}
        onClose={() => setRolesFor(null)}
      />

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
