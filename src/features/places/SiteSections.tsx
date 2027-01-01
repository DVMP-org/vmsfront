"use client";

import { useConfirmAction } from "@/components/ui/useConfirmAction";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ChevronRight,
  Plus,
  Settings2,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { LocationFields } from "@/features/location/LocationFields";
import {
  buildLocationRequest,
  emptyLocationDraft,
  locationDraftFrom,
  locationRequestFields,
  type LocationDraft,
} from "@/features/location/location";
import { FormSection } from "@/components/ui/form/FormSection";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useAppStore } from "@/store/app-store";
import { contextApi } from "@/features/context/api";
import { type Place, placeKinds } from "@/features/places/api";
import {
  type Site,
  type SiteDetail,
  type SiteInput,
  sitesApi,
} from "@/features/sites/api";
import type { PlaceRoute } from "./siteTypes";

export function SiteForm({
  context,
  parent,
  onCancel,
  onSaved,
}: {
  context: string;
  parent?: SiteDetail;
  onCancel: () => void;
  onSaved: (site: Site) => Promise<void>;
}) {
  const catalog = useQuery({
    queryKey: ["context-catalog", context],
    queryFn: contextApi.catalog,
  });
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [location, setLocation] = useState<LocationDraft>({
    ...emptyLocationDraft,
  });
  const [locationError, setLocationError] = useState("");
  const [countryError, setCountryError] = useState("");
  const [description, setDescription] = useState("");
  const [useCase, setUseCase] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminName, setAdminName] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      sitesApi.create({
        name: name.trim(),
        ...locationRequestFields(location, address),
        description: description.trim() || null,
        admin_email: adminEmail.trim(),
        admin_name: adminName.trim() || null,
        admin_phone: adminPhone.trim() || null,
        parent_site_id: parent?.id || null,
        use_case: useCase as SiteInput["use_case"],
      }),
    onSuccess: onSaved,
  });
  const parsedError = mutation.isError ? parseApiError(mutation.error) : null;
  const fieldErrors = parsedError?.fieldErrors ?? {};
  const knownFields = [
    "name",
    "address",
    "location",
    "latitude",
    "longitude",
    "country_code",
    "description",
    "admin_email",
    "admin_name",
    "admin_phone",
    "use_case",
  ];
  const hasUnmappedError = Object.keys(fieldErrors).some(
    (field) => !knownFields.includes(field),
  );
  const formError =
    parsedError &&
    (Object.keys(fieldErrors).length === 0 || hasUnmappedError)
      ? parsedError.message
      : null;
  const locationFieldError =
    fieldErrors.location || fieldErrors.latitude || fieldErrors.longitude;
  function clearMutationError() {
    if (mutation.isError) mutation.reset();
  }
  return (
    <form
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        const locationRequest = buildLocationRequest(location, address);
        setLocationError(locationRequest.coordinateError ?? "");
        setCountryError(locationRequest.countryError ?? "");
        if (
          name.trim() &&
          adminEmail.trim() &&
          useCase &&
          !locationRequest.coordinateError &&
          !locationRequest.countryError
        )
          mutation.mutate();
      }}
      className="space-y-5 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5"
    >
      <header>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
          {parent ? `Child of ${parent.name}` : "Organization root"}
        </p>
        <h2 className="mt-2 text-2xl font-semibold">
          {parent ? "Create child Site" : "Create Site"}
        </h2>
        <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
          A Site can contain child Sites and non-Site Places, but a Place can
          never contain a Site.
        </p>
      </header>
      <Field
        id="site-name"
        label="Site name"
        required
        error={fieldErrors.name}
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearMutationError();
            }}
            required
          />
        )}
      </Field>
      <LocationFields
        idPrefix="site-form-location"
        value={location}
        onChange={(value) => {
          setLocation(value);
          setLocationError("");
          setCountryError("");
          clearMutationError();
        }}
        coordinateError={locationError || locationFieldError}
        countryError={countryError || fieldErrors.country_code}
        addressError={fieldErrors.address}
        formattedAddress={address}
        onFormattedAddressChange={(value) => {
          setAddress(value);
          clearMutationError();
        }}
      />
      <Field
        id="site-description"
        label="Description"
        error={fieldErrors.description}
      >
        {(control) => (
          <textarea
            {...control}
            className={fieldControlClassName}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearMutationError();
            }}
            rows={3}
          />
        )}
      </Field>
      <Field
        id="site-use-case"
        label="Operating type"
        required
        error={fieldErrors.use_case}
        description="The Site owns its operating type. Its Places and child Sites inherit it."
      >
        {(control) => (
          <select
            {...control}
            className={fieldControlClassName}
            value={useCase}
            onChange={(event) => {
              setUseCase(event.target.value);
              clearMutationError();
            }}
            required
          >
            <option value="">Choose an operating type</option>
            {catalog.data?.use_cases.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
      </Field>
      <FormSection
        title="Site administrator"
        description="The administrator is onboarded as a User with Site management authority. This does not create a Place Party relationship."
      >
        <Field
          id="site-admin-email"
          label="Administrator email"
          required
          error={fieldErrors.admin_email}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={adminEmail}
              onChange={(event) => {
                setAdminEmail(event.target.value);
                clearMutationError();
              }}
              required
            />
          )}
        </Field>
        <Field
          id="site-admin-name"
          label="Administrator name"
          error={fieldErrors.admin_name}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              autoComplete="name"
              value={adminName}
              onChange={(event) => {
                setAdminName(event.target.value);
                clearMutationError();
              }}
            />
          )}
        </Field>
        <Field
          id="site-admin-phone"
          label="Phone number"
          error={fieldErrors.admin_phone}
        >
          {(control) => (
            <input
              {...control}
              className={fieldControlClassName}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={adminPhone}
              onChange={(event) => {
                setAdminPhone(event.target.value);
                clearMutationError();
              }}
            />
          )}
        </Field>
      </FormSection>
      {formError ? (
        <InlineAlert tone="danger" title="Site could not be created">
          {formError}
        </InlineAlert>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={
            mutation.isPending || !name.trim() || !adminEmail.trim() || !useCase
          }
        >
          {mutation.isPending ? "Creating…" : "Create Site"}
        </Button>
      </div>
    </form>
  );
}

