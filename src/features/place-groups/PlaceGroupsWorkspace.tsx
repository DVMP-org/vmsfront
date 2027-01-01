"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Layers3, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Input } from "@/components/ui/Input";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { placesApi } from "@/features/places/api";
import { useSiteAccess } from "@/features/context/use-site-access";
import { useAppStore } from "@/store/app-store";
import { withSite } from "@/lib/site-context";
import { placeGroupsApi, type PlaceGroup } from "./api";

export function PlaceGroupsWorkspace() {
  const selectedSite = useAppStore((state) => state.selectedSite);
  const access = useSiteAccess();
  const client = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<PlaceGroup | null>(null);
  const canManage = access.allowed([
    "place_groups.create",
    "place_groups.update",
  ]);
  const canCreatePlaces = access.allowed("places.create");
  const groups = useQuery({
    queryKey: ["place-groups", selectedSite?.id],
    queryFn: placeGroupsApi.list,
    enabled: !!selectedSite?.id,
  });
  const places = useQuery({
    queryKey: ["place-group-places", selectedSite?.id],
    queryFn: () =>
      placesApi.list({
        page: 1,
        page_size: 100,
        is_active: true,
        site_id: selectedSite!.id,
      }),
    enabled: !!selectedSite?.id,
  });
  const hasActivePlaces = Boolean(places.data?.items.length);
  const noActivePlaces = places.isSuccess && !hasActivePlaces;
  const createPlaceHref = withSite("/admin/places", selectedSite?.id);
  const createPlaceAction = canCreatePlaces ? (
    <Button asChild size="sm" variant="outline">
      <Link href={createPlaceHref}>Create Place</Link>
    </Button>
  ) : undefined;
  const columns: Column<PlaceGroup>[] = [
    {
      key: "name",
      header: "Group",
      accessor: (group) => (
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)]">
            <Layers3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>
            <strong className="block">{group.name}</strong>
            <span className="block text-xs text-[var(--vms-ink-muted)]">
              {group.description || "No description"}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: "members",
      header: "Places",
      accessor: (group) => (
        <span className="text-sm">
          {group.places.map((place) => place.name).join(", ") || "No places"}
        </span>
      ),
    },
    {
      key: "count",
      header: "Members",
      accessor: (group) => (
        <span className="tabular-nums">{group.places.length}</span>
      ),
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      accessor: (group) => (
        <div className="flex justify-end gap-1">
          {canManage ? (
            <Button size="sm" variant="ghost" onClick={() => setEditing(group)}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </Button>
          ) : null}
          <Button size="sm" variant="outline" asChild>
            <Link href={`/admin/charges?group=${group.id}`}>Charges</Link>
          </Button>
        </div>
      ),
    },
  ];
  const close = () => {
    setCreateOpen(false);
    setEditing(null);
  };
  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Site / Units"
        title="Place groups"
        description="Group a logical subset of units and spaces for shared charges, policies and reporting."
        primaryAction={
          canManage && selectedSite && hasActivePlaces ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create group
            </Button>
          ) : undefined
        }
      />
      {places.isError ? (
        <InlineAlert
          tone="warning"
          title="The active Place list could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              isLoading={places.isFetching}
              onClick={() => void places.refetch()}
            >
              Retry Places
            </Button>
          }
        >
          Group creation is paused until the Site’s active Places can be
          confirmed. {parseApiError(places.error).message}
        </InlineAlert>
      ) : null}
      {noActivePlaces && (groups.data?.length ?? 0) > 0 ? (
        <InlineAlert
          tone="info"
          title="Place groups need an active Place"
          action={createPlaceAction}
        >
          Existing groups remain available. Create or activate a Place before
          adding another group.
          {!canCreatePlaces
            ? " Ask a Site administrator to create or activate one."
            : null}
        </InlineAlert>
      ) : null}
      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
        <DataTable
          data={groups.data ?? []}
          columns={columns}
          tableLabel="Place groups"
          searchPlaceholder="Search groups or member places"
          isLoading={groups.isPending || places.isPending}
          errorMessage={
            groups.isError ? parseApiError(groups.error).message : undefined
          }
          isStale={groups.isError && Boolean(groups.data)}
          isFetching={groups.isFetching}
          onRetry={() => groups.refetch()}
          emptyMessage={
            noActivePlaces
              ? canCreatePlaces
                ? "Create or activate a Place first. Groups organize Places for shared charges, policies and reporting."
                : "An active Place is required before a group can be created. Ask a Site administrator to create or activate one."
              : "No Place groups have been created for this Site yet."
          }
          emptyAction={noActivePlaces ? createPlaceAction : undefined}
          mobileSummary={(group) => (
            <div className="space-y-2">
              <strong>{group.name}</strong>
              <p className="text-xs text-[var(--vms-ink-muted)]">
                {group.places.length} places ·{" "}
                {group.places.map((place) => place.name).join(", ") ||
                  "No members"}
              </p>
              {canManage && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(group)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit{" "}
                  {group.name}
                </Button>
              )}
            </div>
          )}
        />
      </section>
      {(createOpen || editing) && (
        <PlaceGroupDrawer
          key={`${selectedSite?.id}:${editing?.id || "new"}`}
          open
          group={editing}
          siteId={selectedSite?.id || ""}
          places={places.data?.items ?? []}
          placesLoading={places.isPending}
          placesError={
            places.isError ? parseApiError(places.error).message : undefined
          }
          onRetryPlaces={() => void places.refetch()}
          onClose={close}
          onSaved={async () => {
            close();
            await client.invalidateQueries({ queryKey: ["place-groups"] });
            toast.success(
              editing ? "Place group updated." : "Place group created.",
            );
          }}
        />
      )}
    </main>
  );
}

