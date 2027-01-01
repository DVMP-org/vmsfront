"use client";
import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@dvmp-org/ui";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { LocationFields } from "@/features/location/LocationFields";
import {
  buildManualLocation,
  emptyLocationDraft,
  locationRequestFields,
  type LocationDraft,
} from "@/features/location/location";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { isModuleEnabled } from "@/config/admin-routes";
import { contextApi, type UseCase } from "@/features/context/api";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { humanize } from "@/lib/strings";
import { attachmentUrl } from "@/features/files/api";
import { useAttachmentSummaries } from "@/features/files/queries";
import {
  placeKinds,
  placesApi,
  type Place,
  type PlaceInput,
  type PlaceKind,
  type PlaceTreeNode,
} from "./api";
import {
  PlaceLeaseOfferFields,
  placeLeaseFieldControlIds,
} from "./PlaceLeaseOfferFields";

type BuildingOption = { id: string; label: string };

const placeGuidance: Record<
  UseCase,
  { description: string; setupTitle: string; setupDescription: string }
> = {
  residential: {
    description: "Buildings, residences, units and shared spaces",
    setupTitle: "Set up your first residence",
    setupDescription:
      "Create a building or residence, then add units and connect households to the right home.",
  },
  commercial: {
    description: "Buildings, offices, shops and commercial spaces",
    setupTitle: "Set up your first commercial space",
    setupDescription:
      "Create a building or leasable space, then connect tenant relationships and agreements to the right location.",
  },
  hospitality: {
    description: "Hotel buildings, guest rooms and shared service spaces",
    setupTitle: "Set up your room inventory",
    setupDescription:
      "Create a hotel building or room so availability, housekeeping and guest stays use the right inventory.",
  },
  mixed_use: {
    description:
      "Buildings, residential units, commercial spaces, rooms and shared areas",
    setupTitle: "Set up your mixed-use spaces",
    setupDescription:
      "Start with buildings, units, rooms or shared spaces. Add the locations your Site operates, then connect people and work to the right places.",
  },
};