export function SiteDetails({
  site,
  context,
  routeAction,
  allowed,
  basePath,
  onAddPlace,
  onSaved,
}: {
  site: SiteDetail;
  context: string;
  routeAction?: PlaceRoute["action"];
  allowed: (action: string) => boolean;
  basePath: string;
  onAddPlace: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(routeAction === "edit");
  const archive = useMutation({
    mutationFn: () => sitesApi.toggle(site.id, !site.is_active),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sites", context] });
      await onSaved(site.is_active ? "Site archived." : "Site activated.");
    },
  });
  const move = useMutation({
    mutationFn: (parentSiteId: string | null) =>
      sitesApi.move(site.id, parentSiteId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sites", context] });
      router.push(`${basePath}/${site.id}`);
    },
  });
  return (
    <>
      <div className="place-viewline">
        <div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => router.push(basePath)}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Sites
          </Button>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{site.name}</span>
        </div>
        <span className="place-view-hint">
          Organization / Site / {site.slug}
        </span>
      </div>
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <article className="space-y-5 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
          <header className="flex flex-col gap-3 border-b border-[var(--vms-line)] pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                Organization Site
              </p>
              <h2 className="mt-1 text-2xl font-semibold">{site.name}</h2>
              <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                {humanize(site.use_case)} · {site.address || "No address"}
              </p>
            </div>
            <Badge variant={site.is_active ? "success" : "neutral"}>
              {site.is_active ? "Active" : "Archived"}
            </Badge>
          </header>
          {editing ? (
            <EditSiteForm
              site={site}
              onCancel={() => setEditing(false)}
              onSaved={async () => {
                setEditing(false);
                await onSaved("Site details saved.");
              }}
            />
          ) : (
            <p className="max-w-3xl text-sm leading-6 text-[var(--vms-ink-muted)]">
              {site.description ||
                "Add a description to clarify this Site's operating purpose, boundaries and shared services."}
            </p>
          )}
        </article>
        <aside className="space-y-3">
          <Button asChild className="w-full" variant="outline">
            <Link
              href="/admin/site/configuration"
              onClick={() =>
                useAppStore
                  .getState()
                  .setSelectedSite({ id: site.id, name: site.name })
              }
            >
              <Settings2 className="h-4 w-4" aria-hidden="true" />
              Site configuration
            </Link>
          </Button>
          <Button asChild className="w-full" variant="outline">
            <Link
              href="/admin/managers"
              onClick={() =>
                useAppStore
                  .getState()
                  .setSelectedSite({ id: site.id, name: site.name })
              }
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Managers
            </Link>
          </Button>
          <Button asChild className="w-full" variant="outline">
            <Link
              href="/admin/contractors"
              onClick={() =>
                useAppStore
                  .getState()
                  .setSelectedSite({ id: site.id, name: site.name })
              }
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Contractors
            </Link>
          </Button>
          {allowed("update") && !editing ? (
            <Button className="w-full" onClick={() => setEditing(true)}>
              Edit Site
            </Button>
          ) : null}
          {allowed("move") ? (
            <MoveSiteControl
              site={site}
              onMove={(parentId) => move.mutate(parentId)}
              pending={move.isPending}
            />
          ) : null}
          {allowed("toggle_active") ? (
            <Button
              className="w-full"
              variant="outline"
              disabled={archive.isPending}
              onClick={() =>
                site.is_active
                  ? confirmAction({
                      title: `Archive ${site.name}?`,
                      description:
                        "This Site will leave the active register. Its existing records remain available.",
                      confirmLabel: "Archive Site",
                      onConfirm: () => archive.mutateAsync(),
                    })
                  : archive.mutate()
              }
            >
              {archive.isPending
                ? "Updating…"
                : site.is_active
                  ? "Archive Site"
                  : "Activate Site"}
            </Button>
          ) : null}
        </aside>
      </section>
      <section className="mt-5 grid gap-4 xl:grid-cols-2">
        <ChildSites
          sites={site.child_sites}
          basePath={basePath}
          canCreate={allowed("create")}
          parentId={site.id}
        />
        <Places
          site={site}
          onAddPlace={onAddPlace}
          canCreate={allowed("create")}
        />
      </section>
      {confirmationDialog}
    </>
  );
}

