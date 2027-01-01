"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CarFront,
  Dumbbell,
  Landmark,
  Pencil,
  Plus,
  Share2,
  Sparkles,
  Waves,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import {
  DataTable,
  type BulkAction,
  type Column,
} from "@/components/ui/DataTable";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { Modal } from "@/components/ui/Modal";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { useAppStore } from "@/store/app-store";
import {
  mixedUseApi,
  type FacilityType,
  type SharedFacility,
  type SharedFacilityInput,
} from "./api";
import { MixedUseShell, useMixedUseAccess } from "./MixedUseShell";

const facilityTypes: Array<{ value: FacilityType; label: string }> = [
  { value: "amenity", label: "Amenity" },
  { value: "conference_room", label: "Conference room" },
  { value: "parking", label: "Parking" },
  { value: "pool", label: "Pool" },
  { value: "gym", label: "Gym" },
  { value: "coworking", label: "Coworking" },
  { value: "garden", label: "Garden" },
  { value: "other", label: "Other" },
];

const typeIcons = {
  amenity: Sparkles,
  conference_room: Landmark,
  parking: CarFront,
  pool: Waves,
  gym: Dumbbell,
  coworking: Share2,
  garden: Sparkles,
  other: Share2,
} satisfies Record<FacilityType, typeof Share2>;

const emptyForm: SharedFacilityInput = {
  name: "",
  facility_type: "amenity",
  description: "",
  capacity: null,
};

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 20;

