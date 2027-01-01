"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  LogIn,
  LogOut,
  QrCode,
  RefreshCcw,
  ScanLine,
  TriangleAlert,
  UserRound,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatTime } from "@/lib/datetime";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import {
  AccessLane,
  AccessSimulationResponse,
  accessControlService,
} from "@/services/access-control-service";
import {
  checkpointsApi,
  Passage,
  PassageInput,
  type CheckpointConsoleContext,
  type CredentialPreview,
} from "./api";
import { passageMessage, reasonMessage } from "./reasons";
import {
  Failure,
  HardwareState,
  useAccess,
  useCheckpointContext,
} from "./CheckpointShared";
import {
  consoleInitials,
  createIdempotencyKey,
  credentialFieldValue,
  guestStateLabel,
  guestStateVariant,
  hasUnresolvedCheckpoint,
  isSignedCredential,
  loadQueuedPassages,
  movementLabel,
  outcomeVariant,
  queueStorageKey,
  shortDate,
  type QueuedPassage,
} from "./checkpointUtils";
import { ScannerOverlay } from "./QrScanner";
import "./styles.css";

export function CheckpointConsole({
  staffMode = false,
}: {
  staffMode?: boolean;
} = {}) {
  const context = useCheckpointContext();
  const checkpoint = useQuery({
    queryKey: ["checkpoint-console", context],
    queryFn: () => checkpointsApi.console(),
    retry: false,
  });
  return (
    <Console
      key={`${context}:${checkpoint.data?.id ?? "unassigned"}`}
      gate={checkpoint}
      context={context}
      showBack={!staffMode}
      staffMode={staffMode}
    />
  );
}

export function CheckpointConsoleHub() {
  return <CheckpointConsole staffMode />;
}

