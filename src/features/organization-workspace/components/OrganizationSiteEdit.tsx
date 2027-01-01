"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { ErrorMessage } from "@/components/ui/form/ErrorMessage";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormSection } from "@/components/ui/form/FormSection";
import { OrganizationAdminHeader } from "@/features/organization-admin/OrganizationAdminHeader";
import { AttachmentManager } from "@/features/files/components/AttachmentManager";
import type { UseCase } from "@/features/context/api";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { parseApiError } from "@/lib/error-utils";
import { cn } from "@/lib/utils";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { hasAdminPermission } from "@/lib/permissions";

import type {
  OrganizationSite,
  OrganizationSiteNotificationSettings,
} from "../api";
import { operatingTypeLabels, timezoneOptions } from "../lib";
import { LocationFields } from "@/features/location/LocationFields";
import {
  buildManualLocation,
  locationDraftFrom,
  locationRequestFields,
  type LocationDraft,
} from "@/features/location/location";
import {
  useOrganizationSites,
  useOrganizationSite,
  useUpdateOrganizationSite,
} from "../queries";
import { SectionHeading, SurfaceCard } from "./organization-ui";

interface Draft {
  name: string;
  useCase: UseCase | "";
  address: string;
  location: LocationDraft;
  description: string;
  timezone: string;
  notifications: OrganizationSiteNotificationSettings;
}

const notificationOptions: {
  key: keyof OrganizationSiteNotificationSettings;
  label: string;
}[] = [
  { key: "maintenance_updates", label: "Maintenance updates" },
  { key: "resident_announcements", label: "Resident announcements" },
  { key: "emergency_alerts", label: "Emergency alerts" },
  { key: "visitor_arrivals", label: "Visitor arrivals" },
  { key: "weekly_operations_summary", label: "Weekly operations summary" },
];

function draftFrom(site: OrganizationSite): Draft {
  return {
    name: site.name,
    useCase: site.use_case,
    address: site.address,
    location: locationDraftFrom(site.location),
    description: site.description ?? "",
    timezone: site.timezone,
    notifications: { ...site.notification_settings },
  };
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "flex min-h-11 w-full items-center justify-between gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 text-left text-sm text-[var(--vms-ink)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
        checked ? "bg-[var(--vms-surface-subtle)]" : "bg-[var(--vms-surface)]",
      )}
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors",
          checked
            ? "border-[var(--vms-success)] bg-[var(--vms-success)]"
            : "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]",
        )}
      >
        <span
          className={cn(
            "absolute h-4 w-4 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5" : "translate-x-1",
          )}
        />
      </span>
    </button>
  );
}

