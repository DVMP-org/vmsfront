"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Clock3,
  Fingerprint,
  MapPin,
  ShieldCheck,
} from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageHeader } from "@/components/ui/PageHeader";
import { checkpointsApi, type Passage } from "@/features/checkpoints/api";
import { useSiteAccess } from "@/features/context/use-site-access";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";

function readable(value?: string | null) {
  return humanize(value || "Not recorded");
}

function DetailSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: typeof Clock3;
  children: ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <header className="flex items-start gap-3 border-b border-[var(--vms-line)] px-5 py-4">
        <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
            {description}
          </p>
        </div>
      </header>
      <dl className="grid gap-x-8 px-5 py-1 sm:grid-cols-2">{children}</dl>
    </section>
  );
}

function Field({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="grid min-w-0 gap-1 border-b border-[var(--vms-line)] py-3 last:border-0 sm:[&:nth-last-child(2)]:border-0">
      <dt className="text-xs text-[var(--vms-ink-muted)]">{label}</dt>
      <dd
        className={`m-0 break-words text-sm font-medium ${mono ? "font-mono text-xs" : ""}`}
      >
        {value}
      </dd>
    </div>
  );
}

function EventSummary({
  event,
  timeZone,
}: {
  event: Passage;
  timeZone?: string | null;
}) {
  const granted = event.outcome === "allowed";
  return (
    <section className="overflow-hidden rounded-lg border border-[var(--vms-line)] bg-[var(--vms-surface)]">
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex min-w-0 items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
            <Fingerprint className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold">
                {event.person_name || "Unknown credential"}
              </h2>
              <Badge variant={granted ? "success" : "danger"}>
                {granted ? "Granted" : "Denied"}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              {event.direction === "entry" ? "Check in" : "Check out"} ·{" "}
              {readable(event.subject_type)}
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--vms-ink-muted)]">
              <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
              <time dateTime={event.occurred_at}>
                {formatDateTime(event.occurred_at, timeZone)}
              </time>
            </p>
          </div>
        </div>
        <div className="rounded-md bg-[var(--vms-surface-subtle)] px-4 py-3 sm:min-w-56">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--vms-ink-muted)]">
            State transition
          </p>
          <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
            {readable(event.state_before)}
            <ArrowRight
              className="h-4 w-4 shrink-0 text-[var(--vms-ink-muted)]"
              aria-hidden="true"
            />
            {readable(event.state_after)}
          </p>
        </div>
      </div>
      {!granted ? (
        <div className="flex items-start gap-2 border-t border-[var(--vms-line)] bg-[var(--vms-danger-subtle)] px-5 py-3 text-sm text-[var(--vms-danger)]">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Access denied:</strong> {readable(event.reason_code)}
          </p>
        </div>
      ) : null}
    </section>
  );
}

