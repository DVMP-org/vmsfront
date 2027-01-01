"use client";

import type { QueryContext } from "@/lib/query-keys";
import { useConfirmAction } from "@/components/ui/useConfirmAction";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  CircleSlash2,
  Plus,
} from "lucide-react";
import { toast } from "sonner";

import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/ui/Avatar";
import {
  DataTable,
  type BulkAction,
  type Column,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import {
  MetricStrip,
  type MetricDefinition,
} from "@/features/dashboard/MetricStrip";
import {
  formatDate,
  fromZonedDateEndInputValue,
  fromZonedDateInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { titleCase } from "@/lib/strings";
import type { WorkspaceRelationship } from "@/types";
import { CommercialShell, useCommercialAccess } from "./CommercialShell";
import {
  commercialApi,
  descendantIds,
  flattenPlaces,
  isCommercialPlace,
} from "./api";
import { tenantRoles } from "./contracts";
import { calendarDaysUntil } from "./lib";

type TenantRow = {
  relationship: WorkspaceRelationship;
  id: string;
  tenant: string;
  email: string;
  avatar_url: string | null;
  role: string;
  space_id: string;
  space: string;
  starts: string;
  ends: string;
  lease_state: "current" | "expiring" | "expired" | "open_ended";
  status: string;
};

export default function CommercialTenants() {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const { selectedSite, contextKey, canManagePeople, siteTimezone } =
    useCommercialAccess();
  const client = useQueryClient();
  const placeId = selectedSite?.id || "";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [createOpen, setCreateOpen] = useState(false);
  const tree = useQuery({
    queryKey: ["commercial", contextKey, "tree"],
    queryFn: commercialApi.tree,
    enabled: !!placeId,
  });
  const relationships = useQuery({
    queryKey: ["commercial", contextKey, "relationships", placeId, "tenants"],
    queryFn: () => commercialApi.relationships(),
    enabled: !!placeId,
  });
  const allPlaces = useMemo(
    () => (tree.data ? flattenPlaces(tree.data) : []),
    [tree.data],
  );
  const scopeIds = useMemo(
    () => (tree.data ? descendantIds(tree.data, placeId) : new Set<string>()),
    [placeId, tree.data],
  );
  const spaces = useMemo(
    () =>
      allPlaces
        .filter((place) => scopeIds.has(place.id) && isCommercialPlace(place))
        // Spaces first, buildings last: a whole-building lease is the rare case,
        // and the picker defaults to the first option.
        .sort(
          (left, right) =>
            Number(left.kind === "building") -
            Number(right.kind === "building"),
        )
        .map((place) => ({
          ...place,
          name:
            place.kind === "building" ? `${place.name} · Building` : place.name,
        })),
    [allPlaces, scopeIds],
  );
  const rows = useMemo<TenantRow[]>(
    () =>
      (relationships.data?.items || [])
        .filter(
          (relationship) =>
            scopeIds.has(relationship.place.id) &&
            tenantRoles.includes(relationship.role as never),
        )
        .map((relationship) => ({
          relationship,
          id: relationship.id,
          tenant: relationship.party.display_name,
          email: relationship.party.email || "",
          avatar_url: relationship.party.avatar_url ?? null,
          role: relationship.role,
          space_id: relationship.place.id,
          space: relationship.place.name,
          starts: relationship.effective_from || "",
          ends: relationship.effective_to || "",
          lease_state: leaseState(relationship.effective_to, siteTimezone),
          status: relationship.status,
        })),
    [relationships.data?.items, scopeIds, siteTimezone],
  );
  const update = useMutation({
    mutationFn: ({
      ids,
      action,
    }: {
      ids: string[];
      action: "end" | "suspend" | "activate";
    }) =>
      Promise.all(
        ids.map((id) => {
          if (action === "end") {
            return commercialApi.updateRelationship(id, {
              status: "ended",
              effective_to: new Date().toISOString(),
            });
          }
          return commercialApi.updateRelationship(id, {
            status: action === "suspend" ? "suspended" : "active",
          });
        }),
      ),
    onSuccess: async (updated, variables) => {
      setSelected(new Set());
      await client.invalidateQueries({
        queryKey: ["commercial", contextKey],
      });
      toast.success(
        `${updated.length} tenant relationship${updated.length === 1 ? "" : "s"} ${
          variables.action === "end"
            ? "ended"
            : variables.action === "suspend"
              ? "suspended"
              : "activated"
        }.`,
      );
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });
  const relationshipAction = (row: TenantRow) => {
    if (!canManagePeople) return null;
    if (["pending", "active"].includes(row.status)) {
      return (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            confirmAction({
              title: "End tenancy?",
              description: `End ${row.tenant}'s relationship with ${row.space}? Their access through this relationship will end.`,
              confirmLabel: "End tenancy",
              onConfirm: () =>
                update.mutateAsync({ ids: [row.id], action: "end" }),
            })
          }
        >
          End tenancy
        </Button>
      );
    }
    if (row.status === "ended") {
      return (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => update.mutate({ ids: [row.id], action: "activate" })}
        >
          Reactivate
        </Button>
      );
    }
    return null;
  };
  const columns: Column<TenantRow>[] = [
    {
      key: "tenant",
      header: "Business tenant",
      sortable: true,
      minWidth: 230,
      accessor: (row) => (
        <span className="flex items-center gap-3">
          <Avatar name={row.tenant} src={row.avatar_url} size="sm" />
          <span>
            <strong className="block truncate">{row.tenant}</strong>
            <span className="text-xs text-[var(--vms-ink-muted)]">
              {row.email || "No contact email"}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "space",
      header: "Space",
      sortable: true,
      minWidth: 145,
      accessor: (row) => (
        <Link
          href={`/admin/places/${row.space_id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {row.space}
        </Link>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortable: true,
      minWidth: 96,
      accessor: (row) => titleCase(row.role),
    },
    {
      key: "lease_state",
      header: "Lease",
      sortable: true,
      minWidth: 112,
      accessor: (row) => (
        <StatusBadge tone={leaseTone(row.lease_state)}>
          {titleCase(row.lease_state)}
        </StatusBadge>
      ),
    },
    {
      key: "ends",
      header: "Ends",
      sortable: true,
      minWidth: 120,
      accessor: (row) =>
        row.ends ? formatDate(row.ends, siteTimezone) : "Open ended",
    },
    {
      key: "status",
      header: "Relationship",
      sortable: true,
      minWidth: 120,
      accessor: (row) => (
        <StatusBadge tone={relationshipTone(row.status)}>
          {titleCase(row.status)}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "w-28 text-right",
      minWidth: 104,
      mobileHide: true,
      accessor: relationshipAction,
    },
  ];
  const filters: FilterDefinition[] = [
    {
      field: "space_id",
      label: "Space",
      type: "select",
      isSearchable: true,
      options: spaces.map((space) => ({
        value: space.id,
        label: space.name,
      })),
    },
    {
      field: "role",
      label: "Role",
      type: "select",
      options: tenantRoles.map((role) => ({
        value: role,
        label: titleCase(role),
      })),
    },
    {
      field: "lease_state",
      label: "Lease state",
      type: "select",
      options: ["current", "expiring", "expired", "open_ended"].map(
        (value) => ({ value, label: titleCase(value) }),
      ),
    },
    {
      field: "status",
      label: "Relationship",
      type: "select",
      options: ["active", "pending", "suspended", "ended"].map((value) => ({
        value,
        label: titleCase(value),
      })),
    },
  ];
  const bulkActions: BulkAction[] = canManagePeople
    ? [
        {
          label: "Suspend",
          icon: CircleSlash2,
          onClick: (ids) => update.mutate({ ids, action: "suspend" }),
        },
        {
          label: "End lease",
          icon: CalendarClock,
          variant: "destructive",
          requiresConfirmation: true,
          confirmationMessage:
            "End the selected commercial relationships now? Historical access and charge responsibility remain auditable.",
          onClick: (ids) => update.mutate({ ids, action: "end" }),
        },
      ]
    : [];
  const expiring = rows.filter(
    (row) => row.lease_state === "expiring" || row.lease_state === "expired",
  ).length;
  const summaryState: MetricDefinition["state"] =
    relationships.isError && !relationships.data
      ? "error"
      : relationships.isPending && !relationships.data
        ? "loading"
        : "ready";
  const summaryStale = relationships.isError && Boolean(relationships.data);

  return (
    <CommercialShell
      title="Parties & tenancies"
      description="Tenant, member and employee relationships attached to commercial spaces, with explicit lease periods and expiry attention."
      primaryAction={
        canManagePeople ? (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add party
          </Button>
        ) : undefined
      }
    >
      <MetricStrip
        label="Commercial tenancy summary"
        metrics={[
          {
            icon: BriefcaseBusiness,
            label: "Parties",
            value: rows.length,
            detail: summaryStale
              ? "Last loaded; refresh failed"
              : "Tenants, members and employees",
            state: summaryState,
          },
          {
            icon: CheckCircle2,
            label: "Active",
            value: rows.filter((row) => row.status === "active").length,
            detail: summaryStale
              ? "Last loaded; refresh failed"
              : "Currently active relationships",
            state: summaryState,
          },
          {
            icon: CalendarClock,
            label: "Expiry attention",
            value: expiring,
            detail: summaryStale
              ? "Last loaded; refresh failed"
              : "Expired or ending within 60 days",
            state: summaryState,
          },
        ]}
      />
      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
        <div className="mb-3 flex flex-col gap-3 border-b border-[var(--vms-line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold">
              Parties on commercial spaces
            </h2>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Tenants hold the lease, members share the space and employees work
              in it. Lease expiry is derived from the canonical Place
              relationship; contractors are registered against the Site instead.
            </p>
          </div>
        </div>
        <DataTable
          data={rows}
          columns={columns}
          availableFilters={filters}
          searchPlaceholder="Search tenants, emails or spaces"
          selectable={canManagePeople}
          selectedRows={selected}
          onSelectionChange={setSelected}
          bulkActions={bulkActions}
          isLoading={tree.isPending || relationships.isPending}
          errorMessage={
            tree.isError || relationships.isError
              ? parseApiError(tree.error || relationships.error).message
              : null
          }
          isStale={
            (tree.isError || relationships.isError) &&
            (Boolean(tree.data) || Boolean(relationships.data))
          }
          onRetry={() => {
            void tree.refetch();
            void relationships.refetch();
          }}
          emptyMessage="No business tenant relationships match this Site."
          tableLabel="Commercial business tenants and leases"
          mobileSummary={(row) => {
            const action = relationshipAction(row);
            return (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <strong>{row.tenant}</strong>
                    <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                      {row.space} · {titleCase(row.role)}
                    </p>
                    {row.email ? (
                      <p className="mt-1 truncate text-xs text-[var(--vms-ink-muted)]">
                        {row.email}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <StatusBadge tone={leaseTone(row.lease_state)}>
                      {titleCase(row.lease_state)}
                    </StatusBadge>
                    <StatusBadge tone={relationshipTone(row.status)}>
                      {titleCase(row.status)}
                    </StatusBadge>
                  </div>
                </div>
                <p className="text-xs text-[var(--vms-ink-muted)]">
                  {row.ends
                    ? `Ends ${formatDate(row.ends, siteTimezone)}`
                    : "Open-ended relationship"}
                </p>
                {action ? (
                  <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2 [&_button]:min-h-11">
                    {action}
                  </div>
                ) : null}
              </div>
            );
          }}
        />
      </section>
      <AssignTenantModal
        key={`${createOpen}:${spaces[0]?.id || "none"}:${siteTimezone || "local"}`}
        open={createOpen}
        spaces={spaces}
        contextKey={contextKey}
        timeZone={
          siteTimezone || Intl.DateTimeFormat().resolvedOptions().timeZone
        }
        onClose={() => setCreateOpen(false)}
        onSaved={async () => {
          setCreateOpen(false);
          await client.invalidateQueries({
            queryKey: ["commercial", contextKey],
          });
        }}
      />
      {confirmationDialog}
    </CommercialShell>
  );
}

function AssignTenantModal({
  open,
  spaces,
  contextKey,
  timeZone,
  onClose,
  onSaved,
}: {
  open: boolean;
  spaces: Array<{ id: string; name: string }>;
  contextKey: QueryContext;
  timeZone: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [spaceId, setSpaceId] = useState(spaces[0]?.id || "");
  const [party, setParty] = useState<FacetItem | null>(null);
  const [role, setRole] = useState<string>("tenant");
  const [starts, setStarts] = useState(() =>
    toZonedDateTimeInputValue(new Date(), timeZone).slice(0, 10),
  );
  const [ends, setEnds] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const clearErrors = (...fields: string[]) => {
    setErrors((current) => {
      const next = { ...current };
      delete next.form;
      fields.forEach((field) => delete next[field]);
      return next;
    });
  };
  const fieldErrors = Object.fromEntries(
    Object.entries(errors).filter(([field]) => field !== "form"),
  );
  const save = useMutation({
    mutationFn: () =>
      commercialApi.createRelationship({
        party_id: party!.value,
        place_id: spaceId,
        role,
        status: "active",
        effective_from: starts
          ? fromZonedDateInputValue(starts, timeZone).toISOString()
          : null,
        effective_to: ends
          ? fromZonedDateEndInputValue(ends, timeZone).toISOString()
          : null,
      }),
    onSuccess: async () => {
      toast.success("Business tenant relationship created.");
      await onSaved();
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        place_id: "tenant-space",
        party_id: "tenant-party",
        role: "tenant-role",
        effective_from: "tenant-start",
        effective_to: "tenant-end",
      });
      setErrors({
        ...mapped.errors,
        ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? { form: parsed.message }
          : {}),
      });
    },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!spaceId) next["tenant-space"] = "Choose a commercial space.";
    if (!party)
      next["tenant-party"] = "Choose the business organization or member.";
    if (ends && starts && new Date(ends) <= new Date(starts)) {
      next["tenant-end"] = "Lease end must follow the start date.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title="Add party to a space"
      description="Attach a business or member Party to a commercial space with a role and lease period."
      size="md"
    >
      <form className="space-y-4" onSubmit={submit} noValidate>
        <FormErrorSummary errors={fieldErrors} />
        {errors.form ? (
          <InlineAlert tone="danger" title="Could not add party">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="tenant-space"
          label="Commercial space"
          required
          description={
            spaces.length
              ? undefined
              : "This Site has no commercial spaces yet. Add one from inventory first."
          }
          error={errors["tenant-space"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={spaceId}
              onChange={(event) => {
                setSpaceId(event.target.value);
                clearErrors("tenant-space");
              }}
            >
              {spaces.map((space) => (
                <option key={space.id} value={space.id}>
                  {space.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <FacetPicker
          facet="parties"
          label="Business party"
          value={party}
          contextKey={contextKey}
          id="tenant-party"
          error={errors["tenant-party"]}
          description="Choose an active Party already visible in this tenant."
          onChange={(value) => {
            setParty(value);
            clearErrors("tenant-party");
          }}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field id="tenant-role" label="Role" error={errors["tenant-role"]}>
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={role}
                onChange={(event) => {
                  setRole(event.target.value);
                  clearErrors("tenant-role");
                }}
              >
                {tenantRoles.map((option) => (
                  <option key={option} value={option}>
                    {titleCase(option)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field id="tenant-start" label="Lease start" error={errors["tenant-start"]}>
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={starts}
                onChange={(event) => {
                  setStarts(event.target.value);
                  clearErrors("tenant-start", "tenant-end");
                }}
              />
            )}
          </Field>
          <Field
            id="tenant-end"
            label="Lease end"
            error={errors["tenant-end"]}
            description="Required for expiry tracking."
          >
            {(control) => (
              <input
                {...control}
                type="date"
                className={fieldControlClassName}
                value={ends}
                min={starts}
                onChange={(event) => {
                  setEnds(event.target.value);
                  clearErrors("tenant-end");
                }}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={save.isPending}>
            Add party
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function leaseState(
  value: string | null,
  timeZone?: string | null,
): TenantRow["lease_state"] {
  if (!value) return "open_ended";
  const days = calendarDaysUntil(value, new Date(), timeZone);
  if (days === null) return "open_ended";
  return days < 0 ? "expired" : days <= 60 ? "expiring" : "current";
}

function leaseTone(state: TenantRow["lease_state"]): StatusTone {
  return state === "expired"
    ? "danger"
    : state === "expiring"
      ? "warning"
      : "success";
}

function relationshipTone(status: string): StatusTone {
  return status === "active"
    ? "success"
    : status === "pending"
      ? "warning"
      : status === "suspended"
        ? "danger"
        : "neutral";
}