function Console({
  gate,
  context,
  showBack,
  staffMode = false,
}: {
  gate: UseQueryResult<CheckpointConsoleContext, Error>;
  context: string;
  showBack: boolean;
  staffMode?: boolean;
}) {
  const gateId = gate.data?.id ?? "unassigned";
  const access = useAccess();
  const siteTimezone = access.workspace.data?.site_timezone;
  const client = useQueryClient();
  const [code, setCode] = useState("");
  const [displayCode, setDisplayCode] = useState("");
  const [lookupCode, setLookupCode] = useState("");
  const [pickedGuest, setPickedGuest] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [direction, setDirection] = useState<"" | "entry" | "exit">("");
  const [intent, setIntent] = useState<PassageInput | null>(null);
  const [result, setResult] = useState<Passage | null>(null);
  const [simulation, setSimulation] = useState<AccessSimulationResponse | null>(
    null,
  );
  const [selectedLaneId, setSelectedLaneId] = useState("");
  const [online, setOnline] = useState(true);
  const noAssignment = gate.isError && hasUnresolvedCheckpoint(gate.error);
  const checkpointReady = gate.isSuccess && !!gate.data;
  // The selected-checkpoint context is available only to active Site managers
  // with checkpoint_events.record; the server projects can_record accordingly.
  const readOnly = checkpointReady && gate.data.can_record === false;
  const canRecord =
    checkpointReady &&
    gate.data.can_record !== false &&
    (online || gate.data.offline_policy !== "deny");
  const canAssignCheckpoint =
    !staffMode &&
    (access.allowed("gates.update") || access.allowed("places.update"));
  const storageKey = queueStorageKey(context, gateId);
  const [queued, setQueued] = useState<QueuedPassage[]>(() =>
    loadQueuedPassages(storageKey),
  );
  const [queueNotice, setQueueNotice] = useState("");
  const [manualOverride, setManualOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const lanes = useMemo<AccessLane[]>(
    () => gate.data?.lanes ?? [],
    [gate.data?.lanes],
  );
  const selectedLane =
    lanes.find((lane) => lane.id === selectedLaneId) || lanes[0];
  const recentScans = useQuery({
    queryKey: ["checkpoint-recent-scans", context, gateId],
    queryFn: () => checkpointsApi.history(gateId, 1),
    enabled: checkpointReady && !staffMode,
  });
  const mutation = useMutation({
    mutationFn: async (body: PassageInput) => {
      const event = await checkpointsApi.record(gateId, body);
      const access = selectedLane
        ? await accessControlService.simulateDecision(selectedLane.id, {
            idempotency_key: `${body.idempotency_key}:access`,
            checkpoint_event_id: event.id,
            outcome: event.outcome === "allowed" ? "allowed" : "denied",
            reason_code: event.reason_code,
            command_action: "open",
            timeout_seconds: 15,
          })
        : null;
      return { event, access };
    },
    onSuccess: ({ event, access }, body) => {
      setResult(event);
      setSimulation(access);
      setQueued((current) =>
        current.filter(
          (item) => item.input.idempotency_key !== body.idempotency_key,
        ),
      );
      setQueueNotice("");
      setIntent(null);
      client.invalidateQueries({ queryKey: ["access-events"] });
      client.invalidateQueries({ queryKey: ["access-presence"] });
      client.invalidateQueries({ queryKey: ["staff", "movement-log"] });
      client.invalidateQueries({
        queryKey: ["checkpoint-recent-scans", context, gateId],
      });
      client.invalidateQueries({ queryKey: ["checkpoint-console", context] });
    },
  });
  const passageError = mutation.isError ? parseApiError(mutation.error) : null;
  const mappedPassageError = passageError
    ? mapApiFieldErrors(passageError.fieldErrors, {
        credential: "checkpoint-credential",
        lane_id: "checkpoint-lane",
        override_reason: "checkpoint-override-reason",
        manual_override: "checkpoint-override-reason",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const passageFieldErrors = mappedPassageError.errors;
  const passageAlert =
    passageError &&
    (mappedPassageError.hasUnmappedErrors ||
      !Object.keys(passageFieldErrors).length)
      ? passageError.message
      : null;
  useEffect(() => {
    const update = () => setOnline(window.navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  useEffect(() => {
    window.localStorage.setItem(storageKey, JSON.stringify(queued));
  }, [queued, storageKey]);
  useEffect(() => {
    if (!selectedLaneId && lanes.length) {
      setSelectedLaneId(
        lanes.find((lane) => lane.availability === "online")?.id || lanes[0].id,
      );
    }
  }, [lanes, selectedLaneId]);
  useEffect(() => {
    const timer = window.setTimeout(() => setLookupCode(code.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [code]);
  const preview = useQuery({
    queryKey: ["checkpoint-preview", context, gateId, lookupCode, pickedGuest],
    queryFn: () =>
      checkpointsApi.preview(
        {
          credential: lookupCode,
          ...(pickedGuest ? { guest_suffix: pickedGuest } : {}),
        },
        gate.data?.id,
      ),
    enabled:
      lookupCode.length >= 4 &&
      !intent &&
      !result &&
      !mutation.isPending &&
      checkpointReady &&
      online,
    retry: false,
    staleTime: 15_000,
    // Keep the last answer visible while the chosen visitor is re-checked so
    // the panel does not blank and flash a stale blocking reason.
    placeholderData: keepPreviousData,
  });
  useEffect(() => {
    if (
      !preview.data ||
      preview.isPlaceholderData ||
      lookupCode !== code.trim()
    ) {
      return;
    }
    setDisplayCode(credentialFieldValue(code, preview.data));
  }, [code, lookupCode, preview.data, preview.isPlaceholderData]);
  const candidate: CredentialPreview | undefined = preview.data;
  const guests = candidate?.guests ?? [];
  const selectedGuest = pickedGuest ?? candidate?.selected_guest_suffix ?? null;
  const activeGuest =
    guests.find((guest) => guest.suffix === selectedGuest) ??
    (guests.length === 1 ? guests[0] : undefined);
  const candidateSubject =
    activeGuest?.display_name ||
    candidate?.person_name ||
    (candidate?.subject_type === "site_employee"
      ? "This employee"
      : "This visitor");
  useEffect(() => {
    setPickedGuest(null);
  }, [lookupCode]);
  const needsGuest =
    Boolean(candidate?.requires_guest_selection) && !selectedGuest;
  // Without a preview (offline queueing or a pending lookup) the server stays
  // the authority, so the actions are only blocked by an explicit decision.
  const canCheckIn =
    !needsGuest &&
    (candidate ? candidate.can_check_in || manualOverride : true);
  const canCheckOut =
    !needsGuest &&
    (candidate ? candidate.can_check_out || manualOverride : true);
  const currentCheckpointName =
    result?.gate_name || gate.data?.name || undefined;
  useEffect(() => {
    if (
      !online ||
      mutation.isPending ||
      intent ||
      !queued.length ||
      !checkpointReady
    ) {
      return;
    }
    const next = queued[0];
    setIntent(next.input);
    mutation.mutate(next.input);
  }, [checkpointReady, intent, mutation, online, queued]);
  function recordPassage(nextDirection?: "entry" | "exit") {
    if (intent || mutation.isPending) return;
    if (!checkpointReady) {
      setQueueNotice(
        "Assign a checkpoint before scanning or recording a passage.",
      );
      return;
    }
    if (needsGuest) {
      setQueueNotice(
        "Choose which visitor is passing before you check in or out.",
      );
      return;
    }
    const resolvedDirection = nextDirection || direction || undefined;
    const body: PassageInput = {
      credential: code.trim(),
      ...(selectedGuest ? { guest_suffix: selectedGuest } : {}),
      ...(resolvedDirection ? { direction: resolvedDirection } : {}),
      ...(selectedLane ? { lane_id: selectedLane.id } : {}),
      ...(manualOverride
        ? {
            manual_override: true,
            override_reason: overrideReason.trim(),
          }
        : {}),
      idempotency_key: createIdempotencyKey(),
    };
    if (!online) {
      if (!gate.data || gate.data.offline_policy === "deny") {
        setQueueNotice(
          "This checkpoint requires a server connection before any access transition can be recorded.",
        );
        return;
      }
      setQueued((current) => [
        ...current,
        { input: body, queued_at: new Date().toISOString() },
      ]);
      setQueueNotice(
        "Queued locally. It remains provisional until reconnect and server confirmation.",
      );
      setCode("");
      setDisplayCode("");
      return;
    }
    setIntent(body);
    mutation.mutate(body);
  }

  return (
    <main className="checkpoint-page checkpoint-console-page">
      <PageHeader
        eyebrow="Access operations"
        title="Check-in console"
        description="Validate access at the selected checkpoint."
        breadcrumbs={
          showBack ? (
            <Link
              href="/admin/gates"
              className="mb-3 inline-flex min-h-11 items-center text-sm font-medium text-[var(--vms-ink-muted)] transition-colors hover:text-[var(--vms-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              Back to gates
            </Link>
          ) : null
        }
      />

      {gate.isError && !noAssignment ? (
        <Failure error={gate.error} retry={() => gate.refetch()} />
      ) : null}
      <section
        className="checkpoint-console-status"
        aria-label="Checkpoint connection and readiness"
        role="status"
      >
        <div>
          <ScanLine aria-hidden="true" />
          <span>
            <small>Active checkpoint</small>
            <strong>
              {gate.data?.name ||
                (gate.isPending
                  ? "Loading checkpoint…"
                  : "No checkpoint assigned")}
            </strong>
          </span>
        </div>
        <div>
          <UserRound aria-hidden="true" />
          <span>
            <small>Assigned operator</small>
            <strong>
              {gate.isPending
                ? "Checking assignment"
                : gate.isError && !noAssignment
                  ? "Unable to verify"
                  : gate.data?.operator_name || "Not assigned"}
            </strong>
          </span>
        </div>
        <div>
          {online ? (
            <Wifi aria-hidden="true" />
          ) : (
            <WifiOff aria-hidden="true" />
          )}
          <span>
            <small>Server connection</small>
            <strong className={online ? "online" : "offline"}>
              {!online
                ? "Browser offline"
                : gate.isPending
                  ? "Checking server"
                  : gate.isError && !noAssignment
                    ? "Unable to verify"
                    : "Server connected"}
            </strong>
          </span>
        </div>
        <div>
          <CheckCircle2 aria-hidden="true" />
          <span>
            <small>Readiness</small>
            <strong>
              {gate.isPending
                ? "Checking assignment"
                : noAssignment
                  ? "Checkpoint unavailable"
                  : !checkpointReady
                    ? "Not ready"
                    : readOnly
                      ? "View only"
                      : !online
                        ? gate.data.offline_policy === "deny"
                          ? "Connection required"
                          : "Provisional queue only"
                        : "Ready to scan"}
            </strong>
          </span>
        </div>
      </section>
      {noAssignment ? (
        <InlineAlert
          tone="warning"
          title="No checkpoint to open"
          action={
            canAssignCheckpoint ? (
              <Link
                href="/admin/gates"
                className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline"
              >
                Open checkpoints
              </Link>
            ) : undefined
          }
        >
          This Site has no checkpoint available to this console, or it has
          several and none is selected. Open the checkpoint you are operating
          from the checkpoints page, or ask a Site manager to assign an
          operator.
        </InlineAlert>
      ) : null}
      {readOnly ? (
        <InlineAlert
          tone="info"
          title="Only assigned operators can record"
          action={
            canAssignCheckpoint ? (
              <Link
                href="/admin/gates"
                className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-[var(--vms-action)] underline-offset-4 hover:underline"
              >
                Assign an operator
              </Link>
            ) : undefined
          }
        >
          You can see this checkpoint, but only the operator assigned to it can
          record entries and exits.
        </InlineAlert>
      ) : null}
      {queued.length ? (
        <section className="checkpoint-queue" aria-live="polite">
          <strong>
            {queued.length} provisional{" "}
            {queued.length === 1 ? "passage" : "passages"} queued
          </strong>
          <p>
            These are not checked in. Keep this device online until the server
            confirms each result.
          </p>
          {queueNotice ? <p>{queueNotice}</p> : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={
              !online || !checkpointReady || mutation.isPending || !!intent
            }
            onClick={() => {
              const next = queued[0];
              if (!next) return;
              setIntent(next.input);
              mutation.mutate(next.input);
            }}
          >
            {online ? "Verify next queued passage" : "Waiting for connection"}
          </Button>
        </section>
      ) : null}
      <form
        className="checkpoint-console-grid"
        onSubmit={(e) => {
          e.preventDefault();
          recordPassage();
        }}
      >
        <fieldset
          disabled={
            !checkpointReady || !!intent || mutation.isPending || !!result
          }
          aria-describedby="checkpoint-readiness-help"
          className="checkpoint-console-fields"
        >
          <p id="checkpoint-readiness-help" className="sr-only">
            {checkpointReady
              ? "Credential entry is available for the selected checkpoint."
              : "Credential entry is unavailable until the selected checkpoint context loads."}
          </p>
          <section className="checkpoint-scan-panel">
            <header>
              <span>
                <ScanLine aria-hidden="true" />
              </span>
              <div>
                <h2>Scan or enter credential</h2>
                <p>
                  Invitation ID, group invitation ID or badge code. The suffix
                  is derived automatically.
                </p>
              </div>
            </header>
            <div className="checkpoint-credential-entry">
              <Field
                id="checkpoint-credential"
                label="Credential ID"
                description="Invitation passes show their invitation ID here. Party and employee badges show their badge code."
                required
                error={passageFieldErrors["checkpoint-credential"]}
              >
                {(control) => (
                  <div className="flex items-center gap-2">
                    <input
                      {...control}
                      aria-label="Credential"
                      value={displayCode}
                      maxLength={2048}
                      onChange={(e) => {
                        const value = e.target.value;
                        setCode(value);
                        setDisplayCode(
                          isSignedCredential(value)
                            ? "Reading invitation…"
                            : value,
                        );
                        if (mutation.isError) mutation.reset();
                      }}
                      autoComplete="off"
                      autoCapitalize="none"
                      placeholder="INV-123456 or EMP-…"
                      className={fieldControlClassName}
                    />
                    <button
                      type="button"
                      onClick={() => setScannerOpen(true)}
                      aria-label="Scan QR code"
                      title="Scan QR code"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--vms-radius-control)] border border-[var(--vms-line-strong)] bg-[var(--vms-surface)] text-[var(--vms-ink)] transition hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                    >
                      <QrCode aria-hidden="true" className="h-5 w-5" />
                    </button>
                  </div>
                )}
              </Field>
            </div>
            <div className="checkpoint-scan-options">
              <Field
                id="checkpoint-lane"
                label="Door or barrier"
                error={passageFieldErrors["checkpoint-lane"]}
              >
                {(control) => (
                  <select
                    {...control}
                    aria-label="Door or barrier"
                    value={selectedLane?.id || ""}
                    onChange={(e) => {
                      setSelectedLaneId(e.target.value);
                      if (mutation.isError) mutation.reset();
                    }}
                    disabled={!checkpointReady || lanes.length === 0}
                    className={fieldControlClassName}
                  >
                    {lanes.length ? (
                      lanes.map((lane) => (
                        <option key={lane.id} value={lane.id}>
                          {lane.name} · {lane.availability} ·{" "}
                          {lane.observed_state}
                        </option>
                      ))
                    ) : (
                      <option value="">No hardware lane configured</option>
                    )}
                  </select>
                )}
              </Field>
              {checkpointReady && lanes.length === 0 ? (
                <p className="text-xs text-[var(--vms-ink-muted)]">
                  No hardware lane is configured. You can record a checkpoint
                  decision, but no barrier command will be sent.
                </p>
              ) : null}
            </div>
            <details className="checkpoint-override">
              <summary>
                Authorized exception
                <span>Requires override permission and an audit reason.</span>
              </summary>
              <label>
                <input
                  type="checkbox"
                  checked={manualOverride}
                  onChange={(event) => setManualOverride(event.target.checked)}
                />
                Apply a manual checkpoint override
              </label>
              {manualOverride ? (
                <Field
                  id="checkpoint-override-reason"
                  label="Override reason"
                  required
                  error={passageFieldErrors["checkpoint-override-reason"]}
                >
                  {(control) => (
                    <textarea
                      {...control}
                      aria-label="Override reason"
                      value={overrideReason}
                      maxLength={255}
                      onChange={(event) => {
                        setOverrideReason(event.target.value);
                        if (mutation.isError) mutation.reset();
                      }}
                      className={fieldControlClassName}
                    />
                  )}
                </Field>
              ) : null}
            </details>
            <p className="checkpoint-validation-note">
              The credential is validated by the server when you choose check in
              or check out.
            </p>
          </section>

          <section
            className={cn(
              "checkpoint-result-panel",
              result?.outcome === "allowed" && "allowed",
              result?.outcome === "denied" && "denied",
            )}
            aria-label="Checkpoint result"
          >
            <div
              className={cn(
                "checkpoint-result-banner",
                result ? result.outcome : "waiting",
              )}
            >
              {result ? (
                result.outcome === "allowed" ? (
                  <CheckCircle2 aria-hidden="true" />
                ) : (
                  <XCircle aria-hidden="true" />
                )
              ) : (
                <ScanLine aria-hidden="true" />
              )}
              <div>
                <strong>
                  {result
                    ? result.outcome === "allowed"
                      ? result.direction === "entry"
                        ? "Entry permitted"
                        : "Exit permitted"
                      : "Access denied"
                    : candidate?.invitation
                      ? "Invitation recognised"
                      : candidate?.subject_type === "party" ||
                          candidate?.subject_type === "site_employee"
                        ? "Badge recognised"
                        : candidate?.blocking_reason
                          ? "Credential not usable"
                          : "Awaiting credential"}
                </strong>
                <span>
                  {result
                    ? passageMessage(result)
                    : candidate
                      ? candidate.blocking_reason && !preview.isFetching
                        ? reasonMessage(candidate.blocking_reason)
                        : `${candidate.invitation?.code || candidate.credential_reference} is ready to scan.`
                      : preview.isFetching
                        ? "Checking the credential…"
                        : "Enter or scan a credential to continue."}
                </span>
              </div>
            </div>
            {result?.replayed ? (
              <p className="checkpoint-result-replayed">
                Previously recorded passage recovered. No duplicate event was
                created.
              </p>
            ) : null}
            <div className="checkpoint-result-person">
              <span className="checkpoint-result-avatar">
                {consoleInitials(
                  result?.person_name ||
                    activeGuest?.display_name ||
                    candidate?.person_name,
                )}
              </span>
              <div>
                <h2>
                  {result?.person_name ||
                    activeGuest?.display_name ||
                    candidate?.person_name ||
                    "No credential selected"}
                </h2>
                <p>
                  {result
                    ? `${result.subject_type || "credential"} · ${
                        result.credential_reference || "reference redacted"
                      }`
                    : candidate?.invitation
                      ? `${candidate.invitation.host_name || "Host"} invited this visitor to ${candidate.invitation.place_name || "this site"}`
                      : candidate
                        ? `${candidate.subject_type} · ${candidate.credential_reference}`
                        : "Identity and invitation details appear once the credential is recognised."}
                </p>
              </div>
            </div>
            {!result && candidate?.invitation ? (
              <div className="checkpoint-invitation">
                <dl className="checkpoint-result-facts">
                  <div>
                    <dt>
                      <Clock3 aria-hidden="true" />
                      Visit window
                    </dt>
                    <dd>
                      {shortDate(candidate.invitation.valid_from, siteTimezone)}{" "}
                      – {shortDate(candidate.invitation.valid_to, siteTimezone)}
                    </dd>
                  </div>
                </dl>
                {guests.length > 1 ? (
                  <fieldset className="checkpoint-guest-picker">
                    <legend>
                      Visitors on this invitation ({guests.length}) — choose the
                      one who is passing
                    </legend>
                    <ul>
                      {guests.map((guest) => {
                        const active = guest.suffix === selectedGuest;
                        return (
                          <li key={guest.suffix}>
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => setPickedGuest(guest.suffix)}
                              className={cn(
                                "checkpoint-guest-option",
                                active && "is-active",
                              )}
                            >
                              <span className="checkpoint-result-avatar">
                                {consoleInitials(guest.display_name)}
                              </span>
                              <span>
                                <strong>{guest.display_name}</strong>
                                <small>
                                  {guest.suffix}
                                  {guest.checked_in_at
                                    ? ` · in at ${guest.checked_in_at}`
                                    : ""}
                                  {guest.next_checkpoint
                                    ? ` · next ${guest.next_checkpoint}`
                                    : ""}
                                </small>
                              </span>
                              <Badge variant={guestStateVariant(guest.state)}>
                                {guestStateLabel(guest.state)}
                              </Badge>
                              {active ? (
                                <CheckCircle2 aria-hidden="true" />
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                ) : guests.length === 1 ? (
                  <p className="checkpoint-single-guest">
                    Single visitor invited — {guests[0].display_name} (
                    {guestStateLabel(guests[0].state)}
                    {guests[0].checked_in_at
                      ? ` at ${guests[0].checked_in_at}`
                      : ""}
                    ).{" "}
                    {guests[0].next_checkpoint
                      ? `They must still pass ${guests[0].next_checkpoint}.`
                      : "No guest suffix needed."}
                  </p>
                ) : null}
                {candidate.blocking_reason &&
                !needsGuest &&
                !preview.isFetching ? (
                  <p className="checkpoint-blocking" role="status">
                    {reasonMessage(candidate.blocking_reason)}
                  </p>
                ) : null}
              </div>
            ) : null}
            <dl className="checkpoint-result-facts">
              <div>
                <dt>
                  <UserRound aria-hidden="true" />
                  Checkpoint
                </dt>
                <dd>{result?.gate_name || gate.data?.name || "—"}</dd>
              </div>
              <div>
                <dt>
                  <ScanLine aria-hidden="true" />
                  Destination
                </dt>
                <dd>
                  {result?.place_name ||
                    candidate?.invitation?.place_name ||
                    gate.data?.place_name ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>
                  <Clock3 aria-hidden="true" />
                  Direction
                </dt>
                <dd>
                  {result
                    ? result.direction === "entry"
                      ? "Check in"
                      : "Check out"
                    : candidate?.onward_required
                      ? `Proceed to ${candidate.next_checkpoint || "the next checkpoint"}`
                      : candidate?.suggested_direction
                        ? candidate.suggested_direction === "entry"
                          ? "Check in"
                          : "Check out"
                        : "Inferred by server"}
                </dd>
              </div>
              <div>
                <dt>
                  <CheckCircle2 aria-hidden="true" />
                  Access state
                </dt>
                <dd>
                  {result ? (
                    <Badge variant={guestStateVariant(result.state_after)}>
                      {guestStateLabel(result.state_after)}
                    </Badge>
                  ) : activeGuest ? (
                    <Badge variant={guestStateVariant(activeGuest.state)}>
                      {guestStateLabel(activeGuest.state)}
                    </Badge>
                  ) : (
                    "Not yet recorded"
                  )}
                </dd>
              </div>
            </dl>
            <div className="checkpoint-result-actions">
              <Button
                type="button"
                size="lg"
                disabled={
                  !code.trim() ||
                  !canRecord ||
                  !canCheckIn ||
                  (manualOverride && !overrideReason.trim()) ||
                  mutation.isPending
                }
                isLoading={mutation.isPending && direction === "entry"}
                onClick={() => {
                  setDirection("entry");
                  recordPassage("entry");
                }}
              >
                <LogIn aria-hidden="true" />
                Check in
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={
                  !code.trim() ||
                  !canRecord ||
                  !canCheckOut ||
                  (manualOverride && !overrideReason.trim()) ||
                  mutation.isPending
                }
                isLoading={mutation.isPending && direction === "exit"}
                onClick={() => {
                  setDirection("exit");
                  recordPassage("exit");
                }}
              >
                <LogOut aria-hidden="true" />
                Check out
              </Button>
            </div>
            {candidate?.onward_required && candidate.next_checkpoint ? (
              <div className="checkpoint-proceed" role="status">
                <ArrowRight aria-hidden="true" />
                <div>
                  <strong>Proceed to {candidate.next_checkpoint}</strong>
                  <span>
                    {activeGuest?.display_name || "This visitor"} has checked in
                    {activeGuest?.checked_in_at
                      ? ` at ${activeGuest.checked_in_at}`
                      : ""}{" "}
                    and must check in at {candidate.next_checkpoint}. Nothing is
                    recorded at this checkpoint.
                  </span>
                </div>
              </div>
            ) : needsGuest ? (
              <p className="checkpoint-direction-note">
                Choose a visitor from the list to continue.
              </p>
            ) : result ? (
              <p className="checkpoint-direction-note" role="status">
                Access decision recorded. Select Next person to scan again.
              </p>
            ) : candidate && !manualOverride ? (
              canCheckIn && canCheckOut ? (
                <p className="checkpoint-direction-note">
                  Both directions are available for this credential.
                </p>
              ) : canCheckIn || canCheckOut ? (
                <div className="checkpoint-direction-warning" role="status">
                  <TriangleAlert aria-hidden="true" />
                  <div>
                    <strong>
                      {canCheckIn
                        ? `${candidateSubject} is not checked in at this checkpoint yet — check in is available.`
                        : `${candidateSubject} is checked in${
                            activeGuest?.checked_in_at
                              ? ` at ${activeGuest.checked_in_at}`
                              : ""
                          } — check out is available.`}
                    </strong>
                    <span>
                      {activeGuest?.next_checkpoint &&
                      activeGuest.next_checkpoint !== currentCheckpointName
                        ? `Next required checkpoint: ${activeGuest.next_checkpoint}.`
                        : canCheckIn && activeGuest?.checked_in_at
                          ? `They have already passed ${activeGuest.checked_in_at}.`
                          : "No further checkpoint is required for this credential."}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="checkpoint-direction-note">
                  No transition is available for this credential.
                </p>
              )
            ) : (
              <p className="checkpoint-direction-note">
                Direction is inferred from the latest checkpoint event, but the
                selected action remains explicit.
              </p>
            )}
          </section>
        </fieldset>
      </form>
      {result ? (
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setIntent(null);
              setResult(null);
              setSimulation(null);
              mutation.reset();
              setCode("");
              setDisplayCode("");
              setDirection("");
            }}
          >
            <UserRound aria-hidden="true" />
            Next person
          </Button>
        </div>
      ) : null}
      {mutation.isError && passageAlert && (
        <div
          role="alert"
          className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-danger)] bg-[var(--vms-danger-subtle)] p-4 text-sm text-[var(--vms-danger)]"
        >
          <p className="font-semibold">
            The passage was not recorded. Nothing changed at the gate.
          </p>
          <p className="mt-1">{passageAlert}</p>
          <p className="mt-1">
            If the connection dropped mid-request, retrying reuses the same
            request so you cannot create a duplicate passage.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={mutation.isPending}
            onClick={() => intent && mutation.mutate(intent)}
          >
            Retry same passage
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="mt-3"
            onClick={() => {
              setIntent(null);
              mutation.reset();
              setCode("");
              setDisplayCode("");
            }}
          >
            Start a different passage
          </Button>
        </div>
      )}
      {result && (
        <>
          <HardwareState
            lane={selectedLane}
            simulation={simulation}
            loading={gate.isFetching}
            siteTimezone={siteTimezone}
            onRefresh={() => {
              gate.refetch();
            }}
          />
        </>
      )}
      {!staffMode && (
        <section className="checkpoint-recent">
          <header>
            <div>
              <h2>Last 5 scans</h2>
              <p>Most recent checkpoint decisions at this gate.</p>
            </div>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isLoading={recentScans.isFetching}
                disabled={!checkpointReady}
                onClick={() => recentScans.refetch()}
              >
                <RefreshCcw aria-hidden="true" />
                Refresh
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/passages">
                  View movement logs
                  <ScanLine aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </header>
          <div
            className="checkpoint-recent-scroll outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vms-focus)]"
            role="region"
            aria-label="Recent checkpoint scans"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Person</th>
                  <th>Credential</th>
                  <th>Decision</th>
                  <th>Movement</th>
                </tr>
              </thead>
              <tbody>
                {!checkpointReady && !gate.isPending ? (
                  <tr>
                    <td colSpan={5}>
                      Assign a checkpoint to view its recent scans.
                    </td>
                  </tr>
                ) : recentScans.isPending ? (
                  <tr>
                    <td colSpan={5}>Loading recent scans…</td>
                  </tr>
                ) : recentScans.isError ? (
                  <tr>
                    <td colSpan={5}>
                      Recent scans could not be loaded.{" "}
                      {parseApiError(recentScans.error).message}
                    </td>
                  </tr>
                ) : recentScans.data?.items.length ? (
                  recentScans.data.items.map((event) => (
                    <tr key={event.id}>
                      <td>
                        <time dateTime={event.occurred_at}>
                          {formatTime(event.occurred_at, siteTimezone)}
                        </time>
                      </td>
                      <td>
                        <span className="checkpoint-recent-person">
                          <UserRound aria-hidden="true" />
                          {event.person_name || "Unknown credential"}
                        </span>
                      </td>
                      <td>{event.credential_reference || "Redacted"}</td>
                      <td>
                        <Badge variant={outcomeVariant(event)}>
                          {event.outcome === "allowed"
                            ? event.direction === "entry"
                              ? "Entry permitted"
                              : "Exit permitted"
                            : "Entry denied"}
                        </Badge>
                      </td>
                      <td>
                        {movementLabel(event)} ·{" "}
                        {event.gate_name || gate.data?.name || "Checkpoint"}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5}>
                      <strong className="block font-medium text-[var(--vms-ink)]">
                        No checkpoint activity yet
                      </strong>
                      <span className="mt-1 block text-[var(--vms-ink-muted)]">
                        Scan decisions appear here after a credential is checked
                        at this gate.
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {scannerOpen ? (
        <ScannerOverlay
          onClose={() => setScannerOpen(false)}
          onCode={(value) => {
            setCode(value);
            setDisplayCode(
              isSignedCredential(value) ? "Reading invitation…" : value,
            );
            setScannerOpen(false);
          }}
        />
      ) : null}
    </main>
  );
}