export function OrganizationSiteEdit({ siteId }: { siteId: string }) {
  const router = useRouter();
  const { organization } = useCurrentOrganization();
  const slug = organization?.slug ?? null;
  const detail = useOrganizationSite(slug, siteId);
  const portfolio = useOrganizationSites(slug);
  const profile = useAdminProfile();
  const update = useUpdateOrganizationSite(slug);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [nameError, setNameError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [countryError, setCountryError] = useState("");
  const timezones = useMemo(() => timezoneOptions(), []);
  const original = useMemo(
    () => (detail.data ? draftFrom(detail.data) : null),
    [detail.data],
  );

  useEffect(() => {
    if (original && !draft) {
      setDraft(original);
    }
  }, [original, draft]);

  const isDirty = Boolean(
    draft && original && JSON.stringify(draft) !== JSON.stringify(original),
  );

  function patchDraft(patch: Partial<Draft>) {
    if (update.isError) update.reset();
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  const canUpdate =
    profile.isSuccess &&
    !profile.isError &&
    hasAdminPermission(profile.data, "places.update");

  if (detail.isPending) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading Site</span>
        <div className="h-9 w-72 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
        <div className="h-64 animate-pulse motion-reduce:animate-none rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]" />
      </div>
    );
  }

  if ((detail.isError && !detail.data) || !detail.data || !draft) {
    return (
      <div className="space-y-4">
        <OrganizationAdminHeader
          eyebrow="Portfolio"
          title="Site unavailable"
          description="This Site could not be loaded for the current organization."
          backHref="/organization/sites"
          backLabel="Back to Sites"
        />
        <InlineAlert
          tone="danger"
          title="Site could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => detail.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(detail.error).message}
        </InlineAlert>
      </div>
    );
  }

  const site = detail.data;
  const currentParent = site.parent_site_id
    ? (portfolio.data?.find((item) => item.id === site.parent_site_id) ?? null)
    : null;
  const parentDescription = currentParent
    ? ` under ${currentParent.name}`
    : site.parent_site_id
      ? " under its parent Site"
      : " at the organization root";

  function setNotification(
    key: keyof OrganizationSiteNotificationSettings,
    value: boolean,
  ) {
    patchDraft({
      notifications: { ...draft!.notifications, [key]: value },
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !isDirty) return;
    if (update.isError) update.reset();
    const name = draft.name.trim();
    if (name.length < 2) {
      setNameError("Enter a Site name with at least 2 characters.");
      return;
    }
    setNameError("");
    const locationResult = buildManualLocation(draft.location);
    if (locationResult.coordinateError || locationResult.countryError) {
      setLocationError(locationResult.coordinateError ?? "");
      setCountryError(locationResult.countryError ?? "");
      return;
    }
    setLocationError("");
    setCountryError("");
    update.mutate(
      {
        siteId: site.id,
        input: {
          name,
          use_case: draft.useCase || undefined,
          ...locationRequestFields(draft.location, draft.address, site),
          description: draft.description.trim() || null,
          timezone: draft.timezone,
          notification_settings: draft.notifications,
        },
      },
      {
        onSuccess: () => {
          router.push(`/organization/sites/${site.id}`);
        },
      },
    );
  }

  if (!canUpdate) {
    return (
      <div className="space-y-4">
        <OrganizationAdminHeader
          eyebrow="Portfolio"
          title={`Edit ${site.name}`}
          description="Organization Site metadata."
          backHref={`/organization/sites/${site.id}`}
          backLabel="Back to Site"
        />
        <InlineAlert tone="warning" title="Editing unavailable">
          Your current role cannot update organization Sites.
        </InlineAlert>
      </div>
    );
  }

  const parsedUpdateError = update.isError
    ? parseApiError(update.error)
    : null;
  const updateFieldErrors = parsedUpdateError?.fieldErrors ?? {};
  const knownSiteFields = [
    "name",
    "use_case",
    "address",
    "location",
    "latitude",
    "longitude",
    "country_code",
    "description",
    "timezone",
    "notification_settings",
  ];
  const hasUnmappedUpdateError = Object.keys(updateFieldErrors).some(
    (field) =>
      !knownSiteFields.includes(field) &&
      !field.startsWith("notification_settings."),
  );
  const serverError =
    parsedUpdateError &&
    (Object.keys(updateFieldErrors).length === 0 ||
      hasUnmappedUpdateError)
      ? parsedUpdateError.message
      : null;
  const notificationError = Object.entries(updateFieldErrors).find(
    ([field]) =>
      field === "notification_settings" ||
      field.startsWith("notification_settings."),
  )?.[1];
  const locationFieldError =
    updateFieldErrors.location ||
    updateFieldErrors.latitude ||
    updateFieldErrors.longitude;

  return (
    <div className="space-y-5">
      <OrganizationAdminHeader
        eyebrow="Portfolio"
        title={`Edit ${site.name}`}
        description={`Update the portfolio metadata for this Site${parentDescription}.`}
        backHref={`/organization/sites/${site.id}`}
        backLabel="Back to Site"
      />

      {detail.isError ? (
        <InlineAlert
          tone="warning"
          title="Site details may be out of date"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => void detail.refetch()}
              isLoading={detail.isFetching}
            >
              Retry
            </Button>
          }
        >
          The latest refresh failed. Your loaded Site details and unsaved edits
          remain available.
        </InlineAlert>
      ) : null}

      {portfolio.isError ? (
        <InlineAlert
          tone={portfolio.data ? "warning" : "info"}
          title={
            portfolio.data
              ? "Parent Site details could not be refreshed"
              : "Parent Site name is unavailable"
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              isLoading={portfolio.isFetching}
              onClick={() => void portfolio.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(portfolio.error).message}{" "}
          {portfolio.data
            ? "The saved Site and your current edits remain available."
            : "This does not block editing Site details."}
        </InlineAlert>
      ) : null}

      <form onSubmit={submit} noValidate className="space-y-5">
        <SurfaceCard>
          <SectionHeading
            title="Site identity"
            description="The name, operating type and address shown across the organization."
          />
          <div className="space-y-5 px-4 py-4 sm:px-5">
            {serverError ? (
              <InlineAlert tone="danger" title="Site could not be updated">
                {serverError}
              </InlineAlert>
            ) : null}
            <FormSection
              title="Profile"
              description="These values describe the operating boundary."
            >
              <Field
                id="site-name"
                label="Site name"
                required
                error={nameError || updateFieldErrors.name}
              >
                {(control) => (
                  <input
                    {...control}
                    type="text"
                    value={draft.name}
                    maxLength={255}
                    onChange={(event) => {
                      patchDraft({ name: event.target.value });
                      setNameError("");
                    }}
                    className={fieldControlClassName}
                  />
                )}
              </Field>
              <Field
                id="site-use-case"
                label="Operating type"
                description="Operating type is fixed when a Site is created."
                error={updateFieldErrors.use_case}
              >
                {(control) => (
                  <select
                    {...control}
                    value={draft.useCase}
                    disabled
                    className={fieldControlClassName}
                  >
                    {(
                      Object.entries(operatingTypeLabels) as [UseCase, string][]
                    ).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <LocationFields
                idPrefix="site-location"
                value={draft.location}
                onChange={(location) => {
                  patchDraft({ location });
                  setLocationError("");
                  setCountryError("");
                }}
                coordinateError={locationError || locationFieldError}
                countryError={countryError || updateFieldErrors.country_code}
                addressError={updateFieldErrors.address}
                formattedAddress={draft.address}
                onFormattedAddressChange={(address) => patchDraft({ address })}
              />
              <Field
                id="site-description"
                label="Description"
                error={updateFieldErrors.description}
              >
                {(control) => (
                  <textarea
                    {...control}
                    value={draft.description}
                    maxLength={255}
                    rows={3}
                    onChange={(event) =>
                      patchDraft({ description: event.target.value })
                    }
                    className={fieldControlClassName}
                  />
                )}
              </Field>
            </FormSection>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <SectionHeading
            title="Local time"
            description="Schedules, reports and announcements use this time zone."
          />
          <div className="px-4 py-4 sm:px-5">
            <Field
              id="site-timezone"
              label="Time zone"
              required
              error={updateFieldErrors.timezone}
            >
              {(control) => (
                <select
                  {...control}
                  value={draft.timezone}
                  onChange={(event) =>
                    patchDraft({ timezone: event.target.value })
                  }
                  className={fieldControlClassName}
                >
                  {timezones.map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <SectionHeading
            title="Notifications"
            description="Choose which operational updates this Site sends."
          />
          <div className="grid gap-2 px-4 py-4 sm:grid-cols-2 sm:px-5">
            {notificationOptions.map((option) => (
              <Toggle
                key={option.key}
                label={option.label}
                checked={draft.notifications[option.key]}
                onChange={(next) => setNotification(option.key, next)}
              />
            ))}
            <div className="sm:col-span-2">
              <ErrorMessage
                id="site-notifications-error"
                error={notificationError}
              />
            </div>
          </div>
        </SurfaceCard>

        <SurfaceCard>
          <SectionHeading
            title="Photographs"
            description="Brand and gallery images for this Site."
          />
          <div className="space-y-5 px-4 py-4 sm:px-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <AttachmentManager
                entityType="site"
                entityId={site.id}
                category="logo"
                variant="single"
                allowCrop
                aspect="wide"
                title="Logo"
              />
              <AttachmentManager
                entityType="site"
                entityId={site.id}
                category="cover"
                variant="single"
                allowCrop
                aspect="wide"
                title="Cover image"
              />
            </div>
            <AttachmentManager
              entityType="site"
              entityId={site.id}
              category="gallery"
              variant="gallery"
              title="Gallery"
            />
          </div>
        </SurfaceCard>

        <div className="sticky bottom-0 z-20 -mx-4 flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[var(--vms-shadow-overlay)] sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
          <Button type="button" variant="outline" className="min-h-11" asChild>
            <Link href={`/organization/sites/${site.id}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Link>
          </Button>
          <Button
            type="submit"
            className="min-h-11"
            disabled={update.isPending || !isDirty}
          >
            {update.isPending ? (
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {update.isPending ? "Saving" : "Save changes"}
          </Button>
        </div>
      </form>
    </div>
  );
}