function EditSiteForm({
  site,
  onCancel,
  onSaved,
}: {
  site: Site;
  onCancel: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(site.name);
  const [address, setAddress] = useState(site.address);
  const [location, setLocation] = useState<LocationDraft>(() =>
    locationDraftFrom(site.location),
  );
  const [locationError, setLocationError] = useState("");
  const [countryError, setCountryError] = useState("");
  const [description, setDescription] = useState(site.description || "");
  const mutation = useMutation({
    mutationFn: () =>
      sitesApi.update(site.id, {
        name: name.trim(),
        ...locationRequestFields(location, address, site),
        description: description.trim() || null,
      }),
    onSuccess: onSaved,
  });
  const parsedError = mutation.isError ? parseApiError(mutation.error) : null;
  const fieldErrors = parsedError?.fieldErrors ?? {};
  const knownFields = [
    "name",
    "address",
    "location",
    "latitude",
    "longitude",
    "country_code",
    "description",
  ];
  const hasUnmappedError = Object.keys(fieldErrors).some(
    (field) => !knownFields.includes(field),
  );
  const formError =
    parsedError &&
    (Object.keys(fieldErrors).length === 0 || hasUnmappedError)
      ? parsedError.message
      : null;
  const locationFieldError =
    fieldErrors.location || fieldErrors.latitude || fieldErrors.longitude;
  function clearMutationError() {
    if (mutation.isError) mutation.reset();
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const locationRequest = buildLocationRequest(location, address, site);
        setLocationError(locationRequest.coordinateError ?? "");
        setCountryError(locationRequest.countryError ?? "");
        if (
          name.trim() &&
          !locationRequest.coordinateError &&
          !locationRequest.countryError
        )
          mutation.mutate();
      }}
      className="space-y-4"
    >
      <Field
        id="edit-site-name"
        label="Site name"
        required
        error={fieldErrors.name}
      >
        {(control) => (
          <input
            {...control}
            className={fieldControlClassName}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearMutationError();
            }}
          />
        )}
      </Field>
      <LocationFields
        idPrefix="edit-site-location"
        value={location}
        onChange={(value) => {
          setLocation(value);
          setLocationError("");
          setCountryError("");
          clearMutationError();
        }}
        coordinateError={locationError || locationFieldError}
        countryError={countryError || fieldErrors.country_code}
        addressError={fieldErrors.address}
        existingLocation={site.location}
        formattedAddress={address}
        onFormattedAddressChange={(value) => {
          setAddress(value);
          clearMutationError();
        }}
      />
      <Field
        id="edit-site-description"
        label="Description"
        error={fieldErrors.description}
      >
        {(control) => (
          <textarea
            {...control}
            className={fieldControlClassName}
            value={description}
            onChange={(event) => {
              setDescription(event.target.value);
              clearMutationError();
            }}
            rows={3}
          />
        )}
      </Field>
      {formError ? (
        <InlineAlert tone="danger" title="Site could not be saved">
          {formError}
        </InlineAlert>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={mutation.isPending || !name.trim()}>
          Save changes
        </Button>
      </div>
    </form>
  );
}

