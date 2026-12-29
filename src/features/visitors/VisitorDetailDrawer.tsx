"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowUpRight, Mail, Phone, UserRound } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { Badge } from "@/components/ui/Badge";
import { VisitorJourneyPanel } from "@/features/access-journey/VisitorJourneyPanel";
import { checkpointsApi } from "@/features/checkpoints/api";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { invitationRegisterApi } from "@/features/invitation-register/api";

import { visitorStatusLabel, visitorStatusVariant } from "./lib";

/** Guest-focused details opened from a single visitor register row. */
export function VisitorDetailDrawer({
  invitationId,
  guestId,
  visitorStatus,
  authorizationStatus,
  siteTimezone,
  onClose,
}: {
  invitationId: string | null;
  guestId: string | null;
  visitorStatus: string;
  authorizationStatus: string;
  siteTimezone?: string | null;
  onClose: () => void;
}) {
  const detail = useQuery({
    queryKey: ["admin-invitation-detail", invitationId],
    queryFn: () => invitationRegisterApi.get(invitationId as string),
    enabled: Boolean(invitationId && guestId),
    retry: false,
  });
  const invitation = detail.data;
  const guest = invitation?.guests.find((item) => item.id === guestId);
  const guestHasJourney =
    Boolean(guest?.has_checked_in) || guest?.state === "checked_in";

  const events = useQuery({
    queryKey: ["admin-invitation-events", invitationId],
    queryFn: () => invitationRegisterApi.events(invitationId as string),
    enabled: Boolean(invitationId && guestHasJourney),
    retry: false,
  });
  const gates = useQuery({
    queryKey: ["journey-gates", invitation?.site_id],
    queryFn: () => checkpointsApi.gates(1, ""),
    enabled: Boolean(invitation?.site_id && guestHasJourney),
    retry: false,
  });

  const effectiveVisitorStatus =
    guest?.state === "checked_in" ? "checked_in" : visitorStatus;
  const visitorCode =
    invitation && guest ? `${invitation.code}-${guest.suffix}` : null;

  return (
    <Drawer
      isOpen={Boolean(invitationId && guestId)}
      onClose={onClose}
      title={guest?.display_name_snapshot ?? "Visitor"}
      description={
        invitation && guest
          ? `${visitorCode} · ${invitation.destination_place?.name ?? "Site"}`
          : "Visitor details"
      }
      className="max-w-xl"
    >
      {detail.isPending ? (
        <div role="status" className="space-y-3 p-5">
          <div className="h-4 w-2/3 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
          <div className="h-4 w-1/2 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
          <div className="h-24 w-full animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
        </div>
      ) : detail.isError ? (
        <div
          role="alert"
          className="space-y-3 p-5 text-sm text-[var(--vms-danger)]"
        >
          <p>{parseApiError(detail.error).message}</p>
          <Button variant="outline" size="sm" onClick={() => detail.refetch()}>
            Retry
          </Button>
        </div>
      ) : invitation && guest ? (
        <div className="flex min-h-full flex-col gap-5 p-5">
          <section
            aria-label="Visitor profile"
            className="flex items-start gap-3 rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-[var(--vms-ink)]">
                {guest.display_name_snapshot}
              </p>
              <p className="mt-0.5 font-mono text-xs text-[var(--vms-ink-muted)]">
                {visitorCode}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant={visitorStatusVariant(effectiveVisitorStatus)}>
                  {visitorStatusLabel({ status: effectiveVisitorStatus })}
                </Badge>
                {invitation.status === "revoked" ||
                authorizationStatus === "revoked" ? (
                  <Badge variant="danger">Access revoked</Badge>
                ) : null}
              </div>
              {effectiveVisitorStatus === "checked_in" &&
              (invitation.status === "revoked" ||
                authorizationStatus === "revoked") ? (
                <p className="mt-2 text-sm text-[var(--vms-ink-muted)]">
                  Future access is blocked. The visitor remains on site until an
                  exit is recorded.
                </p>
              ) : null}
            </div>
          </section>

          <section aria-label="Visitor contact" className="space-y-2">
            <h3 className="text-sm font-semibold">Contact</h3>
            {guest.email_snapshot || guest.phone_snapshot ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {guest.email_snapshot ? (
                  <Fact
                    label="Email"
                    value={guest.email_snapshot}
                    icon={<Mail className="h-3.5 w-3.5" aria-hidden="true" />}
                  />
                ) : null}
                {guest.phone_snapshot ? (
                  <Fact
                    label="Phone"
                    value={guest.phone_snapshot}
                    icon={<Phone className="h-3.5 w-3.5" aria-hidden="true" />}
                  />
                ) : null}
              </div>
            ) : (
              <p className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-2.5 text-sm text-[var(--vms-ink-muted)]">
                No contact details were provided.
              </p>
            )}
          </section>

          <section aria-label="Visit details" className="space-y-2">
            <h3 className="text-sm font-semibold">Visit details</h3>
            <dl className="grid gap-2 sm:grid-cols-2">
              <Fact label="Host" value={invitation.host_party.display_name} />
              <Fact
                label="Destination"
                value={invitation.destination_place?.name ?? "Site"}
              />
              <Fact
                label="Access starts"
                value={formatDateTime(invitation.valid_from, siteTimezone)}
              />
              <Fact
                label="Access ends"
                value={formatDateTime(invitation.valid_to, siteTimezone)}
              />
              <Fact
                label="Purpose"
                value={invitation.purpose || "Not stated"}
              />
            </dl>
          </section>

          <Link
            href={`/admin/invitations/${invitation.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
          >
            Open invitation
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          {guestHasJourney ? (
            <section aria-label="Visitor journey">
              <h3 className="text-sm font-semibold">Journey and scans</h3>
              <p className="mt-0.5 text-xs text-[var(--vms-ink-muted)]">
                Checkpoint progress and recorded scans for this visitor.
              </p>
              <div className="mt-3">
                <VisitorJourneyPanel
                  guests={[guest]}
                  events={events.data?.items ?? []}
                  timeZone={siteTimezone}
                  gates={(gates.data?.items ?? []).filter(
                    (gate) =>
                      !invitation.site_id ||
                      !gate.site_id ||
                      gate.site_id === invitation.site_id,
                  )}
                  loading={events.isPending}
                  error={
                    events.isError ? parseApiError(events.error).message : null
                  }
                  onRetry={() => void events.refetch()}
                  initialGuestId={guest.id}
                />
              </div>
            </section>
          ) : null}

          <div className="mt-auto flex justify-end border-t border-[var(--vms-line)] pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : invitation ? (
        <div role="alert" className="p-5 text-sm text-[var(--vms-ink-muted)]">
          This visitor is no longer attached to the selected invitation.
        </div>
      ) : null}
    </Drawer>
  );
}

function Fact({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] px-3 py-2.5">
      <dt className="text-xs text-[var(--vms-ink-muted)]">{label}</dt>
      <dd className="mt-1 flex items-start gap-1.5 break-words text-sm font-medium">
        {icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
        {value}
      </dd>
    </div>
  );
}