export function PlaceDirectory() {
  const { allowed, contextKey, workspace } = useSiteAccess();
  const site = useAppStore((state) => state.selectedSite);
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<PlaceKind | "">("");
  const [status, setStatus] = useState<"" | "active" | "archived">("");
  const [createOpen, setCreateOpen] = useState(false);
  const canCreate = allowed("places.create");
  const useCase = workspace.data?.effective_use_case;
  const isMixedUse = useCase === "mixed_use";
  const guidance = useCase
    ? placeGuidance[useCase]
    : {
        description: "Buildings, units, rooms and spaces",
        setupTitle: "Set up the first Place",
        setupDescription:
          "Start with a building or a top-level space, then add the locations people and operations need.",
      };
  const canOpenFacilities =
    isMixedUse &&
    allowed("places.show") &&
    isModuleEnabled("shared_facilities", workspace.data?.modules);
  const canOpenExpenses =
    isMixedUse &&
    allowed("charges.show") &&
    isModuleEnabled("expense_allocation", workspace.data?.modules);
  const list = useQuery({
    queryKey: ["places", contextKey, page, search, kind, status],
    queryFn: () =>
      placesApi.list({
        page,
        page_size: 20,
        site_id: site!.id,
        search,
        kind: kind || undefined,
        is_active: status ? status === "active" : undefined,
      }),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === contextKey &&
      previousQuery.queryKey[3] === search &&
      previousQuery.queryKey[4] === kind &&
      previousQuery.queryKey[5] === status
        ? previousData
        : undefined,
    enabled:
      !!site &&
      allowed("places.list") &&
      !workspace.isError &&
      !workspace.isPending,
  });
  const tree = useQuery({
    queryKey: ["places-tree", contextKey],
    queryFn: () => placesApi.tree(site!.id, true),
    enabled:
      !!site &&
      allowed("places.list") &&
      !workspace.isPending &&
      !workspace.isError,
    retry: false,
  });
  const catalog = useQuery({
    queryKey: ["context-catalog", contextKey],
    queryFn: contextApi.catalog,
    enabled: !workspace.isPending && !workspace.isError,
    retry: false,
  });
  const categoryLabels = new Map(
    catalog.data?.building_types.map((type) => [type.value, type.label]) ?? [],
  );
  const placeIds = useMemo(
    () => (list.data?.items ?? []).map((place) => place.id),
    [list.data?.items],
  );
  const images = useAttachmentSummaries("place", placeIds);
  const hierarchy = useMemo(() => {
    const paths = new Map<string, string>();
    const buildings: BuildingOption[] = [];
    const visit = (nodes: PlaceTreeNode[], parents: string[]) => {
      for (const node of nodes) {
        const path = [...parents, node.name];
        paths.set(node.id, path.join(" / "));
        if (node.kind === "building" && node.is_active) {
          buildings.push({ id: node.id, label: path.join(" / ") });
        }
        visit(node.children ?? [], path);
      }
    };
    visit(tree.data ?? [], []);
    return { paths, buildings };
  }, [tree.data]);
  const firstUse =
    list.isSuccess &&
    list.data.total === 0 &&
    !search.trim() &&
    !kind &&
    !status;
  const columns: Column<Place>[] = [
    {
      key: "name",
      header: "Place",
      minWidth: 235,
      accessor: (place) => {
        const src = attachmentUrl(
          images.data?.[place.id]?.thumbnail_url ?? null,
        );
        return (
          <Link
            className="flex items-center gap-3 font-semibold hover:underline"
            href={`/admin/places/${place.id}`}
          >
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed API content
              <img
                src={src}
                alt=""
                loading="lazy"
                className="size-9 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]"
              >
                <span className="text-[10px] font-semibold uppercase">
                  {place.kind.slice(0, 2)}
                </span>
              </span>
            )}
            <span>{place.name}</span>
          </Link>
        );
      },
    },
    {
      key: "kind",
      header: "Structure",
      minWidth: 140,
      accessor: (place) => placeKinds[place.kind],
    },
    {
      key: "building_type",
      header: "Category",
      minWidth: 150,
      accessor: (place) =>
        place.building_type ? (
          categoryLabels.get(place.building_type) ||
          humanize(place.building_type)
        ) : (
          <span className="text-[var(--vms-ink-muted)]">Not set</span>
        ),
      responsiveHide: "lg",
    },
    {
      key: "leaseable",
      header: "Lease offer",
      minWidth: 165,
      accessor: (place) =>
        place.leaseable ? (
          <span className="text-sm">
            <StatusBadge tone="info">Leaseable</StatusBadge>
            <span className="mt-1 block text-xs text-[var(--vms-ink-muted)]">
              {place.lease_currency} {place.lease_rent_amount} for the term
              {place.lease_rent_cadence
                ? ` · billed ${place.lease_rent_cadence}`
                : ""}
            </span>
          </span>
        ) : (
          <span className="text-sm text-[var(--vms-ink-muted)]">
            Not leaseable
          </span>
        ),
    },
    {
      key: "parent_id",
      header: "Within",
      minWidth: 190,
      accessor: (place) =>
        place.parent_id ? (
          <Link
            className="text-[var(--vms-ink-muted)] underline-offset-4 hover:underline"
            href={`/admin/places/${place.parent_id}`}
          >
            {hierarchy.paths.get(place.parent_id) || "Parent Place"}
          </Link>
        ) : (
          <span className="text-[var(--vms-ink-muted)]">Site level</span>
        ),
    },
    {
      key: "is_active",
      header: "Status",
      minWidth: 110,
      accessor: (place) => (
        <StatusBadge tone={place.is_active ? "success" : "neutral"}>
          {place.is_active ? "Active" : "Archived"}
        </StatusBadge>
      ),
    },
    {
      key: "address",
      header: "Address",
      responsiveHide: "lg",
      minWidth: 190,
      accessor: (place) =>
        place.address ? (
          <span className="block max-w-56 truncate" title={place.address}>
            {place.address}
          </span>
        ) : (
          <span className="text-[var(--vms-ink-muted)]">Not set</span>
        ),
    },
  ];
  if (workspace.isPending) return <p role="status">Loading workspace…</p>;
  if (workspace.isError)
    return <p role="alert">{parseApiError(workspace.error).message}</p>;
  if (!site || !allowed("places.list"))
    return (
      <p role="alert">Select a workspace with permission to list places.</p>
    );
  return (
    <main className="space-y-5">
      <PageHeader
        title="Places"
        description={`${guidance.description} at ${site.name}.`}
        primaryAction={
          canCreate && !firstUse ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Place
            </Button>
          ) : null
        }
      />

      {firstUse ? (
        <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-5 py-6 sm:px-6">
          <h2 className="text-lg font-semibold">{guidance.setupTitle}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--vms-ink-muted)]">
            {guidance.setupDescription}
          </p>
          {useCase === "mixed_use" ? (
            <p className="mt-3 text-xs leading-5 text-[var(--vms-ink-muted)]">
              Residential unit · Commercial space · Hospitality room · Shared
              area
            </p>
          ) : null}
          {canCreate ? (
            <span
              data-guide-target="page:primary-action"
              className="mt-4 inline-flex"
            >
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add first Place
              </Button>
            </span>
          ) : (
            <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
              Ask a Site administrator to create the first Place.
            </p>
          )}
        </section>
      ) : (
        <section className="space-y-3" aria-label="Site place inventory">
          <div className="flex flex-wrap items-end gap-3">
            <label className="grid gap-1 text-xs font-medium text-[var(--vms-ink-muted)]">
              Structure
              <select
                className={fieldControlClassName}
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value as PlaceKind | "");
                  setPage(1);
                }}
              >
                <option value="">All structures</option>
                {Object.entries(placeKinds).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-[var(--vms-ink-muted)]">
              Status
              <select
                className={fieldControlClassName}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as "" | "active" | "archived");
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </select>
            </label>
            {kind || status ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setKind("");
                  setStatus("");
                  setPage(1);
                }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
          {tree.isError ? (
            <InlineAlert
              tone="warning"
              title="Place hierarchy unavailable"
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => tree.refetch()}
                >
                  Retry hierarchy
                </Button>
              }
            >
              The register remains available, but parent names cannot be shown
              until the hierarchy loads.
            </InlineAlert>
          ) : null}
          <DataTable
            data={list.data?.items ?? []}
            columns={columns}
            serverSide
            pageSize={20}
            currentPage={list.data?.page ?? page}
            onPageChange={setPage}
            total={list.data?.total ?? 0}
            onSearchChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            searchPlaceholder="Search Places"
            isLoading={list.isPending}
            errorMessage={
              list.isError ? parseApiError(list.error).message : null
            }
            isStale={list.isError && Boolean(list.data)}
            isFetching={list.isFetching}
            onRetry={() => list.refetch()}
            emptyMessage="No Places have been added to this Site yet."
            emptyAction={
              canCreate && !kind && !status && !search.trim() ? (
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  Add Place
                </Button>
              ) : undefined
            }
            tableLabel="Site place inventory"
            mobileSummary={(place) => (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/admin/places/${place.id}`}
                    className="font-semibold underline-offset-4 hover:underline"
                  >
                    {place.name}
                  </Link>
                  <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {placeKinds[place.kind]}
                    {place.building_type
                      ? ` · ${categoryLabels.get(place.building_type) || humanize(place.building_type)}`
                      : ""}
                    {" · "}
                    {place.parent_id
                      ? hierarchy.paths.get(place.parent_id) || "Parent Place"
                      : "Site level"}
                  </p>
                </div>
                <StatusBadge tone={place.is_active ? "success" : "neutral"}>
                  {place.is_active ? "Active" : "Archived"}
                </StatusBadge>
              </div>
            )}
          />
        </section>
      )}
      {site && canCreate && createOpen ? (
        <CreatePlaceModal
          key={site.id}
          siteId={site.id}
          siteName={site.name}
          useCase={useCase}
          contextKey={contextKey}
          buildings={hierarchy.buildings}
          hierarchyLoading={tree.isPending}
          hierarchyError={tree.isError}
          onRetryHierarchy={() => void tree.refetch()}
          onClose={() => setCreateOpen(false)}
          onSaved={async () => {
            setCreateOpen(false);
            setPage(1);
            setSearch("");
            await Promise.all([
              queryClient.invalidateQueries({
                queryKey: ["places", contextKey],
              }),
              queryClient.invalidateQueries({
                queryKey: ["places-tree", contextKey],
              }),
              queryClient.invalidateQueries({
                queryKey: ["mixed-use-overview-tree"],
              }),
            ]);
          }}
        />
      ) : null}
    </main>
  );
}

function CreatePlaceModal({
  siteId,
  siteName,
  useCase,
  contextKey,
  buildings,
  hierarchyLoading,
  hierarchyError,
  onRetryHierarchy,
  onClose,
  onSaved,
}: {
  siteId: string;
  siteName: string;
  useCase?: UseCase | null;
  contextKey: string;
  buildings: BuildingOption[];
  hierarchyLoading: boolean;
  hierarchyError: boolean;
  onRetryHierarchy: () => void;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PlaceKind>("building");
  const [parentId, setParentId] = useState("");
  const [buildingType, setBuildingType] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LocationDraft>({
    ...emptyLocationDraft,
  });
  const [description, setDescription] = useState("");
  const [leaseable, setLeaseable] = useState(false);
  const [leaseRentAmount, setLeaseRentAmount] = useState("");
  const [leaseCurrency, setLeaseCurrency] = useState("NGN");
  const [leaseRentCadence, setLeaseRentCadence] = useState<
    NonNullable<PlaceInput["lease_rent_cadence"]> | ""
  >("");
  const [leaseDepositAmount, setLeaseDepositAmount] = useState("");
  const [leaseNoticeDays, setLeaseNoticeDays] = useState("30");
  const [leaseTermMonths, setLeaseTermMonths] = useState("");
  const [leaseDocumentIds, setLeaseDocumentIds] = useState<string[]>([]);
  const [leaseFolderIds, setLeaseFolderIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const formId = useId().replace(/:/g, "");
  function clearFieldErrors(...fields: string[]) {
    setErrors((current) => {
      const next = { ...current };
      fields.forEach((field) => delete next[field]);
      delete next.form;
      return next;
    });
  }
  const catalog = useQuery({
    queryKey: ["context-catalog", contextKey],
    queryFn: contextApi.catalog,
  });
  const create = useMutation({
    mutationFn: () =>
      placesApi.create({
        site_id: siteId,
        name: name.trim(),
        kind,
        parent_id: parentId || null,
        building_type: buildingType || null,
        ...locationRequestFields(location, address),
        description: description.trim(),
        leaseable,
        lease_rent_amount: leaseable ? leaseRentAmount : null,
        lease_currency: leaseCurrency,
        lease_rent_cadence: leaseable ? leaseRentCadence || null : null,
        lease_deposit_amount:
          leaseable && leaseDepositAmount ? leaseDepositAmount : null,
        lease_notice_days: Number(leaseNoticeDays),
        lease_term_months:
          leaseable && leaseTermMonths ? Number(leaseTermMonths) : null,
        lease_document_ids: leaseable ? leaseDocumentIds : [],
        lease_folder_ids: leaseable ? leaseFolderIds : [],
      }),
    onSuccess: onSaved,
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        name: "directory-place-name",
        kind: "directory-place-kind",
        parent_id: "directory-place-parent",
        building_type: "directory-place-type",
        address: "directory-place-address",
        description: "directory-place-description",
        ...placeLeaseFieldControlIds,
      });
      setErrors({
        ...mapped.errors,
        ...(mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? { form: parsed.message }
          : {}),
      });
    },
  });

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="Add a Place"
      description={`This Place will belong to ${siteName}.`}
      size="md"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            disabled={create.isPending || !name.trim()}
          >
            {create.isPending ? "Adding…" : "Add Place"}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          clearFieldErrors("directory-place-name");
          if (!name.trim()) {
            setErrors({ "directory-place-name": "Enter a Place name." });
            return;
          }
          const locationResult = buildManualLocation(location);
          if (locationResult.coordinateError || locationResult.countryError) {
            setErrors({
              location: locationResult.coordinateError ?? "",
              country: locationResult.countryError ?? "",
            });
            return;
          }
          create.mutate();
        }}
      >
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <InlineAlert tone="danger" title="Place could not be added">
            {errors.form}
          </InlineAlert>
        ) : null}
        <Field
          id="directory-place-name"
          label="Place name"
          required
          error={errors["directory-place-name"]}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              value={name}
              onChange={(event) => {
                clearFieldErrors("directory-place-name");
                setName(event.target.value);
              }}
            />
          )}
        </Field>
        <Field
          id="directory-place-kind"
          label="Structure"
          required
          error={errors["directory-place-kind"]}
          description="Choose the physical space type. You can add its address and operational details later."
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={kind}
              onChange={(event) => {
                clearFieldErrors("directory-place-kind");
                setKind(event.target.value as PlaceKind);
                setBuildingType("");
              }}
            >
              <option value="building">Building</option>
              <option value="unit">Unit</option>
              <option value="room">Room</option>
              <option value="space">Space</option>
            </select>
          )}
        </Field>
        <Field
          id="directory-place-parent"
          label="Within a building"
          error={errors["directory-place-parent"]}
          description="Optional. Only buildings can contain other Places. Leave it as No building for a top-level Place in this Site."
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={parentId}
              onChange={(event) => {
                clearFieldErrors("directory-place-parent");
                setParentId(event.target.value);
              }}
              disabled={hierarchyLoading || hierarchyError}
            >
              <option value="">No building — top level of this Site</option>
              {buildings.map((building) => (
                <option key={building.id} value={building.id}>
                  {building.label}
                </option>
              ))}
            </select>
          )}
        </Field>
        {hierarchyError ? (
          <InlineAlert
            tone="warning"
            title="Buildings could not be loaded"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRetryHierarchy}
              >
                Retry
              </Button>
            }
          >
            You can still create a Site-level Place. Retry to choose a parent
            building.
          </InlineAlert>
        ) : null}
        <Field
          id="directory-place-type"
          label="Place category"
          error={errors["directory-place-type"]}
          description="Optional physical classification. The Site's operating type controls which modules are available."
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={buildingType}
              onChange={(event) => {
                clearFieldErrors("directory-place-type");
                setBuildingType(event.target.value);
              }}
              disabled={catalog.isPending}
            >
              <option value="">Not specified</option>
              {catalog.data?.building_types
                .filter((type) => type.kinds.includes(kind))
                .map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
            </select>
          )}
        </Field>
        {catalog.isError ? (
          <InlineAlert
            tone="warning"
            title="Place categories unavailable"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => catalog.refetch()}
              >
                Retry
              </Button>
            }
          >
            You can create the Place without a category and add one later.
          </InlineAlert>
        ) : null}
        <LocationFields
          idPrefix="directory-place-location"
          value={location}
          onChange={(value) => {
            setLocation(value);
            clearFieldErrors("location", "country");
          }}
          coordinateError={errors.location}
          addressError={errors["directory-place-address"]}
          countryError={errors.country}
          formattedAddress={address}
          onFormattedAddressChange={setAddress}
        />
        <Field
          id="directory-place-description"
          label="Description"
          error={errors["directory-place-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              className={fieldControlClassName}
              rows={3}
              value={description}
              onChange={(event) => {
                clearFieldErrors("directory-place-description");
                setDescription(event.target.value);
              }}
            />
          )}
        </Field>
        <PlaceLeaseOfferFields
          siteId={siteId}
          documentIds={leaseDocumentIds}
          folderIds={leaseFolderIds}
          useCase={useCase}
          leaseable={leaseable}
          rentAmount={leaseRentAmount}
          currency={leaseCurrency}
          cadence={leaseRentCadence}
          depositAmount={leaseDepositAmount}
          noticeDays={leaseNoticeDays}
          termMonths={leaseTermMonths}
          onLeaseableChange={setLeaseable}
          onRentAmountChange={setLeaseRentAmount}
          onCurrencyChange={setLeaseCurrency}
          onCadenceChange={(value) =>
            setLeaseRentCadence(value as typeof leaseRentCadence)
          }
          onDepositAmountChange={setLeaseDepositAmount}
          onNoticeDaysChange={setLeaseNoticeDays}
          onTermMonthsChange={setLeaseTermMonths}
          onDocumentIdsChange={setLeaseDocumentIds}
          onFolderIdsChange={setLeaseFolderIds}
          errors={errors}
          onClearErrors={clearFieldErrors}
        />
      </form>
    </Modal>
  );
}