function MoveSiteControl({
  site,
  onMove,
  pending,
}: {
  site: SiteDetail;
  onMove: (parentId: string | null) => void;
  pending: boolean;
}) {
  const [parentId, setParentId] = useState(site.parent_site_id || "");
  const sites = useQuery({
    queryKey: ["site-move-options", site.id],
    queryFn: () => sitesApi.list({ page: 1, page_size: 100, is_active: true }),
  });
  const excluded = new Set([
    site.id,
    ...site.child_sites.map((child) => child.id),
  ]);
  const options = (sites.data?.items ?? []).filter(
    (candidate) => !excluded.has(candidate.id),
  );
  return (
    <label className="block space-y-2 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3 text-sm">
      <span className="font-semibold">Move within Site hierarchy</span>
      <select
        className={fieldControlClassName}
        value={parentId}
        onChange={(event) => setParentId(event.target.value)}
      >
        <option value="">Top level in organization</option>
        {options.map((candidate) => (
          <option key={candidate.id} value={candidate.id}>
            {candidate.name}
          </option>
        ))}
      </select>
      <Button
        className="w-full"
        variant="outline"
        disabled={pending || parentId === (site.parent_site_id || "")}
        onClick={() => onMove(parentId || null)}
      >
        Move Site
      </Button>
    </label>
  );
}

function ChildSites({
  sites,
  basePath,
  canCreate,
  parentId,
}: {
  sites: Site[];
  basePath: string;
  canCreate: boolean;
  parentId: string;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-semibold">Child Sites</h2>
        {canCreate ? (
          <Button asChild size="sm" variant="outline">
            <Link href={`${basePath}/new?parent=${parentId}`}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create child
            </Link>
          </Button>
        ) : null}
      </div>
      <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
        Only this Site's direct children appear here. Siblings and ancestors are
        never included in this workspace.
      </p>
      <div className="mt-4 divide-y divide-[var(--vms-line)]">
        {sites.length ? (
          sites.map((site) => (
            <Link
              key={site.id}
              href={`${basePath}/${site.id}`}
              className="flex min-h-12 items-center justify-between gap-3 py-2"
            >
              <span>
                <strong className="block text-sm">{site.name}</strong>
                <span className="text-xs text-[var(--vms-ink-muted)]">
                  {humanize(site.use_case)}
                </span>
              </span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          ))
        ) : (
          <p className="py-6 text-sm text-[var(--vms-ink-muted)]">
            This Site has no child Sites.
          </p>
        )}
      </div>
    </section>
  );
}

export function Places({
  site,
  onAddPlace,
  canCreate,
}: {
  site: SiteDetail;
  onAddPlace: () => void;
  canCreate: boolean;
}) {
  const columns: Column<Place>[] = [
    {
      key: "name",
      header: "Place",
      minWidth: 210,
      accessor: (place) => <strong>{place.name}</strong>,
      sortable: true,
    },
    {
      key: "kind",
      header: "Structure",
      minWidth: 140,
      accessor: (place) => placeKinds[place.kind] || place.kind,
    },
    {
      key: "address",
      header: "Location",
      minWidth: 220,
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
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Places in this Site</h2>
          <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
            Buildings, units, rooms and spaces owned by this exact Site.
          </p>
        </div>
        {canCreate ? (
          <Button size="sm" onClick={onAddPlace}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Place
          </Button>
        ) : null}
      </div>
      <div className="mt-4">
        <DataTable
          data={site.places}
          columns={columns}
          tableLabel={`${site.name} Places`}
          searchable
          emptyMessage="No Places have been created in this Site"
          mobileSummary={(place) => (
            <span>
              <strong className="block">{place.name}</strong>
              <span className="text-xs text-[var(--vms-ink-muted)]">
                {placeKinds[place.kind] || place.kind}
              </span>
            </span>
          )}
        />
      </div>
    </section>
  );
}