function EventRecord({
  event,
  timeZone,
}: {
  event: Passage;
  timeZone?: string | null;
}) {
  return (
    <div className="space-y-4">
      <DetailSection
        title="Person and credential"
        description="Identity and credential reference associated with this access decision."
        icon={Fingerprint}
      >
        <Field
          label="Person"
          value={event.person_name || "Unknown credential"}
        />
        <Field label="Person type" value={readable(event.subject_type)} />
        <Field label="Party ID" value={event.party_id || "Not linked"} mono />
        <Field
          label="Credential type"
          value={readable(event.credential_type)}
        />
        <Field
          label="Credential reference"
          value={event.credential_reference || "Redacted"}
          mono
        />
        <Field
          label="Visit authorization ID"
          value={event.visit_authorization_id || "Not linked"}
          mono
        />
        <Field
          label="Visit session ID"
          value={event.visit_session_id || "Not linked"}
          mono
        />
        <Field
          label="Visit guest ID"
          value={event.visit_guest_id || "Not linked"}
          mono
        />
      </DetailSection>

      <DetailSection
        title="Movement and checkpoint"
        description="Where the movement was recorded and the resulting access state."
        icon={MapPin}
      >
        <Field label="Movement ID" value={event.id} mono />
        <Field
          label="Organization ID"
          value={event.organization_id || "Not recorded"}
          mono
        />
        <Field
          label="Occurred at"
          value={formatDateTime(event.occurred_at, timeZone)}
        />
        <Field
          label="Recorded at"
          value={formatDateTime(event.created_at, timeZone)}
        />
        <Field
          label="Direction"
          value={event.direction === "entry" ? "Check in" : "Check out"}
        />
        <Field label="Place" value={event.place_name || "Unknown Place"} />
        <Field label="Place ID" value={event.place_id || "Not linked"} mono />
        <Field
          label="Checkpoint"
          value={event.gate_name || "Unknown checkpoint"}
        />
        <Field label="Checkpoint ID" value={event.gate_id} mono />
        <Field label="Lane ID" value={event.lane_id || "Not recorded"} mono />
        <Field label="Next checkpoint" value={event.next_gate_name || "None"} />
        <Field
          label="Next checkpoint ID"
          value={event.next_gate_id || "None"}
          mono
        />
      </DetailSection>

      <DetailSection
        title="Decision and audit"
        description="Decision outcome, policy context and recorded operational attribution."
        icon={ShieldCheck}
      >
        <Field label="Outcome" value={readable(event.outcome)} />
        <Field label="Reason code" value={readable(event.reason_code)} />
        <Field label="State before" value={readable(event.state_before)} />
        <Field label="State after" value={readable(event.state_after)} />
        <Field
          label="Policy version"
          value={
            event.policy_version == null
              ? "Not recorded"
              : String(event.policy_version)
          }
        />
        <Field
          label="Operator"
          value={event.operator_name || "Device or system"}
        />
        <Field
          label="Operator ID"
          value={event.operator_site_employee_id || "Not recorded"}
          mono
        />
        <Field
          label="Device ID"
          value={event.device_id || "Not recorded"}
          mono
        />
        <Field
          label="Manual override"
          value={event.manual_override ? "Yes" : "No"}
        />
        <Field
          label="Override reason"
          value={event.override_reason || "Not supplied"}
        />
        <Field
          label="Idempotency key"
          value={event.idempotency_key || "Not supplied"}
          mono
        />
        <Field label="Replayed request" value={event.replayed ? "Yes" : "No"} />
      </DetailSection>
    </div>
  );
}

export function AccessEventDetail({ eventId }: { eventId: string }) {
  const { siteTimezone } = useSiteAccess();
  const query = useQuery({
    queryKey: ["access-event", eventId],
    queryFn: () => checkpointsApi.accessEvent(eventId),
  });

  if (query.isPending) {
    return (
      <main
        className="mx-auto w-full max-w-6xl space-y-5 pb-10"
        aria-busy="true"
      >
        <div className="h-4 w-36 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
        <div className="h-20 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-64 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
          <div className="h-64 animate-pulse motion-reduce:animate-none rounded-lg bg-[var(--vms-surface-subtle)]" />
        </div>
        <span className="sr-only" role="status">
          Loading movement details
        </span>
      </main>
    );
  }

  if (query.isError) {
    return (
      <main className="mx-auto w-full max-w-6xl space-y-5 pb-10">
        <Link
          href="/admin/passages"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-ink)] hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to movement
          logs
        </Link>
        <InlineAlert
          tone="danger"
          title="Movement details could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              isLoading={query.isFetching}
              onClick={() => void query.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(query.error).message}
        </InlineAlert>
      </main>
    );
  }

  const event = query.data;
  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 pb-10">
      <Link
        href="/admin/passages"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--vms-ink)] hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to movement
        logs
      </Link>
      <PageHeader
        eyebrow="Site administration · Access operations"
        title="Movement record"
        description="Complete access decision and audit information for this movement."
        metadata={
          <Badge variant={event.outcome === "allowed" ? "success" : "danger"}>
            {readable(event.outcome)}
          </Badge>
        }
      />
      <EventSummary event={event} timeZone={siteTimezone} />
      <EventRecord event={event} timeZone={siteTimezone} />
      {event.manual_override ? (
        <InlineAlert tone="warning" title="Manual override recorded">
          {event.override_reason || "No override reason was supplied."}
        </InlineAlert>
      ) : null}
      <div className="flex items-center gap-2 text-xs text-[var(--vms-ink-muted)]">
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Event data is read from the access history record and cannot be edited
        here.
      </div>
    </main>
  );
}
