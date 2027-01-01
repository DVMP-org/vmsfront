"use client";

import type { QueryContext } from "@/lib/query-keys";
import Link from "next/link";
import { FormEvent, useEffect, useId, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Ban,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Plus,
  RefreshCw,
  ShieldCheck,
  UsersRound,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/ui/PageHeader";
import { MetricStrip } from "@/features/dashboard/MetricStrip";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FacetPicker, type FacetItem } from "@/components/facets/FacetPicker";
import { DataTable, type Column } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Drawer } from "@/components/ui/Drawer";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDateTime, toDateTimeInputValue } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import type {
  VisitAuthorization,
  VisitAuthorizationStatus,
} from "@/features/access-journey/api";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { useSiteAccess } from "@/features/context/use-site-access";
import {
  buildInvitationGuestInput,
  invitationRegisterApi,
  type InvitationFilter,
} from "./api";

const PAGE_SIZE = 25;
const MAX_GROUP_GUESTS = 20;
const statusFilters: Array<{ value: InvitationFilter; label: string }> = [
  { value: "all", label: "All invitations" },
  { value: "ready", label: "Ready" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
  { value: "revoked", label: "Revoked" },
];

function validStatus(value: string | null): InvitationFilter {
  return statusFilters.some((item) => item.value === value)
    ? (value as InvitationFilter)
    : "all";
}

function validPage(value: string | null) {
  const parsed = Number.parseInt(value || "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function InvitationRegister() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const queryString = searchParams?.toString() || "";
  const initial = useMemo(
    () => new URLSearchParams(queryString),
    [queryString],
  );
  const status = validStatus(initial.get("status"));
  const page = validPage(initial.get("page"));
  const search = (initial.get("search") || "").slice(0, 100);
  const access = useSiteAccess();
  const profile = access.workspace;
  const [createOpen, setCreateOpen] = useState(false);
  const allowed = (permission: string) =>
    profile.isSuccess &&
    !profile.isError &&
    access.allowed(`visit_authorizations.${permission}`);
  const canList =
    profile.data?.management?.is_administrator === true || allowed("list");
  const canCreate = allowed("create");

  const invitations = useQuery({
    queryKey: [
      "admin-invitation-register",
      access.contextKey,
      status,
      page,
      search,
    ],
    queryFn: () =>
      invitationRegisterApi.list({
        status,
        page,
        pageSize: PAGE_SIZE,
        search,
      }),
    enabled: canList,
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[1] === access.contextKey &&
      previousQuery.queryKey[2] === status &&
      previousQuery.queryKey[4] === search
        ? previousData
        : undefined,
    retry: false,
  });
  const summary = useQuery({
    queryKey: ["admin-invitation-register", access.contextKey, "summary"],
    queryFn: async () => {
      const [all, ready, expired, cancelled, revoked] = await Promise.all([
        invitationRegisterApi.list({ status: "all", page: 1, pageSize: 1 }),
        invitationRegisterApi.list({
          status: "ready",
          page: 1,
          pageSize: 1,
        }),
        invitationRegisterApi.list({
          status: "expired",
          page: 1,
          pageSize: 1,
        }),
        invitationRegisterApi.list({
          status: "cancelled",
          page: 1,
          pageSize: 1,
        }),
        invitationRegisterApi.list({
          status: "revoked",
          page: 1,
          pageSize: 1,
        }),
      ]);
      return {
        all: all.total,
        ready: ready.total,
        expired: expired.total,
        cancelled: cancelled.total,
        revoked: revoked.total,
      };
    },
    enabled: canList,
    retry: false,
  });

  function updateQuery(updates: Record<string, string | number | undefined>) {
    const params = new URLSearchParams(queryString);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === "" || value === 1)
        params.delete(key);
      else params.set(key, String(value));
    });
    const next = params.toString();
    router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
  }

  if (profile.isPending) {
    return <InvitationQueueSkeleton title="Checking invitation permissions" />;
  }
  if (profile.isError) {
    return (
      <QueueError
        title="Invitation permissions are unavailable"
        error={profile.error}
        retry={() => profile.refetch()}
      />
    );
  }
  if (!canList) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Invitation access is restricted"
        description="You do not have permission to review visitor invitations for this Site."
      />
    );
  }

  const items = invitations.data?.items || [];
  const summaryCounts: Record<InvitationFilter, number> | null =
    summary.data ?? null;
  const columns: Column<VisitAuthorization>[] = [
    {
      key: "guest",
      header: "Guest",
      sortable: true,
      minWidth: 210,
      accessor: (invitation) => (
        <div className="min-w-52 max-w-80">
          {invitation.guests.length > 1 ? (
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-[var(--vms-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
              <UsersRound className="h-3 w-3" aria-hidden="true" />
              Group · {invitation.guests.length} visitors
            </span>
          ) : null}
          <Link
            href={`/admin/invitations/${invitation.id}`}
            className="block font-semibold text-[var(--vms-ink)] underline-offset-4 hover:underline"
          >
            {invitation.guests
              .map((guest) => guest.display_name_snapshot)
              .join(", ") || "Unnamed guest"}
          </Link>
          <span className="mt-0.5 block font-mono text-[11px] text-[var(--vms-ink-muted)]">
            {invitation.code}
          </span>
        </div>
      ),
    },
    {
      key: "host_party",
      header: "Host / place",
      sortable: true,
      minWidth: 200,
      accessor: (invitation) => (
        <div className="text-[var(--vms-ink-muted)]">
          <span className="block text-[var(--vms-ink)]">
            {invitation.host_party.display_name}
          </span>
          <span className="block text-xs">
            {invitation.destination_place.name}
          </span>
        </div>
      ),
    },
    {
      key: "valid_from",
      header: "Validity",
      sortable: true,
      minWidth: 190,
      accessor: (invitation) => (
        <Validity invitation={invitation} timeZone={access.siteTimezone} />
      ),
    },
    {
      key: "uses_count",
      header: "Uses",
      sortable: true,
      minWidth: 120,
      accessor: (invitation) => (
        <span className="whitespace-nowrap tabular-nums text-[var(--vms-ink-muted)]">
          {invitation.uses_count}
          {invitation.max_uses ? ` / ${invitation.max_uses}` : " / unlimited"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      minWidth: 130,
      accessor: (invitation) => (
        <StatusBadge
          status={invitation.status}
          displayStatus={invitation.display_status}
        />
      ),
    },
    {
      key: "actions",
      header: "",
      mobileHide: true,
      minWidth: 100,
      accessor: (invitation) => (
        <Link
          href={`/admin/invitations/${invitation.id}`}
          aria-label={`Open invitation for ${guestNames(invitation)}`}
          className="inline-flex min-h-9 items-center rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-3 text-xs font-semibold hover:bg-[var(--vms-surface-subtle)]"
        >
          Details
        </Link>
      ),
    },
  ];

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        eyebrow="Access / Invitations"
        title="Visitor invitations"
        description={`Every invitation issued for ${humanize(access.siteTitle ?? "this Site")}, with its host, destination, window and checkpoint history.`}
        metadata={
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--vms-ink-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              <strong className="font-semibold tabular-nums text-[var(--vms-ink)]">
                {summary.data?.ready ?? "—"}
              </strong>
              ready to use
            </span>
            <span aria-hidden="true">·</span>
            <span>Canonical visit authorizations</span>
          </div>
        }
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create invitation
            </Button>
          ) : undefined
        }
        secondaryActions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => invitations.refetch()}
            isLoading={invitations.isFetching}
            loadingLabel="Refreshing"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <MetricStrip
        label="Invitation summary"
        metrics={[
          {
            icon: CalendarDays,
            label: "All invitations",
            value: summary.data?.all ?? "—",
            detail: "Every invitation recorded for this Site",
          },
          {
            icon: Clock3,
            label: "Ready",
            value: summary.data?.ready ?? "—",
            detail: "Ready for check-in; no approval required",
          },
          {
            icon: CheckCircle2,
            label: "Expired",
            value: summary.data?.expired ?? "—",
            detail: "Window closed before entry",
          },
          {
            icon: Ban,
            label: "Cancelled",
            value: summary.data?.cancelled ?? "—",
            detail: "Cancelled before use",
          },
          {
            icon: XCircle,
            label: "Revoked",
            value: summary.data?.revoked ?? "—",
            detail: "Withdrawn before entry",
          },
        ].map((metric) => ({
          ...metric,
          state:
            summary.isError && !summary.data
              ? ("error" as const)
              : summary.isPending && !summary.data
                ? ("loading" as const)
                : ("ready" as const),
          detail:
            summary.isError && summary.data
              ? "Last loaded; refresh failed"
              : metric.detail,
        }))}
      />
      {summary.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 text-sm text-[var(--vms-warning)]"
        >
          Invitation totals could not be refreshed.
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void summary.refetch()}
          >
            Retry totals
          </Button>
        </div>
      ) : null}

      <nav
        className="flex gap-1 overflow-x-auto border-b border-[var(--vms-line)]"
        aria-label="Invitation status"
      >
        {statusFilters.map((filter) => {
          const active = filter.value === status;
          return (
            <button
              key={filter.value}
              type="button"
              className={[
                "relative min-h-11 whitespace-nowrap px-3 text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)] focus-visible:ring-offset-2",
                active
                  ? "text-[var(--vms-ink)]"
                  : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
              ].join(" ")}
              aria-current={active ? "page" : undefined}
              onClick={() =>
                updateQuery({
                  status: filter.value,
                  page: 1,
                  search: undefined,
                })
              }
            >
              {filter.label}
              {summaryCounts ? (
                <span className="ml-1.5 tabular-nums text-[var(--vms-ink-muted)]">
                  ({summaryCounts[filter.value] ?? 0})
                </span>
              ) : null}
              {active ? (
                <span className="absolute inset-x-2 bottom-0 h-0.5 bg-[var(--vms-active-accent)]" />
              ) : null}
            </button>
          );
        })}
      </nav>

      <DataTable
        data={items}
        columns={columns}
        tableLabel="Visitor invitation register"
        searchPlaceholder="Search code, guest or purpose"
        initialSearch={search}
        onSearchChange={(value) =>
          updateQuery({
            search: value.trim().slice(0, 100) || undefined,
            page: 1,
          })
        }
        serverSide
        total={invitations.data?.total ?? 0}
        currentPage={invitations.data?.page ?? page}
        onPageChange={(nextPage) => updateQuery({ page: nextPage })}
        pageSize={PAGE_SIZE}
        pageSizeOptions={[PAGE_SIZE]}
        isLoading={invitations.isPending}
        errorMessage={
          invitations.isError && !invitations.data
            ? parseApiError(invitations.error).message
            : undefined
        }
        isStale={invitations.isError && !!invitations.data}
        staleMessage="Showing the last successful invitation snapshot."
        onRetry={() => invitations.refetch()}
        emptyMessage={
          search
            ? "No invitations match this search."
            : status === "all"
              ? canCreate
                ? "No invitations have been issued for this Site yet. Use Create invitation above to invite a visitor."
                : "No invitations have been issued for this Site yet. Ask a Site administrator with invitation access to create one."
              : `No ${status} invitations.`
        }
        selectable
        getRowId={(invitation) => invitation.id}
        mobileSummary={(invitation) => (
          <Link href={`/admin/invitations/${invitation.id}`} className="block">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <strong className="block truncate text-sm font-semibold">
                  {invitation.guests.length > 1
                    ? `Group invitation · ${invitation.guests.length} visitors`
                    : guestNames(invitation)}
                </strong>
                <span className="mt-0.5 block font-mono text-[11px] text-[var(--vms-ink-muted)]">
                  {invitation.code}
                </span>
              </div>
              <StatusBadge
                status={invitation.status}
                displayStatus={invitation.display_status}
              />
            </div>
            <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-xs">
              <dt className="text-[var(--vms-ink-muted)]">Host</dt>
              <dd className="truncate text-right">
                {invitation.host_party.display_name}
              </dd>
              <dt className="text-[var(--vms-ink-muted)]">Place</dt>
              <dd className="truncate text-right">
                {invitation.destination_place.name}
              </dd>
              <dt className="text-[var(--vms-ink-muted)]">Valid</dt>
              <dd className="text-right">
                <Validity
                  invitation={invitation}
                  compact
                  timeZone={access.siteTimezone}
                />
              </dd>
            </dl>
          </Link>
        )}
      />
      <CreateInvitationDrawer
        open={createOpen}
        siteId={profile.data?.site_id || ""}
        contextKey={profile.data?.organization_id || ""}
        onClose={() => setCreateOpen(false)}
        onSaved={async () => {
          setCreateOpen(false);
          await queryClient.invalidateQueries({
            queryKey: ["admin-invitation-register"],
          });
        }}
      />
    </main>
  );
}

