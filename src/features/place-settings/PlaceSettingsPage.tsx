"use client";

import { useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormDrawer } from "@/components/ui/form/FormDrawer";
import { FormSection } from "@/components/ui/form/FormSection";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { usePlaceWorkspace } from "@/features/place-workspace/PlaceWorkspaceShell";
import { roleLabel } from "@/features/workspaces/catalog";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import {
  type HouseholdMember,
  type PlacePreferences,
  type SettingsTab,
} from "./api";
import { HouseholdAccessCard } from "./components/HouseholdAccessCard";
import { NotificationPreferencesCard } from "./components/NotificationPreferencesCard";
import { PrivacyPreferencesCard } from "./components/PrivacyPreferencesCard";
import { SitePolicyNotice } from "./components/SitePolicyNotice";
import { SettingsSaveBar } from "./components/SettingsSaveBar";
import { VisitorPreferencesCard } from "./components/VisitorPreferencesCard";
import {
  useAddHouseholdMember,
  useHouseholdMembers,
  usePlacePreferences,
  useRemoveHouseholdMember,
  useSavePlacePreferences,
} from "./queries";

const tabs: Array<{ value: SettingsTab; label: string }> = [
  { value: "notifications", label: "Notifications" },
  { value: "visitors", label: "Visitor preferences" },
  { value: "household", label: "Household access" },
  { value: "privacy", label: "Privacy" },
];

/**
 * Place settings page.
 *
 * The page composes cards and owns only view state: data comes from the query
 * layer (`./queries`) and each card is a first-order component with its own
 * file, so a card can be reused or reordered without touching the others.
 */
