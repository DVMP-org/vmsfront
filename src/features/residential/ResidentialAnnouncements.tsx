"use client";

import { FormEvent, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Megaphone, Pencil, Pin, Plus, Send } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  DataTable,
  type BulkAction,
  type Column,
  type FilterDefinition,
} from "@/components/ui/DataTable";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { Modal } from "@/components/ui/Modal";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatCalendarDate, formatDate } from "@/lib/datetime";
import { ResidentialShell, useResidentialAccess } from "./ResidentialShell";
import { residentialApi } from "./api";
import {
  announcementPriorities,
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementPriority,
} from "./contracts";
import { titleCase } from "@/lib/strings";

const audiences: AnnouncementAudience[] = [
  "all_residents",
  "owners",
  "tenants",
  "staff",
];

export default function ResidentialAnnouncements() {
  const { contextKey, selectedSite, canManageAnnouncements, siteTimezone } =
    useResidentialAccess();
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = useState(false);
  const [active, setActive] = useState<Announcement | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);
  const placeId = selectedSite?.id || "";
  const announcements = useQuery({
    queryKey: ["residential", contextKey, "announcements", placeId],
    queryFn: () => residentialApi.announcements({}),
    enabled: !!placeId,
  });
  const rows = announcements.data?.items || [];
  const update = useMutation({
    mutationFn: ({
      ids,
      body,
    }: {
      ids: string[];
      body: Parameters<typeof residentialApi.updateAnnouncement>[1];
    }) =>
      Promise.all(ids.map((id) => residentialApi.updateAnnouncement(id, body))),
    onSuccess: async (updated, variables) => {
      setSelected(new Set());
      setActive((current) =>
        current
          ? updated.find((announcement) => announcement.id === current.id) ||
            current
          : current,
      );
      await queryClient.invalidateQueries({
        queryKey: ["residential", contextKey, "announcements"],
      });
      setFeedback({
        tone: "success",
        message: `${updated.length} announcement${updated.length === 1 ? "" : "s"} ${
          variables.body.status ? `marked ${variables.body.status}` : "updated"
        }.`,
      });
    },
    onMutate: () => setFeedback(null),
    onError: (error) =>
      setFeedback({ tone: "danger", message: parseApiError(error).message }),
  });
  const publishOne = (announcement: Announcement) =>
    update.mutate({
      ids: [announcement.id],
      body: { status: "published" },
    });
  const columns: Column<Announcement>[] = [
    {
      key: "title",
      header: "Announcement",
      sortable: true,
      minWidth: 280,
      accessor: (announcement) => (
        <span>
          <button
            type="button"
            onClick={() => setActive(announcement)}
            className="flex items-center gap-2 text-left font-semibold underline-offset-4 hover:underline"
          >
            {announcement.is_pinned ? (
              <Pin
                className="h-3.5 w-3.5 text-[var(--vms-coral)]"
                aria-label="Pinned"
              />
            ) : null}
            {announcement.title}
          </button>
          <span className="mt-1 block max-w-xl truncate text-xs text-[var(--vms-ink-muted)]">
            {announcement.body}
          </span>
        </span>
      ),
    },
    {
      key: "audience",
      header: "Audience",
      sortable: true,
      minWidth: 120,
      accessor: (announcement) => titleCase(announcement.audience),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 120,
      accessor: (announcement) => (
        <StatusBadge tone={announcementTone(announcement.status)}>
          {titleCase(announcement.status)}
        </StatusBadge>
      ),
    },
    {
      key: "published_at",
      header: "Published",
      sortable: true,
      minWidth: 125,
      accessor: (announcement) =>
        announcement.published_at
          ? formatDate(announcement.published_at, siteTimezone)
          : "—",
    },
    {
      key: "expires_at",
      header: "Expires",
      sortable: true,
      minWidth: 125,
      accessor: (announcement) =>
        announcement.expires_at
          ? formatCalendarDate(announcement.expires_at.slice(0, 10))
          : "No expiry",
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right",
      mobileHide: true,
      minWidth: 180,
      accessor: (announcement) =>
        canManageAnnouncements ? (
          <div className="flex justify-end gap-1">
            {announcement.status !== "published" ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => publishOne(announcement)}
              >
                Publish
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setFeedback(null);
                setActive(announcement);
                setFormOpen(true);
              }}
              aria-label={`Edit ${announcement.title}`}
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : null,
    },
  ];
  const filters: FilterDefinition[] = [
    {
      field: "audience",
      label: "Audience",
      type: "select",
      options: audiences.map((audience) => ({
        value: audience,
        label: titleCase(audience),
      })),
    },
    {
      field: "status",
      label: "Status",
      type: "select",
      options: ["draft", "published", "archived"].map((status) => ({
        value: status,
        label: titleCase(status),
      })),
    },
  ];
  const bulkActions: BulkAction[] = canManageAnnouncements
    ? [
        {
          label: "Publish",
          icon: Send,
          onClick: (ids) =>
            update.mutate({ ids, body: { status: "published" } }),
        },
        {
          label: "Archive",
          icon: Archive,
          variant: "destructive",
          requiresConfirmation: true,
          confirmationMessage:
            "Archive the selected announcements? They will no longer be visible to residents.",
          onClick: (ids) =>
            update.mutate({ ids, body: { status: "archived" } }),
        },
      ]
    : [];
  const published = rows.filter(
    (announcement) => announcement.status === "published",
  ).length;

  return (
    <ResidentialShell
      title="Announcements"
      description="Targeted resident communication for the selected Site, including drafts, published notices and expiry."
      primaryAction={
        canManageAnnouncements ? (
          <Button
            onClick={() => {
              setFeedback(null);
              setActive(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New announcement
          </Button>
        ) : undefined
      }
    >
      {feedback ? (
        <div
          role={feedback.tone === "danger" ? "alert" : "status"}
          aria-live={feedback.tone === "danger" ? "assertive" : "polite"}
          aria-atomic="true"
          className={`rounded-[var(--vms-radius-control)] border px-3 py-2.5 text-sm ${
            feedback.tone === "danger"
              ? "border-[color-mix(in_srgb,var(--vms-danger)_25%,transparent)] bg-[var(--vms-danger-subtle)] text-[var(--vms-danger)]"
              : "border-[color-mix(in_srgb,var(--vms-success)_25%,transparent)] bg-[var(--vms-success-subtle)] text-[var(--vms-success)]"
          }`}
        >
          {feedback.message}
        </div>
      ) : null}
      <MetricStrip
        label="Announcement summary"
        metrics={[
          {
            icon: Megaphone,
            label: "All notices",
            value: announcements.data ? rows.length : "—",
            detail: "Drafts and published announcements",
          },
          {
            icon: Send,
            label: "Published",
            value: announcements.data ? published : "—",
            detail: "Visible to their selected audience",
          },
          {
            icon: Pin,
            label: "Pinned",
            value: announcements.data
              ? rows.filter((row) => row.is_pinned).length
              : "—",
            detail: "Priority notices for residents",
          },
        ].map((metric) => ({
          ...metric,
          state:
            announcements.isError && !announcements.data
              ? ("error" as const)
              : announcements.isPending && !announcements.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            announcements.isError && announcements.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />
      <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 sm:p-4">
        <DataTable
          data={rows}
          columns={columns}
          availableFilters={filters}
          searchPlaceholder="Search announcement titles and content"
          selectable={canManageAnnouncements}
          selectedRows={selected}
          onSelectionChange={setSelected}
          bulkActions={bulkActions}
          isLoading={announcements.isPending}
          errorMessage={
            announcements.isError
              ? parseApiError(announcements.error).message
              : null
          }
          isStale={announcements.isError && Boolean(announcements.data)}
          onRetry={() => announcements.refetch()}
          emptyMessage="No announcements yet. Create a draft to communicate with residents."
          tableLabel="Residential announcements"
          scrollHint="Scroll horizontally to compare audience, publication and expiry."
          mobileSummary={(announcement) => (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-2">
                  {announcement.is_pinned ? (
                    <Pin
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--vms-coral)]"
                      aria-label="Pinned"
                    />
                  ) : null}
                  <strong className="min-w-0">{announcement.title}</strong>
                </div>
                <StatusBadge tone={announcementTone(announcement.status)}>
                  {titleCase(announcement.status)}
                </StatusBadge>
              </div>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                <div>
                  <dt className="text-[var(--vms-ink-muted)]">Audience</dt>
                  <dd className="mt-0.5 font-medium">
                    {titleCase(announcement.audience)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[var(--vms-ink-muted)]">Published</dt>
                  <dd className="mt-0.5 font-medium">
                    {announcement.published_at
                      ? formatDate(announcement.published_at, siteTimezone)
                      : "Not published"}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[var(--vms-ink-muted)]">Expires</dt>
                  <dd className="mt-0.5 font-medium">
                    {announcement.expires_at
                      ? formatCalendarDate(announcement.expires_at.slice(0, 10))
                      : "No expiry"}
                  </dd>
                </div>
              </dl>
              <p className="line-clamp-2 text-xs text-[var(--vms-ink-muted)]">
                {announcement.body}
              </p>
              <div className="flex flex-wrap gap-2 border-t border-[var(--vms-line)] pt-2 [&_button]:min-h-11">
                {canManageAnnouncements &&
                announcement.status !== "published" ? (
                  <Button size="sm" onClick={() => publishOne(announcement)}>
                    Publish
                  </Button>
                ) : null}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFeedback(null);
                    setActive(announcement);
                    setFormOpen(true);
                  }}
                >
                  {canManageAnnouncements ? "Edit announcement" : "Read notice"}
                </Button>
              </div>
            </div>
          )}
        />
      </section>
      <AnnouncementModal
        key={`${formOpen}:${active?.id || "new"}`}
        open={formOpen}
        announcement={active}
        readOnly={!canManageAnnouncements}
        onClose={() => {
          setFormOpen(false);
          setActive(null);
        }}
        onSaved={(message) => {
          setFeedback({ tone: "success", message });
          setFormOpen(false);
          setActive(null);
          void queryClient.invalidateQueries({
            queryKey: ["residential", contextKey, "announcements"],
          });
        }}
      />
    </ResidentialShell>
  );
}

function AnnouncementModal({
  open,
  announcement,
  readOnly,
  onClose,
  onSaved,
}: {
  open: boolean;
  announcement: Announcement | null;
  readOnly: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [title, setTitle] = useState(announcement?.title || "");
  const [body, setBody] = useState(announcement?.body || "");
  const [audience, setAudience] = useState<AnnouncementAudience>(
    announcement?.audience || "all_residents",
  );
  const [isPinned, setIsPinned] = useState(announcement?.is_pinned || false);
  const [priority, setPriority] = useState<AnnouncementPriority>(
    announcement?.priority || "normal",
  );
  const [expiresAt, setExpiresAt] = useState(
    announcement?.expires_at?.slice(0, 10) || "",
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  function clearError(field: string) {
    setErrors((current) => {
      if (!current[field] && !current.form) return current;
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  const save = useMutation({
    mutationFn: () => {
      const input = {
        title: title.trim(),
        body: body.trim(),
        audience,
        priority,
        is_pinned: isPinned,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
      };
      return announcement
        ? residentialApi.updateAnnouncement(announcement.id, input)
        : residentialApi.createAnnouncement(input);
    },
    onSuccess: () => {
      onSaved(
        announcement ? "Announcement updated." : "Announcement draft created.",
      );
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        title: "announcement-title",
        body: "announcement-body",
        audience: "announcement-audience",
        priority: "announcement-priority",
        expires_at: "announcement-expiry",
        is_pinned: "announcement-pinned",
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
    if (readOnly) return;
    const next: Record<string, string> = {};
    if (title.trim().length < 3)
      next["announcement-title"] = "Enter a clear announcement title.";
    if (body.trim().length < 10)
      next["announcement-body"] = "Write the resident-facing announcement.";
    setErrors(next);
    if (Object.keys(next).length) return;
    save.mutate();
  }

  return (
    <Modal
      isOpen={open}
      onClose={onClose}
      title={
        announcement
          ? readOnly
            ? announcement.title
            : `Edit ${announcement.title}`
          : "New resident announcement"
      }
      description="Announcements are scoped to the selected Site and audience."
      size="lg"
    >
      {readOnly ? (
        <article className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone={announcementTone(announcement!.status)}>
              {titleCase(announcement!.status)}
            </StatusBadge>
            <StatusBadge tone="neutral">
              {titleCase(announcement!.audience)}
            </StatusBadge>
          </div>
          <p className="whitespace-pre-wrap text-sm leading-6">
            {announcement!.body}
          </p>
        </article>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <FormErrorSummary
            errors={Object.fromEntries(
              Object.entries(errors).filter(([field]) => field !== "form"),
            )}
          />
          {errors.form ? (
            <InlineAlert
              tone="danger"
              title="Announcement was not saved"
              onDismiss={() => clearError("form")}
            >
              {errors.form}
            </InlineAlert>
          ) : null}
          <Field
            id="announcement-title"
            label="Title"
            required
            error={errors["announcement-title"]}
          >
            {(control) => (
              <input
                {...control}
                className={fieldControlClassName}
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  clearError("announcement-title");
                }}
                autoComplete="off"
              />
            )}
          </Field>
          <Field
            id="announcement-body"
            label="Message"
            required
            error={errors["announcement-body"]}
          >
            {(control) => (
              <textarea
                {...control}
                className={`${fieldControlClassName} min-h-40 py-2`}
                value={body}
                onChange={(event) => {
                  setBody(event.target.value);
                  clearError("announcement-body");
                }}
              />
            )}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id="announcement-audience"
              label="Audience"
              error={errors["announcement-audience"]}
            >
              {(control) => (
                <select
                  {...control}
                  className={fieldControlClassName}
                  value={audience}
                  onChange={(event) => {
                    setAudience(event.target.value as AnnouncementAudience);
                    clearError("announcement-audience");
                  }}
                >
                  {audiences.map((option) => (
                    <option key={option} value={option}>
                      {titleCase(option)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field
              id="announcement-expiry"
              label="Expires"
              error={errors["announcement-expiry"]}
            >
              {(control) => (
                <input
                  {...control}
                  type="date"
                  className={fieldControlClassName}
                  value={expiresAt}
                  onChange={(event) => {
                    setExpiresAt(event.target.value);
                    clearError("announcement-expiry");
                  }}
                />
              )}
            </Field>
          </div>
          <Field
            id="announcement-priority"
            label="Priority"
            description="Sets the badge and tone residents see on their dashboard."
            error={errors["announcement-priority"]}
          >
            {(control) => (
              <select
                {...control}
                className={fieldControlClassName}
                value={priority}
                onChange={(event) => {
                  setPriority(event.target.value as AnnouncementPriority);
                  clearError("announcement-priority");
                }}
              >
                {announcementPriorities.map((option) => (
                  <option key={option} value={option}>
                    {titleCase(option)}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Checkbox
            id="announcement-pinned"
            checked={isPinned}
            error={errors["announcement-pinned"]}
            onChange={(event) => {
              setIsPinned(event.target.checked);
              clearError("announcement-pinned");
            }}
            label="Pin this announcement above other notices"
          />
          <div className="flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending
                ? "Saving…"
                : announcement
                  ? "Save announcement"
                  : "Create draft"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function announcementTone(status: Announcement["status"]) {
  if (status === "published") return "success" as const;
  if (status === "draft") return "warning" as const;
  return "neutral" as const;
}