export function guestNames(invitation: VisitAuthorization) {
  const names = invitation.guests.map((guest) => guest.display_name_snapshot);
  if (names.length <= 2) return names.join(", ") || "Unnamed guest";
  return `${names.slice(0, 2).join(", ")} +${names.length - 2}`;
}

interface GuestDraft {
  id: string;
  name: string;
  email: string;
  phone: string;
}

let guestDraftSequence = 0;

function newGuestDraft(): GuestDraft {
  guestDraftSequence += 1;
  return {
    id: `guest-draft-${guestDraftSequence}`,
    name: "",
    email: "",
    phone: "",
  };
}

function CreateInvitationDrawer({
  open,
  siteId,
  contextKey,
  onClose,
  onSaved,
}: {
  open: boolean;
  siteId: string;
  contextKey: QueryContext;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const formId = useId();
  const [host, setHost] = useState<FacetItem | null>(null);
  const [destination, setDestination] = useState<FacetItem | null>(null);
  const [kind, setKind] = useState<"single" | "group">("single");
  const [guests, setGuests] = useState<GuestDraft[]>(() => [newGuestDraft()]);
  const [purpose, setPurpose] = useState("");
  const [maxUses, setMaxUses] = useState(1);
  const [validFrom, setValidFrom] = useState(() =>
    toDateTimeInputValue(new Date()),
  );
  const [validTo, setValidTo] = useState(() => {
    const value = new Date();
    value.setHours(value.getHours() + 4);
    return toDateTimeInputValue(value);
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const create = useMutation({
    mutationFn: () => {
      return invitationRegisterApi.create({
        host_party_id: host!.value,
        site_id: siteId,
        destination_place_id: destination!.value,
        valid_from: new Date(validFrom).toISOString(),
        valid_to: new Date(validTo).toISOString(),
        max_uses: maxUses,
        purpose: purpose.trim() || undefined,
        guests: guests.map(buildInvitationGuestInput),
      });
    },
    onSuccess: onSaved,
    onError: (error) => {
      const parsed = parseApiError(error);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        host_party_id: "invite-host-party",
        destination_place_id: "invite-destination-place",
        valid_from: "invite-valid-from",
        valid_to: "invite-valid-to",
        max_uses: "invite-max-uses",
        purpose: "invite-purpose",
      });
      const isGuestField = (field: string) =>
        field === "display_name" ||
        field === "email" ||
        field === "phone" ||
        field === "guests" ||
        field.startsWith("guests.");
      const knownFields = new Set([
        "host_party_id",
        "destination_place_id",
        "valid_from",
        "valid_to",
        "max_uses",
        "purpose",
      ]);
      const hasUnmappedErrors = Object.keys(parsed.fieldErrors).some(
        (field) => !knownFields.has(field) && !isGuestField(field),
      );
      const fieldErrors: Record<string, string> = { ...mapped.errors };
      const guestFallback: string[] = [];
      for (const [field, message] of Object.entries(parsed.fieldErrors)) {
        const indexed = field.match(
          /^guests\.(\d+)\.(display_name|name|email|phone)$/,
        );
        const guest = indexed ? guests[Number(indexed[1])] : undefined;
        if (guest && indexed) {
          const subfield = indexed[2];
          const key =
            subfield === "display_name" || subfield === "name"
              ? `invite-guest-${guest.id}`
              : `invite-guest-${subfield}-${guest.id}`;
          fieldErrors[key] = message;
        } else if (isGuestField(field)) {
          guestFallback.push(message);
        }
      }
      if (guestFallback.length) {
        fieldErrors["invite-guests"] = guestFallback.join(" ");
      }
      setErrors({
        ...fieldErrors,
        ...(hasUnmappedErrors || !Object.keys(fieldErrors).length
          ? { form: parsed.message }
          : {}),
      });
    },
  });

  useEffect(() => {
    if (!open) return;
    setHost(null);
    setDestination(null);
    setKind("single");
    setGuests([newGuestDraft()]);
    setPurpose("");
    setMaxUses(1);
    setValidFrom(toDateTimeInputValue(new Date()));
    const end = new Date();
    end.setHours(end.getHours() + 4);
    setValidTo(toDateTimeInputValue(end));
    setErrors({});
  }, [open]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Record<string, string> = {};
    const start = new Date(validFrom);
    const end = new Date(validTo);
    if (!host) next["invite-host-party"] = "Choose the responsible Party.";
    if (!destination)
      next["invite-destination-place"] = "Choose the destination Place.";
    guests.forEach((guest, index) => {
      if (guest.name.trim().length < 2) {
        next[`invite-guest-${guest.id}`] =
          `Enter visitor ${index + 1}’s full name.`;
      }
    });
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) {
      next["invite-valid-from"] = "Choose a valid arrival time.";
    } else if (end <= start) {
      next["invite-valid-to"] = "Choose an end time after the start time.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    create.mutate();
  }

  function updateKind(nextKind: "single" | "group") {
    setKind(nextKind);
    if (nextKind === "single") {
      setGuests((current) => current.slice(0, 1));
    } else if (guests.length < 2) {
      setGuests((current) => [...current, newGuestDraft()]);
    }
    setErrors((current) => {
      const next = { ...current };
      delete next["invite-guests"];
      delete next.form;
      guests.forEach((guest) => {
        delete next[`invite-guest-${guest.id}`];
        delete next[`invite-guest-email-${guest.id}`];
        delete next[`invite-guest-phone-${guest.id}`];
      });
      return next;
    });
  }

  function updateGuest(
    guestId: string,
    field: "name" | "email" | "phone",
    value: string,
  ) {
    setGuests((current) =>
      current.map((guest) =>
        guest.id === guestId ? { ...guest, [field]: value } : guest,
      ),
    );
    setErrors((current) => {
      const next = { ...current };
      if (field === "name") {
        delete next[`invite-guest-${guestId}`];
      } else {
        delete next[`invite-guest-${field}-${guestId}`];
      }
      delete next["invite-guests"];
      delete next.form;
      return next;
    });
  }

  return (
    <Drawer
      isOpen={open}
      onClose={onClose}
      title="New invitation"
      description="Create a usable visitor pass for this Site."
      className="max-w-2xl"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={create.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            isLoading={create.isPending}
            loadingLabel="Creating invitation"
          >
            {kind === "group"
              ? `Create group pass · ${guests.length}`
              : "Create pass"}
          </Button>
        </div>
      }
    >
      <form id={formId} className="flex flex-col gap-5" onSubmit={submit}>
        <FormErrorSummary
          errors={Object.fromEntries(
            Object.entries(errors).filter(([field]) => field !== "form"),
          )}
        />
        {errors.form ? (
          <InlineAlert tone="danger" title="Invitation could not be created">
            {errors.form}
          </InlineAlert>
        ) : null}
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3 text-xs leading-5 text-[var(--vms-ink-muted)]">
          Group invitations remain one pass with one invitation code. Each
          visitor receives a numbered suffix such as 001 and 002 for checkpoint
          validation.
        </div>
        <fieldset>
          <legend className="mb-2 text-[13px] font-semibold">
            Visitor type <span className="text-[var(--vms-danger)]">*</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {(["single", "group"] as const).map((value) => (
              <label
                key={value}
                className={[
                  "flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--vms-radius-control)] border px-3 text-sm font-medium",
                  kind === value
                    ? "border-[var(--vms-ink)] bg-[var(--vms-surface-subtle)]"
                    : "border-[var(--vms-line)]",
                ].join(" ")}
              >
                <input
                  type="radio"
                  name="invitation-kind"
                  value={value}
                  checked={kind === value}
                  onChange={() => updateKind(value)}
                  className="accent-[var(--vms-ink)]"
                />
                {value === "single" ? "Single" : "Group"}
              </label>
            ))}
          </div>
        </fieldset>
        <FacetPicker
          facet="parties"
          label="Host Party"
          id="invite-host-party"
          value={host}
          onChange={(value) => {
            setHost(value);
            setErrors((current) => {
              const next = { ...current };
              delete next["invite-host-party"];
              delete next.form;
              return next;
            });
          }}
          contextKey={contextKey}
          error={errors["invite-host-party"]}
          description="The resident, tenant, employee or other Party hosting the visit."
        />
        <FacetPicker
          facet="places"
          label="Destination Place"
          id="invite-destination-place"
          value={destination}
          onChange={(value) => {
            setDestination(value);
            setErrors((current) => {
              const next = { ...current };
              delete next["invite-destination-place"];
              delete next.form;
              return next;
            });
          }}
          contextKey={contextKey}
          error={errors["invite-destination-place"]}
          description="The unit, room, office or shared Place the guest may access."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="invite-valid-from"
            label="Valid from"
            required
            error={errors["invite-valid-from"]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validFrom}
                onChange={(event) => {
                  setValidFrom(event.target.value);
                  setErrors((current) => {
                    const next = { ...current };
                    delete next["invite-valid-from"];
                    delete next.form;
                    return next;
                  });
                }}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field
            id="invite-valid-to"
            label="Valid until"
            required
            error={errors["invite-valid-to"]}
          >
            {(control) => (
              <input
                {...control}
                type="datetime-local"
                value={validTo}
                onChange={(event) => {
                  setValidTo(event.target.value);
                  setErrors((current) => {
                    const next = { ...current };
                    delete next["invite-valid-to"];
                    delete next.form;
                    return next;
                  });
                }}
                className={fieldControlClassName}
              />
            )}
          </Field>
        </div>
        <fieldset
          id="invite-guests"
          tabIndex={-1}
          aria-invalid={errors["invite-guests"] ? true : undefined}
          aria-describedby={
            errors["invite-guests"] ? "invite-guests-error" : undefined
          }
          className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)]"
        >
          <legend className="sr-only">Invited visitors</legend>
          <div className="flex items-center justify-between gap-3 border-b border-[var(--vms-line)] px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold">
                {kind === "group" ? "Visitors" : "Visitor"}
              </h3>
              <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                Everyone listed travels under the same invitation code.
              </p>
            </div>
            {kind === "group" ? (
              <span className="text-xs font-semibold tabular-nums text-[var(--vms-ink-muted)]">
                {guests.length} / {MAX_GROUP_GUESTS}
              </span>
            ) : null}
          </div>
          <div className="space-y-4 p-4">
            {guests.map((guest, index) => (
              <div
                key={guest.id}
                className="grid gap-3 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <Field
                  id={`invite-guest-${guest.id}`}
                  label={
                    index === 0 ? "Visitor full name" : `Visitor ${index + 1}`
                  }
                  required={index === 0}
                  error={errors[`invite-guest-${guest.id}`]}
                >
                  {(control) => (
                    <input
                      {...control}
                      value={guest.name}
                      maxLength={255}
                      onChange={(event) =>
                        updateGuest(guest.id, "name", event.target.value)
                      }
                      className={fieldControlClassName}
                      autoComplete={index === 0 ? "name" : "off"}
                    />
                  )}
                </Field>
                <Field
                  id={`invite-guest-email-${guest.id}`}
                  label="Email"
                  error={errors[`invite-guest-email-${guest.id}`]}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="email"
                      value={guest.email}
                      maxLength={255}
                      onChange={(event) =>
                        updateGuest(guest.id, "email", event.target.value)
                      }
                      className={fieldControlClassName}
                      autoComplete={index === 0 ? "email" : "off"}
                      placeholder="Optional"
                    />
                  )}
                </Field>
                <Field
                  id={`invite-guest-phone-${guest.id}`}
                  label="Phone"
                  error={errors[`invite-guest-phone-${guest.id}`]}
                >
                  {(control) => (
                    <input
                      {...control}
                      type="tel"
                      value={guest.phone}
                      maxLength={32}
                      onChange={(event) =>
                        updateGuest(guest.id, "phone", event.target.value)
                      }
                      className={fieldControlClassName}
                      autoComplete={index === 0 ? "tel" : "off"}
                      placeholder="Optional"
                    />
                  )}
                </Field>
                {kind === "group" && guests.length > 1 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="justify-self-start text-[var(--vms-danger)] sm:justify-self-end"
                    aria-label={`Remove visitor ${index + 1}`}
                    onClick={() => {
                      setGuests((current) =>
                        current.filter((item) => item.id !== guest.id),
                      );
                      setErrors((current) => {
                        const next = { ...current };
                        delete next[`invite-guest-${guest.id}`];
                        delete next[`invite-guest-email-${guest.id}`];
                        delete next[`invite-guest-phone-${guest.id}`];
                        delete next["invite-guests"];
                        delete next.form;
                        return next;
                      });
                    }}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
            ))}
            {errors["invite-guests"] ? (
              <p
                id="invite-guests-error"
                role="alert"
                className="text-sm text-[var(--vms-danger)]"
              >
                {errors["invite-guests"]}
              </p>
            ) : null}
            {kind === "group" ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={guests.length >= MAX_GROUP_GUESTS}
                onClick={() => {
                  setGuests((current) => [...current, newGuestDraft()]);
                  setErrors((current) => {
                    const next = { ...current };
                    delete next["invite-guests"];
                    delete next.form;
                    return next;
                  });
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add visitor
              </Button>
            ) : null}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="invite-max-uses"
            label="Allowed entries"
            error={errors["invite-max-uses"]}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                min={1}
                max={100}
                value={maxUses}
                onChange={(event) => {
                  setMaxUses(Number(event.target.value));
                  setErrors((current) => {
                    const next = { ...current };
                    delete next["invite-max-uses"];
                    delete next.form;
                    return next;
                  });
                }}
                className={fieldControlClassName}
              />
            )}
          </Field>
          <Field
            id="invite-purpose"
            label="Purpose"
            error={errors["invite-purpose"]}
          >
            {(control) => (
              <input
                {...control}
                maxLength={255}
                value={purpose}
                onChange={(event) => {
                  setPurpose(event.target.value);
                  setErrors((current) => {
                    const next = { ...current };
                    delete next["invite-purpose"];
                    delete next.form;
                    return next;
                  });
                }}
                className={fieldControlClassName}
                placeholder="Guest, family visit, delivery"
              />
            )}
          </Field>
        </div>
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Checkpoint access
          </div>
          <p className="mt-1.5 text-sm">
            Active gates for this Site validate the pass. Gate-specific policy
            is applied by the Site checkpoint service.
          </p>
        </div>
      </form>
    </Drawer>
  );
}