export function PlaceSettingsPage() {
  const { place, is_place_admin } = usePlaceWorkspace();
  const [tab, setTab] = useState<SettingsTab>("notifications");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [draft, setDraft] = useState<PlacePreferences | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [pendingRemoval, setPendingRemoval] = useState<HouseholdMember | null>(
    null,
  );

  const preferences = usePlacePreferences(place.id);
  const savePreferences = useSavePlacePreferences(place.id);
  const members = useHouseholdMembers(place.id, {
    enabled: tab === "household" || tab === "notifications",
  });

  const current = draft ?? preferences.data ?? null;
  const dirty = useMemo(() => {
    if (!draft || !preferences.data) return false;
    return JSON.stringify(draft) !== JSON.stringify(preferences.data);
  }, [draft, preferences.data]);

  const update = (patch: Partial<PlacePreferences>) => {
    setDraft({ ...(current ?? {}), ...patch } as PlacePreferences);
  };

  const remove = (member: HouseholdMember) => setPendingRemoval(member);

  const siteLabel = place.site_name?.trim() || place.name;
  const preferencesError = preferences.isError
    ? parseApiError(preferences.error).message
    : null;

  return (
    <div className="space-y-4">
      <nav aria-label="Place settings">
        <div
          role="tablist"
          aria-label="Sections"
          className="grid grid-cols-2 gap-x-2 border-b border-[var(--vms-line)] sm:flex sm:gap-5"
        >
          {tabs.map((item) => {
            const active = tab === item.value;
            const index = tabs.indexOf(item);
            return (
              <button
                key={item.value}
                ref={(element) => {
                  tabRefs.current[index] = element;
                }}
                type="button"
                id={`place-settings-tab-${item.value}`}
                role="tab"
                aria-selected={active}
                aria-controls={`place-settings-panel-${item.value}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(item.value)}
                onKeyDown={(event) => {
                  let nextIndex = index;
                  if (event.key === "ArrowRight") {
                    nextIndex = (index + 1) % tabs.length;
                  } else if (event.key === "ArrowLeft") {
                    nextIndex = (index - 1 + tabs.length) % tabs.length;
                  } else if (event.key === "Home") {
                    nextIndex = 0;
                  } else if (event.key === "End") {
                    nextIndex = tabs.length - 1;
                  } else {
                    return;
                  }
                  event.preventDefault();
                  const nextTab = tabs[nextIndex];
                  setTab(nextTab.value);
                  tabRefs.current[nextIndex]?.focus();
                }}
                className={cn(
                  "relative -mb-px flex min-h-11 w-full items-center justify-start whitespace-normal border-b-2 px-2 py-2 text-left text-sm font-semibold leading-5 transition-colors sm:w-auto sm:whitespace-nowrap sm:px-1",
                  active
                    ? "border-[var(--vms-coral)] text-[var(--vms-ink)]"
                    : "border-transparent text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
                )}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {savePreferences.isSuccess && !dirty ? (
        <p role="status" className="text-xs text-[var(--vms-success)]">
          Preferences saved.
        </p>
      ) : null}

      {preferences.isError ? (
        <InlineAlert
          tone="danger"
          title={
            preferences.data
              ? "Preferences could not be refreshed"
              : "Preferences could not be loaded"
          }
          action={
            <Button
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => void preferences.refetch()}
              isLoading={preferences.isFetching}
            >
              Retry
            </Button>
          }
        >
          {preferencesError}
          {preferences.data
            ? " Your current preferences remain available."
            : null}
        </InlineAlert>
      ) : null}

      {savePreferences.isError ? (
        <InlineAlert tone="danger" title="Preferences were not saved">
          {parseApiError(savePreferences.error).message}
        </InlineAlert>
      ) : null}

      {tabs
        .filter((item) => item.value !== tab)
        .map((item) => (
          <div
            key={item.value}
            role="tabpanel"
            id={`place-settings-panel-${item.value}`}
            aria-labelledby={`place-settings-tab-${item.value}`}
            hidden
          />
        ))}
      <div
        role="tabpanel"
        id={`place-settings-panel-${tab}`}
        aria-labelledby={`place-settings-tab-${tab}`}
        tabIndex={0}
        className="outline-none focus-visible:rounded-[var(--vms-radius-surface)] focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        {preferences.isPending && !current ? (
          <div
            className="grid gap-4 xl:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)]"
            role="status"
            aria-label="Loading Place settings"
          >
            <div className="space-y-4">
              <Skeleton className="h-56 w-full" />
              <Skeleton className="h-36 w-full" />
            </div>
            <Skeleton className="h-80 w-full" />
          </div>
        ) : !current ? null : (
          <>
            {tab === "notifications" ? (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] xl:items-start">
                <div className="space-y-4">
                  <NotificationPreferencesCard />
                  <VisitorPreferencesCard
                    preferences={current}
                    siteName={siteLabel}
                    onChange={update}
                  />
                </div>
                <div className="space-y-4">
                  <HouseholdAccessCard
                    members={members.data ?? []}
                    isLoading={members.isPending}
                    error={
                      members.isError
                        ? parseApiError(members.error).message
                        : null
                    }
                    isStale={members.isError && !!members.data}
                    onRetry={() => void members.refetch()}
                    isRetrying={members.isFetching}
                    canManage={is_place_admin}
                    onAdd={() => setAddOpen(true)}
                    onRemove={remove}
                  />
                  <SitePolicyNotice siteName={siteLabel} />
                </div>
              </div>
            ) : null}

            {tab === "visitors" ? (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] xl:items-start">
                <VisitorPreferencesCard
                  preferences={current}
                  siteName={siteLabel}
                  onChange={update}
                />
                <SitePolicyNotice siteName={siteLabel} />
              </div>
            ) : null}

            {tab === "household" ? (
              <HouseholdAccessCard
                members={members.data ?? []}
                isLoading={members.isPending}
                error={
                  members.isError ? parseApiError(members.error).message : null
                }
                isStale={members.isError && !!members.data}
                onRetry={() => void members.refetch()}
                isRetrying={members.isFetching}
                canManage={is_place_admin}
                onAdd={() => setAddOpen(true)}
                onRemove={remove}
              />
            ) : null}

            {tab === "privacy" ? (
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.18fr)_minmax(0,1fr)] xl:items-start">
                <PrivacyPreferencesCard
                  preferences={current}
                  onChange={update}
                />
                <SitePolicyNotice siteName={siteLabel} />
              </div>
            ) : null}
          </>
        )}
      </div>

      {dirty ? (
        <SettingsSaveBar
          isSaving={savePreferences.isPending}
          onDiscard={() => setDraft(null)}
          onSave={() => {
            if (current) {
              savePreferences.mutate(current, {
                onSuccess: () => setDraft(null),
              });
            }
          }}
        />
      ) : null}

      {addOpen ? (
        <AddMemberDrawer
          placeId={place.id}
          placeLabel={place.name}
          onClose={() => setAddOpen(false)}
        />
      ) : null}

      {pendingRemoval ? (
        <RemoveMemberDialog
          member={pendingRemoval}
          onClose={() => setPendingRemoval(null)}
        />
      ) : null}
    </div>
  );
}

/** Kept beside the page so the drawer and dialog stay single-purpose. */
function AddMemberDrawer({
  placeId,
  placeLabel,
  onClose,
}: {
  placeId: string;
  placeLabel: string;
  onClose: () => void;
}) {
  const [values, setValues] = useState({
    display_name: "",
    email: "",
    role: "household_member",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const add = useAddHouseholdMember(placeId);
  const requestError = add.isError ? parseApiError(add.error) : null;
  const mappedRequestErrors = requestError
    ? mapApiFieldErrors(requestError.fieldErrors, {
        display_name: "member-name",
        email: "member-email",
        role: "member-role",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const fieldErrors = { ...mappedRequestErrors.errors, ...errors };
  const requestErrorAlert =
    requestError &&
    (mappedRequestErrors.hasUnmappedErrors ||
      !Object.keys(mappedRequestErrors.errors).length)
      ? requestError.message
      : null;

  function update<Key extends keyof typeof values>(
    key: Key,
    value: (typeof values)[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    if (add.isError) add.reset();
    const fieldId =
      key === "display_name"
        ? "member-name"
        : key === "email"
          ? "member-email"
          : "member-role";
    setErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (add.isError) add.reset();
    const next: Record<string, string> = {};
    if (values.display_name.trim().length < 2) {
      next["member-name"] = "Enter the person's full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      next["member-email"] = "Enter a valid email address.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    add.mutate(
      {
        ...values,
        display_name: values.display_name.trim(),
        email: values.email.trim(),
      },
      { onSuccess: onClose },
    );
  }

  return (
    <FormDrawer
      isOpen
      onClose={() => (add.isPending ? undefined : onClose())}
      title="Add household member"
      description={`Create a Place relationship at ${placeLabel}. Place relationships never grant Site administration.`}
      onSubmit={submit}
      submitLabel="Add member"
      isSubmitting={add.isPending}
      error={requestErrorAlert}
      footerNote="The person receives an invitation to join this Place."
    >
      <FormErrorSummary errors={fieldErrors} />
      <FormSection
        title="Person"
        description="We use the email to link their account."
      >
        <Field
          id="member-name"
          label="Full name"
          required
          error={fieldErrors["member-name"]}
        >
          {(control) => (
            <input
              {...control}
              autoComplete="name"
              className={fieldControlClassName}
              value={values.display_name}
              onChange={(event) => update("display_name", event.target.value)}
            />
          )}
        </Field>
        <Field
          id="member-email"
          label="Email"
          required
          error={fieldErrors["member-email"]}
        >
          {(control) => (
            <input
              {...control}
              type="email"
              inputMode="email"
              autoComplete="email"
              className={fieldControlClassName}
              value={values.email}
              onChange={(event) => update("email", event.target.value)}
            />
          )}
        </Field>
      </FormSection>
      <FormSection
        title="Relationship"
        description="Determines which workspace pages the person can open."
      >
        <Field
          id="member-role"
          label="Relationship"
          required
          error={fieldErrors["member-role"]}
        >
          {(control) => (
            <select
              {...control}
              className={fieldControlClassName}
              value={values.role}
              onChange={(event) => update("role", event.target.value)}
            >
              {[
                "household_member",
                "resident",
                "tenant",
                "owner",
                "employee",
                "guest",
              ].map((role) => (
                <option key={role} value={role}>
                  {roleLabel(role)}
                </option>
              ))}
            </select>
          )}
        </Field>
      </FormSection>
    </FormDrawer>
  );
}

function RemoveMemberDialog({
  member,
  onClose,
}: {
  member: HouseholdMember;
  onClose: () => void;
}) {
  const { place } = usePlaceWorkspace();
  const removeMember = useRemoveHouseholdMember(place.id);

  return (
    <Modal
      isOpen
      onClose={() => (removeMember.isPending ? undefined : onClose())}
      title="Remove household access?"
      description="The person's active relationship to this Place will end."
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm text-[var(--vms-ink)]">
          {member.party?.display_name ?? "This person"} will lose access to{" "}
          {place.name}.
        </p>
        {removeMember.isError ? (
          <p role="alert" className="text-sm text-[var(--vms-danger)]">
            {parseApiError(removeMember.error).message}
          </p>
        ) : null}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={removeMember.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="min-h-11"
            isLoading={removeMember.isPending}
            onClick={() =>
              removeMember.mutate(member.id, { onSuccess: onClose })
            }
          >
            Remove access
          </Button>
        </div>
      </div>
    </Modal>
  );
}
