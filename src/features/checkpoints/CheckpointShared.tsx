"use client";

import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import { useAuthStore } from "@/store/auth-store";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { formatDateTime, formatTime } from "@/lib/datetime";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  AccessLane,
  AccessSimulationResponse,
} from "@/services/access-control-service";
import { Passage } from "./api";
import { reasonMessage } from "./reasons";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { workspacePermissions } from "@/features/context/api";
import { commandStatusLabel } from "./checkpointUtils";
import "./styles.css";

export function useCheckpointContext() {
  const org = useAppStore((s) => s.organization);
  const user = useAuthStore((s) => s.user);
  const site = useAppStore((s) => s.selectedSite);
  return `${org?.id}:${user?.id}:${site?.id}`;
}

export function useAccess() {
  const context = useCheckpointContext();
  const workspace = useWorkspaceContext();
  return {
    context,
    workspace,
    allowed: (permission: string) => {
      const permissions = workspacePermissions(workspace.data);
      return permissions.some((grant) => {
        if (grant === "*") return true;
        if (grant.endsWith(".*")) {
          return permission.startsWith(grant.slice(0, -1));
        }
        return grant === permission;
      });
    },
  };
}

export function Failure({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-4 text-sm text-[var(--vms-danger)]"
    >
      <p className="font-semibold">{parseApiError(error).message}</p>
      <Button variant="outline" size="sm" className="mt-3" onClick={retry}>
        Retry
      </Button>
    </div>
  );
}

export function Outcome({
  event,
  siteTimezone,
}: {
  event: Passage;
  siteTimezone?: string | null;
}) {
  const allowed = event.outcome === "allowed";
  return (
    <section
      className={`checkpoint-outcome ${event.outcome} rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5`}
      aria-label="Passage result"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
            Recorded decision
          </p>
          <h2 className="mt-1 text-xl font-semibold">
            {event.person_name || "Credential holder"} ·{" "}
            {event.direction === "entry" ? "Check-in" : "Checkout"}
          </h2>
        </div>
        <Badge variant={allowed ? "success" : "danger"}>
          {allowed ? "Allowed" : "Denied"}
        </Badge>
      </div>
      <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
        {reasonMessage(event.reason_code)}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-[var(--vms-ink-muted)]">Destination</dt>
          <dd className="mt-1 font-semibold">
            {event.place_name || "Current Place"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--vms-ink-muted)]">Access state</dt>
          <dd className="mt-1 font-semibold">
            {humanize(event.state_before || "unknown")} to{" "}
            {humanize(event.state_after || "unknown")}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--vms-ink-muted)]">Checkpoint</dt>
          <dd className="mt-1 font-semibold">
            {event.gate_name || "Current checkpoint"}
          </dd>
        </div>
      </dl>
      <time
        className="mt-1 block text-xs text-[var(--vms-ink-muted)]"
        dateTime={event.occurred_at}
      >
        {formatDateTime(event.occurred_at, siteTimezone)}
      </time>
      {event.replayed && (
        <p className="mt-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-info)]/30 bg-[var(--vms-surface-subtle)] p-3 text-sm">
          Previously recorded result recovered. No duplicate passage was
          created.
        </p>
      )}
      <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
        This is the recorded passage decision. Hardware command, acknowledgement
        and physical state are separate.
      </p>
      <Link
        className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline"
        href={`/admin/passages/${event.id}`}
      >
        Open access event
      </Link>
    </section>
  );
}

export function HardwareState({
  lane,
  simulation,
  loading,
  siteTimezone,
  onRefresh,
}: {
  lane?: AccessLane;
  simulation: AccessSimulationResponse | null;
  loading: boolean;
  siteTimezone?: string | null;
  onRefresh: () => void;
}) {
  const command = simulation?.command;
  const commandTone =
    command?.status === "completed"
      ? "success"
      : command?.status === "acknowledged" || command?.status === "pending"
        ? "warning"
        : command?.status === "rejected" ||
            command?.status === "offline" ||
            command?.status === "timed_out"
          ? "danger"
          : "neutral";
  return (
    <section
      className="checkpoint-hardware rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-5"
      aria-label="Hardware status"
    >
      <header>
        <div>
          <h2 className="text-lg font-semibold">Decision to physical state</h2>
          <p className="text-sm text-[var(--vms-ink-muted)]">
            These are separate states. Only a completed device report confirms
            the door or barrier moved.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          isLoading={loading}
          onClick={onRefresh}
        >
          {loading ? "Refreshing…" : "Refresh hardware"}
        </Button>
      </header>
      <div className="checkpoint-hardware-grid">
        <div>
          <span>1. Policy decision</span>
          <strong>{simulation?.decision.outcome || "Not created"}</strong>
          <small>
            {simulation?.decision.reason_code || "No access decision"}
          </small>
        </div>
        <div>
          <span>2. Device command</span>
          <strong>{command?.action || "None"}</strong>
          <small>{commandStatusLabel(command)}</small>
          <Badge variant={commandTone} className="mt-2">
            {command?.status ? humanize(command.status) : "Not dispatched"}
          </Badge>
        </div>
        <div>
          <span>3. Acknowledgement</span>
          <strong>
            {command?.acknowledged_at ? "Received" : "Not received"}
          </strong>
          <small>
            {command?.acknowledged_at
              ? formatTime(command.acknowledged_at, siteTimezone)
              : "Awaiting device confirmation"}
          </small>
        </div>
        <div>
          <span>4. Observed physical state</span>
          <strong>{lane?.observed_state || "Unknown"}</strong>
          <small>
            Device report
            {lane?.last_seen_at
              ? ` · ${formatTime(lane.last_seen_at, siteTimezone)}`
              : ""}
          </small>
        </div>
      </div>
      {command?.status === "offline" || lane?.availability === "offline" ? (
        <p
          className="checkpoint-fail-safe mt-4 rounded-[var(--vms-radius-control)] border border-[var(--vms-warning)]/40 bg-[var(--vms-warning-subtle)] p-3 text-sm font-semibold text-[var(--vms-warning)]"
          role="status"
        >
          Fail-safe active: the decision may be recorded, but no physical action
          was confirmed. Follow the site&apos;s manual access procedure.
        </p>
      ) : null}
    </section>
  );
}
