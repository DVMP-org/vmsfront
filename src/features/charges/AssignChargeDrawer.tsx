"use client";

import { type QueryContext } from "@/lib/query-keys";
import type { FormEvent } from "react";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, MapPin, Search, X } from "lucide-react";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { loadFacets } from "@/components/facets/client";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { FormSection } from "@/components/ui/form/FormSection";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { formatMoneyWithCode } from "@/lib/currency";
import { placeGroupsApi, type PlaceGroup } from "@/features/place-groups/api";
import { chargesApi, type AssignTargetsResult } from "./api";
import { recurrenceLabel } from "./chargeWorkspaceUtils";

export function AssignCharge({
  id,
  contextKey,
  open,
  onClose,
  onAssigned,
}: {
  id: string;
  contextKey: QueryContext;
  open: boolean;
  onClose: () => void;
  onAssigned: (result: AssignTargetsResult) => void;
}) {
  const [places, setPlaces] = useState<FacetItem[]>([]);
  const [placeGroup, setPlaceGroup] = useState<PlaceGroup | null>(null);
  const [party, setParty] = useState<FacetItem | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const definition = useQuery({
    queryKey: ["charges", contextKey, "definition", id],
    queryFn: () => chargesApi.definition(id),
    enabled: open,
  });
  const groups = useQuery({
    queryKey: ["place-groups", contextKey],
    queryFn: placeGroupsApi.list,
    enabled: open,
  });
  const mutation = useMutation({
    mutationFn: () =>
      chargesApi.assignTargets({
        charge_definition_id: id,
        target_place_ids: places.map((item) => item.value),
        ...(placeGroup ? { place_group_id: placeGroup.id } : {}),
        ...(party ? { responsible_party_id: party.value } : {}),
      }),
    onSuccess: onAssigned,
  });
  const FIELD_IDS = {
    target_place_ids: "charge-target",
    place_group_id: "charge-place-group",
    responsible_party_id: "charge-responsible",
  } as const;
  const requestError = mutation.isError
    ? parseApiError(mutation.error)
    : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, FIELD_IDS)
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
    if (mutation.isError) mutation.reset();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!places.length && !placeGroup) {
      nextErrors["charge-target"] =
        "Choose at least one Place or a Place group.";
    }
    setErrors(nextErrors);
    if (!Object.keys(nextErrors).length) mutation.mutate();
  }

  return (
    <FormDrawer
      isOpen={open}
      onClose={onClose}
      size="lg"
      title={`Assign ${definition.data?.name || "charge"}`}
      description="Pick every Place that should start carrying this charge. A Place group is added to the same selection."
      onSubmit={submit}
      submitLabel="Assign charge"
      isSubmitting={mutation.isPending}
      canSubmit={places.length > 0 || !!placeGroup}
      error={requestErrorAlert}
      footerNote={
        definition.data
          ? `${formatMoneyWithCode(definition.data.amount, definition.data.currency)} · ${recurrenceLabel(definition.data.recurrence)} · schedules open automatically`
          : "Schedules open automatically for every target Place."
      }
    >
      <FormErrorSummary errors={fieldErrors} />
      <FormSection
        title="Places"
        description="Search and add as many Places as you need. Selected Places are charged individually."
      >
        <PlaceTargetPicker
          contextKey={contextKey}
          selected={places}
          onChange={(next) => {
            setPlaces(next);
            clearFieldError("charge-target");
          }}
          error={fieldErrors["charge-target"]}
        />
      </FormSection>
      <FormSection
        title="Place group"
        description="Optional. Every Place in the group joins the selection when you assign."
      >
        <Field
          id="charge-place-group"
          label="Place group"
          error={fieldErrors["charge-place-group"]}
        >
          {(control) => (
            <select
              {...control}
              value={placeGroup?.id || ""}
              onChange={(event) => {
                setPlaceGroup(
                  groups.data?.find(
                    (group) => group.id === event.target.value,
                  ) || null,
                );
                clearFieldError("charge-place-group");
              }}
              className={fieldControlClassName}
            >
              <option value="">No group</option>
              {(groups.data ?? []).map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} · {group.places.length} Places
                </option>
              ))}
            </select>
          )}
        </Field>
      </FormSection>
      <FormSection
        title="Responsibility"
        description="Leave this empty to let any Party at the Place pay the fee."
      >
        <FacetPicker
          facet="parties"
          label="Responsible person or organization (optional)"
          value={party}
          onChange={(next) => {
            setParty(next);
            clearFieldError("charge-responsible");
          }}
          contextKey={contextKey}
          placeId={places.length === 1 ? places[0].value : undefined}
          description={
            places.length === 1
              ? "Scoped to Parties linked to the selected Place."
              : "Nobody named means every Party at each Place can pay."
          }
          error={fieldErrors["charge-responsible"]}
        />
      </FormSection>
    </FormDrawer>
  );
}

