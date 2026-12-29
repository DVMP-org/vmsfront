"use client";

import { useConfirmAction } from "@/components/ui/useConfirmAction";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  Clock3,
  History,
  Mail,
  MapPin,
  Phone,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatDateTime } from "@/lib/datetime";
import type { CheckpointEvent } from "@/features/access-journey/api";
import { VisitorJourneyPanel } from "@/features/access-journey/VisitorJourneyPanel";
import { checkpointsApi } from "@/features/checkpoints/api";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { useSiteAccess } from "@/features/context/use-site-access";
import { invitationRegisterApi, type VisitSession } from "./api";
import { guestNames, StatusBadge } from "./InvitationRegister";

export function InvitationDetail({ invitationId }: { invitationId: string }) {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const queryClient = useQueryClient();
  const [success, setSuccess] = useState("");
  const [actionError, setActionError] = useState("");
  const access = useSiteAccess();
  const profile = access.workspace;
  const invitation = useQuery({
    queryKey: ["admin-invitation-detail", invitationId],
    queryFn: () => invitationRegisterApi.get(invitationId),
    retry: false,
  });
  const events = useQuery({
    queryKey: ["admin-invitation-events", invitationId],
    queryFn: () => invitationRegisterApi.events(invitationId),
    enabled: !!invitation.data,
    retry: false,
  });
  const sessions = useQuery({
    queryKey: ["admin-invitation-sessions", invitationId],
    queryFn: () => invitationRegisterApi.sessions(invitationId),
    enabled: !!invitation.data,
    retry: false,
  });
  const gates = useQuery({
    queryKey: ["journey-gates", invitation.data?.site_id],
    queryFn: () => checkpointsApi.gates(1, ""),
    enabled: Boolean(invitation.data?.site_id),
    retry: false,
  });

  const can = (permission: string) =>
    !profile.isError &&
    profile.isFetchedAfterMount &&
    access.allowed(`visit_authorizations.${permission}`);

  async function refreshAfterAction(message: string) {
    setSuccess(message);
    setActionError("");
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["admin-invitation-detail", invitationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["admin-invitation-register"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["admin-invitation-events", invitationId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["admin-invitation-sessions", invitationId],
      }),
    ]);
  }

  const revoke = useMutation({
    mutationFn: () => invitationRegisterApi.revoke(invitationId),
    onSuccess: () => refreshAfterAction("Invitation revoked."),
    onError: (error) =>
      setActionError(parseApiError(error).message || "Revocation failed."),
  });

  if (invitation.isPending || profile.isPending) {
    return <DetailSkeleton />;
  }
  if (invitation.isError) {
    return (
      <DetailError
        title="Invitation unavailable"
        detail={parseApiError(invitation.error).message}
        retry={() => invitation.refetch()}
      />
    );
  }
  if (profile.isError) {
    return (
      <DetailError
        title="Invitation permissions unavailable"
        detail={parseApiError(profile.error).message}
        retry={() => profile.refetch()}
      />
    );
  }

  const item = invitation.data;
  const effectiveStatus = item.display_status ?? item.status;
  const revocable = effectiveStatus === "ready" || effectiveStatus === "active";
  const hasVisitorOnSite = item.guests.some(
    (guest) =>
      guest.state === "checked_in" || guest.state === "entry_in_progress",
  );
  const actionPending = revoke.isPending;

  return (
    <main className="space-y-5 pb-10 text-[var(--vms-ink)]">
      <PageHeader
        breadcrumbs={
          <Link
            href="/admin/invitations"
            className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Invitations
          </Link>
        }
        eyebrow={`Invitation / ${item.code}`}
        title={
          item.guests.length > 1
            ? `Group invitation · ${item.guests.length} visitors`
            : guestNames(item)
        }
        description={
          item.purpose ||
          (item.guests.length > 1
            ? item.guests.map((guest) => guest.display_name_snapshot).join(", ")
            : "Review the host, destination, validity and checkpoint trail for this invitation.")
        }
        metadata={
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--vms-ink-muted)]">
            <StatusBadge
              status={item.status}
              displayStatus={item.display_status}
            />
            <span>
              Issued{" "}
              <time dateTime={item.requested_at}>
                {formatDateTime(item.requested_at, access.siteTimezone)}
              </time>
            </span>
          </div>
        }
        primaryAction={
          revocable && can("revoke") ? (
            <Button
              type="button"
              variant="destructive-outlined"
              onClick={() =>
                confirmAction({
                  title: "Revoke invitation?",
                  description: hasVisitorOnSite
                    ? "Future access will be blocked. A visitor already on site remains checked in until an exit is recorded."
                    : "This invitation will no longer grant visitor access.",
                  confirmLabel: "Revoke invitation",
                  onConfirm: () => revoke.mutateAsync(),
                })
              }
              isLoading={revoke.isPending}
              loadingLabel="Revoking"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Revoke access
            </Button>
          ) : undefined
        }
        secondaryActions={undefined}
      />

      {success ? (
        <div
          role="status"
          className="rounded-[var(--vms-radius-control)] border border-[color-mix(in_srgb,var(--vms-success)_30%,transparent)] bg-[var(--vms-success-subtle)] px-4 py-3 text-sm text-[var(--vms-success)]"
        >
          {success}
        </div>
      ) : null}
      {item.status === "revoked" && hasVisitorOnSite ? (
        <div
          role="status"
          className="rounded-[var(--vms-radius-control)] border border-[color-mix(in_srgb,var(--vms-warning)_35%,transparent)] bg-[var(--vms-warning-subtle)] px-4 py-3 text-sm text-[var(--vms-ink)]"
        >
          Access is revoked. A visitor already on site remains checked in until
          an exit is recorded.
        </div>
      ) : null}
      {actionError ? (
        <div
          role="alert"
          className="rounded-[var(--vms-radius-control)] border border-[color-mix(in_srgb,var(--vms-danger)_30%,transparent)] bg-[var(--vms-danger-subtle)] px-4 py-3 text-sm text-[var(--vms-danger)]"
        >
          {actionError}
        </div>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
        <div className="space-y-4">
          <DetailPanel title="Invitation facts">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Fact
                icon={UserRound}
                label="Host"
                value={item.host_party.display_name}
              />
              <Fact
                icon={MapPin}
                label="Destination"
                value={item.destination_place.name}
                address={item.destination_place.address}
              />
              <Fact
                icon={CalendarClock}
                label="Valid from"
                value={formatDateTime(item.valid_from, access.siteTimezone)}
                machineTime={item.valid_from}
              />
              <Fact
                icon={Clock3}
                label="Valid until"
                value={formatDateTime(item.valid_to, access.siteTimezone)}
                machineTime={item.valid_to}
              />
              <Fact
                label="Uses"
                value={`${item.uses_count}${item.max_uses ? ` of ${item.max_uses}` : " / unlimited"}`}
              />
              <Fact label="Invitation code" value={item.code} mono />
            </dl>
          </DetailPanel>

          <DetailPanel title={`Guests (${item.guests.length})`}>
            <ul className="divide-y divide-[var(--vms-line)]">
              {item.guests.map((guest) => (
                <li
                  key={guest.id}
                  className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <strong className="block text-sm font-semibold">
                      {guest.display_name_snapshot}
                    </strong>
                    <span className="mt-0.5 block text-xs text-[var(--vms-ink-muted)]">
                      Group suffix {guest.suffix}
                    </span>
                  </div>
                  <div className="grid justify-items-end gap-1 text-xs text-[var(--vms-ink-muted)]">
                    {guest.email_snapshot ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        {guest.email_snapshot}
                      </span>
                    ) : null}
                    {guest.phone_snapshot ? (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {guest.phone_snapshot}
                      </span>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </DetailPanel>
        </div>

        <aside className="space-y-4">
          <DetailPanel title="Access history" icon={History}>
            {events.isPending ? (
              <div
                className="space-y-2"
                role="status"
                aria-label="Loading checkpoint history"
              >
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : events.isError ? (
              <PartialError
                message={parseApiError(events.error).message}
                retry={() => events.refetch()}
              />
            ) : events.data?.items.length ? (
              <ol className="space-y-3">
                {events.data.items.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    timeZone={access.siteTimezone}
                  />
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--vms-ink-muted)]">
                No checkpoint events have been recorded for this invitation.
              </p>
            )}
          </DetailPanel>

          <DetailPanel title="Visit sessions">
            {sessions.isPending ? (
              <Skeleton className="h-16 w-full" />
            ) : sessions.isError ? (
              <PartialError
                message={parseApiError(sessions.error).message}
                retry={() => sessions.refetch()}
              />
            ) : sessions.data?.items.length ? (
              <ol className="space-y-3">
                {sessions.data.items.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    timeZone={access.siteTimezone}
                  />
                ))}
              </ol>
            ) : (
              <p className="text-sm text-[var(--vms-ink-muted)]">
                No visit session has started yet.
              </p>
            )}
          </DetailPanel>
        </aside>
      </section>

      <DetailPanel title="Visitor journey">
        <p className="mb-4 text-xs text-[var(--vms-ink-muted)]">
          Follow one visitor at a time: the checkpoint route with unreached
          gates greyed out, then every scan recorded for that visitor.
        </p>
        <VisitorJourneyPanel
          guests={item.guests}
          events={events.data?.items ?? []}
          timeZone={access.siteTimezone}
          gates={(gates.data?.items ?? []).filter(
            (gate) =>
              !item.site_id || !gate.site_id || gate.site_id === item.site_id,
          )}
          loading={events.isPending}
          error={events.isError ? parseApiError(events.error).message : null}
          onRetry={() => void events.refetch()}
        />
      </DetailPanel>

      {confirmationDialog}
    </main>
  );
}

function DetailPanel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <div className="flex items-center gap-2 border-b border-[var(--vms-line)] px-4 py-3">
        {Icon ? (
          <Icon
            className="h-4 w-4 text-[var(--vms-ink-muted)]"
            aria-hidden="true"
          />
        ) : null}
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </section>
  );
}