function PlaceGroupDrawer({
  open,
  group,
  siteId,
  places,
  placesLoading,
  placesError,
  onRetryPlaces,
  onClose,
  onSaved,
}: {
  open: boolean;
  group: PlaceGroup | null;
  siteId: string;
  places: Array<{ id: string; name: string; kind: string }>;
  placesLoading: boolean;
  placesError?: string;
  onRetryPlaces: () => void;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(group?.name || "");
  const [description, setDescription] = useState(group?.description || "");
  const [selected, setSelected] = useState<string[]>(
    group?.places.map((place) => place.id) || [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const memberIds = useMemo(() => new Set(selected), [selected]);
  const save = useMutation({
    mutationFn: () =>
      group
        ? placeGroupsApi.update(group.id, {
            name: name.trim(),
            description: description.trim() || null,
            place_ids: selected,
          })
        : placeGroupsApi.create({
            site_id: siteId,
            name: name.trim(),
            description: description.trim() || null,
            place_ids: selected,
          }),
    onSuccess: onSaved,
  });
  const requestError = save.isError ? parseApiError(save.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        name: "place-group-name",
        description: "place-group-description",
        place_ids: "place-group-places",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function clearFieldError(fieldId: string) {
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    if (save.isError) save.reset();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (name.trim().length < 2) {
      next["place-group-name"] = "Enter a group name.";
    }
    if (!selected.length) {
      next["place-group-places"] = "Select at least one Place.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }
  return (
    <FormDrawer
      isOpen={open}
      onClose={onClose}
      onSubmit={submit}
      title={group ? `Edit ${group.name}` : "Create Place group"}
      description="Use groups to assign a charge or policy to a logical subset of Places."
      submitLabel={group ? "Save group" : "Create group"}
      isSubmitting={save.isPending}
      canSubmit={!placesLoading && !placesError}
      error={requestErrorAlert}
      size="lg"
    >
      <div className="space-y-4">
        <FormErrorSummary errors={fieldErrors} />
        <Input
          id="place-group-name"
          label="Group name"
          showAsterisk
          required
          error={fieldErrors["place-group-name"]}
          icon={Layers3}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            clearFieldError("place-group-name");
          }}
        />
        <Field
          id="place-group-description"
          label="Description"
          error={fieldErrors["place-group-description"]}
        >
          {(control) => (
            <textarea
              {...control}
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                clearFieldError("place-group-description");
              }}
              className={`${fieldControlClassName} min-h-24 py-2`}
            />
          )}
        </Field>
        <fieldset
          id="place-group-places"
          tabIndex={-1}
          aria-invalid={fieldErrors["place-group-places"] ? true : undefined}
          aria-describedby={
            fieldErrors["place-group-places"]
              ? "place-group-places-error"
              : undefined
          }
          aria-errormessage={
            fieldErrors["place-group-places"]
              ? "place-group-places-error"
              : undefined
          }
          className="rounded-[var(--vms-radius-control)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
        >
          <legend className="text-sm font-semibold">
            Places in this group
          </legend>
          <ErrorMessage
            id="place-group-places-error"
            error={fieldErrors["place-group-places"]}
            className="mt-1"
          />
          <div className="mt-2 max-h-72 divide-y divide-[var(--vms-line)] overflow-y-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)]">
            {placesLoading ? (
              <p
                role="status"
                className="p-3 text-sm text-[var(--vms-ink-muted)]"
              >
                Loading places…
              </p>
            ) : placesError ? (
              <div role="alert" className="p-3 text-sm">
                <p>{placesError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={onRetryPlaces}
                >
                  Retry places
                </Button>
              </div>
            ) : places.length === 0 ? (
              <p className="p-3 text-sm text-[var(--vms-ink-muted)]">
                No active places available.
              </p>
            ) : (
              places.map((place) => (
                <div
                  key={place.id}
                  className="px-3 hover:bg-[var(--vms-surface-subtle)]"
                >
                  <Checkbox
                    aria-invalid={
                      fieldErrors["place-group-places"] ? true : undefined
                    }
                    aria-describedby={
                      fieldErrors["place-group-places"]
                        ? "place-group-places-error"
                        : undefined
                    }
                    aria-errormessage={
                      fieldErrors["place-group-places"]
                        ? "place-group-places-error"
                        : undefined
                    }
                    checked={memberIds.has(place.id)}
                    onChange={(event) => {
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, place.id]
                          : current.filter((id) => id !== place.id),
                      );
                      clearFieldError("place-group-places");
                    }}
                    label={
                      <span className="flex items-center gap-3">
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          <strong className="block text-sm">
                            {place.name}
                          </strong>
                          <span className="text-xs capitalize text-[var(--vms-ink-muted)]">
                            {place.kind}
                          </span>
                        </span>
                      </span>
                    }
                  />
                </div>
              ))
            )}
          </div>
        </fieldset>
        {group ? (
          <div className="border-t border-[var(--vms-line)] pt-4">
            <AttachmentManager
              entityType="place_group"
              entityId={group.id}
              category="gallery"
              variant="gallery"
              title="Group images"
              description="Images shown for this group, such as a room category photo."
            />
          </div>
        ) : null}
      </div>
    </FormDrawer>
  );
}