export function SharedFacilities() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const context = useMixedUseAccess();
  const client = useQueryClient();
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SharedFacility | null>(null);
  const [form, setForm] = useState<SharedFacilityInput>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<string | undefined>();

  useEffect(() => {
    setPage(1);
    setSelectedRows(new Set());
  }, [selectedSite?.id]);

  const query = useQuery({
    queryKey: [
      "mixed-use-facilities",
      selectedSite?.id,
      page,
      pageSize,
      search,
      activeFilter,
    ],
    queryFn: () =>
      mixedUseApi.listFacilities(selectedSite!.id, {
        page,
        page_size: pageSize,
        search: search || undefined,
        active:
          activeFilter === undefined ? undefined : activeFilter === "true",
      }),
    enabled: !!selectedSite?.id,
    retry: false,
    placeholderData: (previousData, previousQuery) =>
      previousQuery &&
      previousQuery.queryKey[1] === selectedSite?.id &&
      previousQuery.queryKey[3] === pageSize &&
      previousQuery.queryKey[4] === search &&
      previousQuery.queryKey[5] === activeFilter
        ? previousData
        : undefined,
  });

  const save = useMutation({
    mutationFn: async (input: SharedFacilityInput) => {
      if (!selectedSite) throw new Error("Select a Site first");
      if (editing) {
        return mixedUseApi.updateFacility(selectedSite.id, editing.id, input);
      }
      return mixedUseApi.createFacility(selectedSite.id, input);
    },
    onSuccess: () => {
      toast.success(editing ? "Facility updated." : "Facility added.");
      setFormOpen(false);
      setEditing(null);
      setForm(emptyForm);
      setFormError(null);
      setFieldErrors({});
      void client.invalidateQueries({ queryKey: ["mixed-use-facilities"] });
      void client.invalidateQueries({
        queryKey: ["mixed-use-overview-facilities"],
      });
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        name: "facility-name",
        facility_type: "facility-type",
        description: "facility-description",
        capacity: "facility-capacity",
      });
      setFieldErrors(mapped.errors);
      setFormError(
        mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? parsed.message
          : null,
      );
    },
  });

  const toggle = useMutation({
    mutationFn: async ({
      facility,
      active,
    }: {
      facility: SharedFacility;
      active: boolean;
    }) => {
      if (!selectedSite) throw new Error("Select a Site first");
      return mixedUseApi.updateFacility(selectedSite.id, facility.id, {
        is_active: active,
      });
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["mixed-use-facilities"] });
      void client.invalidateQueries({
        queryKey: ["mixed-use-overview-facilities"],
      });
    },
    onError: (error) => toast.error(parseApiError(error).message),
  });

  const rows = query.data?.items ?? [];
  const activeCount = rows.filter((facility) => facility.is_active).length;
  const totalCapacity = rows.reduce(
    (total, facility) => total + (facility.capacity ?? 0),
    0,
  );
  const selectedFacilities = rows.filter((facility) =>
    selectedRows.has(facility.id),
  );

  const bulkActions: BulkAction[] = context.canManageFacilities
    ? [
        {
          label: "Activate selected",
          onClick: (ids) => {
            const facilities = rows.filter((facility) =>
              ids.includes(facility.id),
            );
            facilities.forEach((facility) =>
              toggle.mutate({ facility, active: true }),
            );
          },
        },
        {
          label: "Archive selected",
          variant: "outline",
          onClick: (ids) => {
            const facilities = rows.filter((facility) =>
              ids.includes(facility.id),
            );
            facilities.forEach((facility) =>
              toggle.mutate({ facility, active: false }),
            );
          },
        },
      ]
    : [];

  const columns: Column<SharedFacility>[] = [
    {
      key: "name",
      header: "Facility",
      sortable: false,
      minWidth: 270,
      accessor: (facility) => {
        const Icon = typeIcons[facility.facility_type];
        return (
          <div className="flex min-w-52 items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">{facility.name}</p>
              <p className="mt-1 max-w-md text-xs leading-5 text-[var(--vms-ink-muted)]">
                {facility.description || "No operating note added."}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: "facility_type",
      header: "Type",
      sortable: false,
      minWidth: 135,
      accessor: (facility) =>
        facilityTypes.find((item) => item.value === facility.facility_type)
          ?.label ?? facility.facility_type,
    },
    {
      key: "capacity",
      header: "Capacity",
      sortable: false,
      minWidth: 120,
      accessor: (facility) =>
        facility.capacity ? `${facility.capacity} people` : "Not limited",
    },
    {
      key: "is_active",
      header: "Status",
      sortable: false,
      minWidth: 100,
      accessor: (facility) => (
        <span
          className={
            facility.is_active
              ? "font-semibold text-[var(--vms-success)]"
              : "font-semibold text-[var(--vms-ink-muted)]"
          }
        >
          {facility.is_active ? "Active" : "Archived"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      mobileHide: true,
      className: "w-28",
      minWidth: 104,
      accessor: (facility) =>
        context.canManageFacilities ? (
          <Button variant="ghost" size="sm" onClick={() => openEdit(facility)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </Button>
        ) : null,
    },
  ];

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFieldErrors({});
    setFormOpen(true);
  }

  function openEdit(facility: SharedFacility) {
    setEditing(facility);
    setForm({
      name: facility.name,
      facility_type: facility.facility_type,
      description: facility.description ?? "",
      capacity: facility.capacity,
    });
    setFormError(null);
    setFieldErrors({});
    setFormOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setFieldErrors({ "facility-name": "Enter a facility name." });
      setFormError(null);
      return;
    }
    setFormError(null);
    setFieldErrors({});
    save.mutate({
      ...form,
      name: form.name.trim(),
      description: form.description?.trim() || null,
      capacity: form.capacity || null,
    });
  }

  return (
    <MixedUseShell
      title="Shared facilities"
      description="Maintain the common amenities available across residential, commercial and hospitality operations."
      primaryAction={
        context.canManageFacilities ? (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add facility
          </Button>
        ) : undefined
      }
    >
      <MetricStrip
        label="Shared facility summary"
        metrics={[
          {
            label: "Facilities",
            value: query.data?.total ?? "—",
            detail: "Across the Site register",
          },
          {
            label: "Active",
            value: query.data ? activeCount : "—",
            detail: "On the current result page",
          },
          {
            label: "Combined capacity",
            value: query.data ? totalCapacity : "—",
            detail: "Known capacity on the current page",
            hint: "Facilities without a capacity value are excluded from this total.",
          },
        ].map((metric) => ({
          ...metric,
          state:
            query.isError && !query.data
              ? ("error" as const)
              : query.isPending && !query.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            query.isError && query.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />

      {query.isError && query.data ? (
        <InlineAlert
          tone="warning"
          title="Showing the last available facility register"
          action={
            <Button variant="outline" size="sm" onClick={() => query.refetch()}>
              Retry
            </Button>
          }
        >
          {parseApiError(query.error).message}
        </InlineAlert>
      ) : null}

      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 sm:p-5">
        <DataTable
          data={rows}
          columns={columns}
          getRowId={(facility) => facility.id}
          selectable={context.canManageFacilities}
          selectedRows={selectedRows}
          onSelectionChange={setSelectedRows}
          bulkActions={bulkActions}
          availableFilters={[
            {
              field: "is_active",
              label: "Status",
              type: "select",
              options: [
                { value: "true", label: "Active" },
                { value: "false", label: "Archived" },
              ],
            },
          ]}
          initialFilters={
            activeFilter === undefined
              ? []
              : [{ field: "is_active", operator: "eq", value: activeFilter }]
          }
          onFiltersChange={(filters) => {
            const status = filters.find(
              (filter) =>
                filter.field === "is_active" && filter.operator === "eq",
            );
            setActiveFilter(status ? String(status.value) : undefined);
            setPage(1);
            setSelectedRows(new Set());
          }}
          initialSearch={search}
          onSearchChange={(value) => {
            setSearch(value);
            setPage(1);
            setSelectedRows(new Set());
          }}
          searchPlaceholder="Search facilities"
          pageSize={pageSize}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
            setSelectedRows(new Set());
          }}
          serverSide
          total={query.data?.total ?? 0}
          currentPage={query.data?.page ?? page}
          onPageChange={(nextPage) => {
            setPage(nextPage);
            setSelectedRows(new Set());
          }}
          showPagination
          emptyMessage={
            query.isError && !query.data
              ? "Shared facilities could not be loaded. Retry to retrieve the register."
              : "No shared facilities have been added for this Site."
          }
          errorMessage={
            query.isError && !query.data
              ? parseApiError(query.error).message
              : null
          }
          isLoading={query.isPending}
          isFetching={query.isFetching}
          isStale={query.isError && !!query.data}
          onRetry={() => query.refetch()}
          tableLabel="Shared facilities"
          scrollHint="Scroll horizontally to compare facility details."
          mobileSummary={(facility) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{facility.name}</p>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {facilityTypes.find(
                      (item) => item.value === facility.facility_type,
                    )?.label ?? facility.facility_type}
                    {facility.capacity ? ` · ${facility.capacity} people` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold">
                  {facility.is_active ? "Active" : "Archived"}
                </span>
              </div>
              <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
                {facility.description || "No operating note added."}
              </p>
              {context.canManageFacilities ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => openEdit(facility)}
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit facility
                </Button>
              ) : null}
            </div>
          )}
        />
        {selectedFacilities.length ? (
          <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">
            {selectedFacilities.length} selected
          </p>
        ) : null}
      </section>

      <Modal
        isOpen={formOpen}
        onClose={() => {
          if (!save.isPending) setFormOpen(false);
        }}
        title={editing ? "Edit shared facility" : "Add shared facility"}
        description="Facilities are available only inside the selected mixed-use Site."
        size="lg"
      >
        <form className="space-y-4" onSubmit={submit} noValidate>
          {formError ? (
            <InlineAlert
              tone="danger"
              title="Facility was not saved"
              onDismiss={() => setFormError(null)}
            >
              {formError}
            </InlineAlert>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="facility-name"
              label="Facility name"
              error={fieldErrors["facility-name"]}
            >
              {(control) => (
                <input
                  {...control}
                  autoFocus
                  value={form.name}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      name: event.currentTarget.value,
                    }));
                    clearFieldError("facility-name");
                  }}
                  className={fieldClass}
                  placeholder="Residents lounge"
                />
              )}
            </Field>
            <Field
              id="facility-type"
              label="Facility type"
              error={fieldErrors["facility-type"]}
            >
              {(control) => (
                <select
                  {...control}
                  value={form.facility_type}
                  onChange={(event) => {
                    setForm((current) => ({
                      ...current,
                      facility_type: event.currentTarget.value as FacilityType,
                    }));
                    clearFieldError("facility-type");
                  }}
                  className={fieldClass}
                >
                  {facilityTypes.map((type) => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Field
            id="facility-description"
            label="Operating note"
            error={fieldErrors["facility-description"]}
          >
            {(control) => (
              <textarea
                {...control}
                value={form.description ?? ""}
                onChange={(event) => {
                  setForm((current) => ({
                    ...current,
                    description: event.currentTarget.value,
                  }));
                  clearFieldError("facility-description");
                }}
                rows={4}
                className={`${fieldClass} min-h-24 py-3`}
                placeholder="Access rules, booking expectations or shared-use notes."
              />
            )}
          </Field>
          <Field
            id="facility-capacity"
            label="Capacity"
            error={fieldErrors["facility-capacity"]}
            className="max-w-xs"
          >
            {(control) => (
              <input
                {...control}
                type="number"
                min={1}
                inputMode="numeric"
                value={form.capacity ?? ""}
                onChange={(event) => {
                  setForm((current) => ({
                    ...current,
                    capacity: event.currentTarget.value
                      ? Number(event.currentTarget.value)
                      : null,
                  }));
                  clearFieldError("facility-capacity");
                }}
                className={fieldClass}
                placeholder="Optional"
              />
            )}
          </Field>
          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--vms-line)] pt-4">
            <Button
              variant="secondary"
              disabled={save.isPending}
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={save.isPending}
              loadingLabel="Saving…"
            >
              {editing ? "Save facility" : "Add facility"}
            </Button>
          </div>
        </form>
      </Modal>
    </MixedUseShell>
  );
}

const fieldClass = fieldControlClassName;