function PlaceTargetPicker({
  contextKey,
  selected,
  onChange,
  error,
}: {
  contextKey: QueryContext;
  selected: FacetItem[];
  onChange: (items: FacetItem[]) => void;
  error?: string;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(true);
  const query = useQuery({
    queryKey: ["facets", contextKey, "places", "assign", search],
    queryFn: ({ signal }) =>
      loadFacets("places", { filters: { is_active: true }, search, signal }),
    staleTime: 0,
  });
  const selectedIds = new Set(selected.map((item) => item.value));
  function toggle(item: FacetItem) {
    onChange(
      selectedIds.has(item.value)
        ? selected.filter((entry) => entry.value !== item.value)
        : [...selected, item],
    );
  }

  return (
    <div className="space-y-3">
      {selected.length ? (
        <ul className="flex flex-wrap gap-2">
          {selected.map((item) => (
            <li key={item.value}>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] py-1 pl-2.5 pr-1.5 text-xs font-medium">
                <MapPin
                  className="h-3.5 w-3.5 text-[var(--vms-action)]"
                  aria-hidden="true"
                />
                {item.label}
                <button
                  type="button"
                  onClick={() => toggle(item)}
                  aria-label={`Remove ${item.label}`}
                  className="grid h-5 w-5 place-items-center rounded-full text-[var(--vms-ink-muted)] hover:bg-[var(--vms-line)] hover:text-[var(--vms-ink)]"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-[var(--vms-ink-muted)]">
          No Places selected yet.
        </p>
      )}
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--vms-ink-muted)]"
          aria-hidden="true"
        />
        <input
          id="charge-target"
          type="search"
          value={search}
          aria-label="Search Places"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "charge-target-error" : undefined}
          aria-errormessage={error ? "charge-target-error" : undefined}
          placeholder="Search Places"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpen(true);
          }}
          className={`${fieldControlClassName} pl-9`}
        />
      </div>
      {open ? (
        <div className="max-h-64 overflow-y-auto rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
          {query.isPending ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-ink-muted)]">
              Loading Places…
            </p>
          ) : query.isError ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-danger)]">
              {parseApiError(query.error).message}
            </p>
          ) : !query.data.items.length ? (
            <p className="px-3 py-3 text-xs text-[var(--vms-ink-muted)]">
              No Places match that search.
            </p>
          ) : (
            <ul
              role="listbox"
              aria-multiselectable="true"
              aria-label="Places"
              className="divide-y divide-[var(--vms-line)]"
            >
              {query.data.items.map((item) => {
                const isSelected = selectedIds.has(item.value);
                return (
                  <li key={item.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={item.disabled}
                      onClick={() => toggle(item)}
                      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-[var(--vms-surface-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {item.label}
                        </span>
                        {item.description ? (
                          <span className="mt-0.5 block truncate text-xs text-[var(--vms-ink-muted)]">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      {isSelected ? (
                        <Check
                          className="h-4 w-4 shrink-0 text-[var(--vms-action)]"
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
      <ErrorMessage id="charge-target-error" error={error} />
    </div>
  );
}