function Fact({
  icon: Icon,
  label,
  value,
  address,
  machineTime,
  mono = false,
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
  address?: string;
  machineTime?: string;
  mono?: boolean;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-[var(--vms-ink-muted)]">
        {Icon ? <Icon className="h-3.5 w-3.5" aria-hidden="true" /> : null}
        {label}
      </dt>
      <dd
        className={mono ? "mt-1 break-all font-mono text-sm" : "mt-1 text-sm"}
      >
        {machineTime ? <time dateTime={machineTime}>{value}</time> : value}
      </dd>
      {address ? (
        <dd className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
          {address}
        </dd>
      ) : null}
    </div>
  );
}

function EventRow({
  event,
  timeZone,
}: {
  event: CheckpointEvent;
  timeZone?: string | null;
}) {
  return (
    <li className="border-l-2 border-[var(--vms-line-strong)] pl-3">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-xs font-semibold capitalize">
          {event.direction} {event.outcome}
        </strong>
        <Badge variant={event.outcome === "allowed" ? "success" : "danger"}>
          {event.outcome}
        </Badge>
      </div>
      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
        {formatDateTime(event.occurred_at, timeZone)} · {event.reason_code}
      </p>
    </li>
  );
}

function SessionRow({
  session,
  timeZone,
}: {
  session: VisitSession;
  timeZone?: string | null;
}) {
  return (
    <li className="flex items-start justify-between gap-3 border-b border-[var(--vms-line)] pb-3 last:border-0 last:pb-0">
      <div>
        <strong className="text-xs font-semibold">
          Visit {session.sequence_number}
        </strong>
        <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
          {formatDateTime(session.started_at, timeZone)}
        </p>
      </div>
      <Badge variant={session.status === "active" ? "warning" : "neutral"}>
        {humanize(session.status)}
      </Badge>
    </li>
  );
}

function PartialError({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="text-sm text-[var(--vms-danger)]" role="alert">
      <p>{message}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        onClick={retry}
      >
        Retry
      </Button>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <main
      className="space-y-5"
      role="status"
      aria-label="Loading invitation detail"
    >
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(320px,.75fr)]">
        <Skeleton className="h-80 w-full" />
        <Skeleton className="h-80 w-full" />
      </div>
    </main>
  );
}

function DetailError({
  title,
  detail,
  retry,
}: {
  title: string;
  detail: string;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--vms-radius-surface)] border border-[color-mix(in_srgb,var(--vms-danger)_30%,transparent)] bg-[var(--vms-danger-subtle)] p-5 text-sm text-[var(--vms-danger)]"
    >
      <strong>{title}</strong>
      <p className="mt-1">{detail}</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-4"
        onClick={retry}
      >
        Retry
      </Button>
    </div>
  );
}