export function StatusBadge({
  status,
  displayStatus,
}: {
  status: VisitAuthorizationStatus;
  displayStatus?: string | null;
}) {
  const effective = displayStatus ?? status;
  const variant =
    effective === "active"
      ? "success"
      : effective === "ready"
        ? "success"
        : effective === "revoked" || effective === "expired"
          ? "danger"
          : "neutral";
  return (
    <Badge variant={variant}>
      {effective === "active"
        ? "Active"
        : effective === "ready"
          ? "Ready"
          : humanize(effective)}
    </Badge>
  );
}

function Validity({
  invitation,
  compact = false,
  timeZone,
}: {
  invitation: VisitAuthorization;
  compact?: boolean;
  timeZone?: string | null;
}) {
  return (
    <span className={compact ? "inline" : "grid gap-0.5 text-xs"}>
      <time dateTime={invitation.valid_from} className="whitespace-nowrap">
        {formatDateTime(invitation.valid_from, timeZone)}
      </time>
      <span className="text-[var(--vms-ink-muted)]">
        {compact ? " – " : ""}
        <time dateTime={invitation.valid_to}>
          {formatDateTime(invitation.valid_to, timeZone)}
        </time>
      </span>
    </span>
  );
}

function InvitationQueueSkeleton({ title }: { title: string }) {
  return (
    <main className="space-y-4 pb-10" role="status" aria-live="polite">
      <Skeleton className="h-4 w-36" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <Skeleton className="mt-6 h-64 w-full" />
      <span className="sr-only">{title}</span>
    </main>
  );
}

function QueueError({
  title,
  error,
  retry,
  embedded = false,
}: {
  title: string;
  error: unknown;
  retry: () => void;
  embedded?: boolean;
}) {
  return (
    <div
      role="alert"
      className={
        embedded
          ? "flex flex-wrap items-center justify-between gap-3 border-l-2 border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-4 text-sm text-[var(--vms-danger)]"
          : "rounded-[var(--vms-radius-surface)] border border-[color-mix(in_srgb,var(--vms-danger)_30%,transparent)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-danger)]"
      }
    >
      <div>
        <strong className="block font-semibold">{title}</strong>
        <p className="mt-1">{parseApiError(error).message}</p>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}
