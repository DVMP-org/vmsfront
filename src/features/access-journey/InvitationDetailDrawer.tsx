"use client";

import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { useEffect, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  KeyRound,
  MapPin,
  Share2,
  UserRound,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import {
  formatDateRange,
  formatDateTime as formatTimestamp,
  fromZonedDateTimeInputValue,
  toZonedDateTimeInputValue,
} from "@/lib/datetime";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { FormErrorSummary } from "@/components/ui/form/FormErrorSummary";
import { type VisitAuthorization } from "./api";
import { clampMaxUses } from "./lib";
import { VisitorJourneyPanel } from "./VisitorJourneyPanel";
import {
  useInvitation,
  useInvitationCheckpoints,
  useInvitationCredentials,
  useUpdateInvitation,
} from "./queries";
import { statusPresentation } from "./InvitationIndicators";
import { ErrorState, LoadingRows } from "./InvitationFeedback";

export function InvitationDetail({
  invitationId,
  siteTimezone,
  timezoneError,
  onRetryTimezone,
  onClose,
  onRevoke,
  revoking,
}: {
  invitationId: string;
  siteTimezone: string | null;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  onClose: () => void;
  onRevoke: () => void;
  revoking: boolean;
}) {
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const invitation = useInvitation(invitationId);
  const checkpointEvents = useInvitationCheckpoints(invitationId);
  const guestCredentials = useInvitationCredentials(invitationId);
  const update = useUpdateInvitation(invitationId);
  const updateRequestError = update.isError
    ? parseApiError(update.error)
    : null;
  const updateMappedErrors = updateRequestError
    ? mapApiFieldErrors(updateRequestError.fieldErrors, {
        valid_from: "edit-invitation-valid-from",
        valid_to: "edit-invitation-valid-to",
        max_uses: "edit-invitation-max-uses",
        purpose: "edit-invitation-purpose",
      })
    : { errors: {}, hasUnmappedErrors: false };
  const updateErrorAlert =
    updateRequestError &&
    (updateMappedErrors.hasUnmappedErrors ||
      !Object.keys(updateMappedErrors.errors).length)
      ? updateRequestError.message
      : null;
  const [shareFeedback, setShareFeedback] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);
  const data = invitation.data;
  const status = data
    ? statusPresentation(data.status, data.display_status)
    : null;
  // Owners may change an invitation until a visitor has used it.
  const canEdit =
    !!data &&
    data.status === "ready" &&
    data.uses_count === 0 &&
    (data.display_status ?? data.status) !== "active";
  const canRevoke =
    !!data &&
    data.status === "ready" &&
    ["ready", "active"].includes(data.display_status ?? data.status);
  const hasVisitorOnSite =
    data?.guests.some(
      (guest) =>
        guest.state === "checked_in" || guest.state === "entry_in_progress",
    ) ?? false;

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (dialogRef.current?.closest("[inert]")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("hidden"));
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [onClose]);

  async function shareInvitation() {
    if (!data) return;
    const text = [
      `Visitor invitation for ${data.destination_place.name}`,
      `Code: ${data.code}`,
      `Valid: ${formatDateRange(data.valid_from, data.valid_to, siteTimezone)}`,
    ].join("\n");
    try {
      setShareFeedback(null);
      if (navigator.share) {
        await navigator.share({ title: "Visitor invitation", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShareFeedback({
          tone: "success",
          message: "Invitation details copied.",
        });
      }
    } catch {
      setShareFeedback({
        tone: "danger",
        message: "Could not share the invitation.",
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invitation-detail-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-zinc-200 bg-white shadow-2xl   sm:max-w-2xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 ">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500 ">
              Visitor invitation
            </p>
            <h2
              id="invitation-detail-title"
              className="mt-1 text-lg font-semibold"
            >
              {data
                ? data.guests
                    .map((guest) => guest.display_name_snapshot)
                    .join(", ")
                : "Loading invitation"}
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close invitation details"
            className="grid h-9 w-9 place-items-center rounded-full border border-zinc-200 text-zinc-500 hover:bg-zinc-50   "
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>

        {invitation.isError ? (
          <div className="p-5">
            <ErrorState
              message={parseApiError(invitation.error).message}
              onRetry={() => invitation.refetch()}
            />
          </div>
        ) : invitation.isPending || !data ? (
          <LoadingRows />
        ) : (
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap items-center gap-2">
              {status ? (
                <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
              ) : null}
              <span className="text-xs text-zinc-500 ">
                Issued {formatTimestamp(data.requested_at)}
              </span>
            </div>
            {data.status === "revoked" && hasVisitorOnSite ? (
              <div
                role="status"
                className="rounded-lg border border-[color-mix(in_srgb,var(--vms-warning)_35%,transparent)] bg-[var(--vms-warning-subtle)] px-3 py-2.5 text-sm text-[var(--vms-ink)]"
              >
                Access is revoked. A visitor already on site remains checked in
                until an exit is recorded.
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div className="space-y-4">
                <DetailLine
                  icon={MapPin}
                  label="Destination"
                  value={`${data.destination_place.name}${
                    data.destination_place.address
                      ? ` · ${data.destination_place.address}`
                      : ""
                  }`}
                />
                <DetailLine
                  icon={CalendarClock}
                  label="Access window"
                  value={formatDateRange(
                    data.valid_from,
                    data.valid_to,
                    siteTimezone,
                  )}
                />
                <DetailLine
                  icon={CheckCircle2}
                  label="Entry allowance"
                  value={`${data.uses_count} used${
                    data.max_uses ? ` of ${data.max_uses}` : " · unlimited"
                  }`}
                />
                <DetailLine
                  icon={UserRound}
                  label="Host"
                  value={data.host_party.display_name}
                />
                {data.purpose ? (
                  <DetailLine
                    icon={KeyRound}
                    label="Purpose"
                    value={data.purpose}
                  />
                ) : null}
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center  ">
                <div className="mx-auto grid h-36 w-36 place-items-center rounded-lg bg-white p-3 shadow-sm">
                  <QRCodeSVG
                    value={data.qr_code_url || data.code}
                    size={120}
                    level="M"
                  />
                </div>
                <p className="mt-3 break-all font-mono text-sm font-semibold tracking-[0.08em]">
                  {data.code}
                </p>
                <p className="mt-1 text-[11px] text-zinc-500 ">
                  Human-readable invitation reference
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Guests</h3>
              <div className="mt-2 divide-y divide-zinc-200 rounded-lg border border-zinc-200  ">
                {data.guests.map((guest) => (
                  <div
                    key={guest.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">
                        {guest.display_name_snapshot}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500 ">
                        {guest.email_snapshot ||
                          guest.phone_snapshot ||
                          "No contact provided"}
                      </p>
                    </div>
                    <span className="rounded bg-zinc-100 px-2 py-1 font-mono text-[10px] text-zinc-600  ">
                      {guest.suffix}
                    </span>
                    {guestCredentials.data?.find(
                      (credential) => credential.guest_id === guest.id,
                    ) ? (
                      <QRCodeSVG
                        value={
                          guestCredentials.data.find(
                            (credential) => credential.guest_id === guest.id,
                          )?.credential || data.code
                        }
                        size={56}
                        level="M"
                        aria-label={`Secure access QR for ${guest.display_name_snapshot}`}
                      />
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <section aria-labelledby="visitor-journey-title">
              <h3 id="visitor-journey-title" className="text-sm font-semibold">
                Visitor journey
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500 ">
                Every scan recorded for each visitor. Pick a visitor to follow
                their check-ins and check-outs.
              </p>
              <div className="mt-3">
                <VisitorJourneyPanel
                  guests={data.guests}
                  events={checkpointEvents.data?.items || []}
                  timeZone={siteTimezone}
                  loading={checkpointEvents.isPending}
                  error={
                    checkpointEvents.isError
                      ? parseApiError(checkpointEvents.error).message
                      : null
                  }
                  onRetry={() => checkpointEvents.refetch()}
                  showRoute={false}
                />
              </div>
            </section>

            {canEdit ? (
              <InvitationEditForm
                invitation={data}
                siteTimezone={siteTimezone}
                timezoneError={timezoneError}
                onRetryTimezone={onRetryTimezone}
                saving={update.isPending}
                requestFieldErrors={updateMappedErrors.errors}
                requestErrorAlert={updateErrorAlert}
                onEdit={() => {
                  if (update.isError) update.reset();
                }}
                onSave={(body) => {
                  if (update.isError) update.reset();
                  update.mutate(body);
                }}
              />
            ) : null}

            {shareFeedback ? (
              <InlineAlert tone={shareFeedback.tone}>
                {shareFeedback.message}
              </InlineAlert>
            ) : null}

            <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4  sm:flex-row sm:justify-end">
              {canRevoke ? (
                <button
                  type="button"
                  onClick={() =>
                    confirmAction({
                      title: "Revoke invitation?",
                      description: hasVisitorOnSite
                        ? "Future access will be blocked. A visitor already on site remains checked in until an exit is recorded."
                        : "This invitation will no longer grant visitor access.",
                      confirmLabel: "Revoke invitation",
                      onConfirm: onRevoke,
                    })
                  }
                  disabled={revoking}
                  className="rounded-lg border border-[var(--vms-danger)] px-3 py-2 text-sm font-semibold text-[var(--vms-danger)] hover:bg-[var(--vms-danger-subtle)] disabled:opacity-50   "
                >
                  {revoking ? "Revoking…" : "Revoke invitation"}
                </button>
              ) : null}
              <button
                type="button"
                onClick={shareInvitation}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--vms-action)] px-4 py-2 text-sm font-semibold text-white"
              >
                <Share2 className="h-4 w-4" />
                Share invitation
              </button>
            </div>
          </div>
        )}
      </section>
      {confirmationDialog}
    </div>
  );
}

function InvitationEditForm({
  invitation,
  siteTimezone,
  timezoneError,
  onRetryTimezone,
  saving,
  requestFieldErrors,
  requestErrorAlert,
  onEdit,
  onSave,
}: {
  invitation: VisitAuthorization;
  siteTimezone: string | null;
  timezoneError: string | null;
  onRetryTimezone: () => void;
  saving: boolean;
  requestFieldErrors: Record<string, string>;
  requestErrorAlert: string | null;
  onEdit: () => void;
  onSave: (body: {
    valid_from: string;
    valid_to: string;
    max_uses: number;
    purpose: string | null;
  }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [validFrom, setValidFrom] = useState("");
  const [validTo, setValidTo] = useState("");
  const [maxUses, setMaxUses] = useState(String(invitation.max_uses ?? 1));
  const [purpose, setPurpose] = useState(invitation.purpose ?? "");
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const fieldErrors = { ...requestFieldErrors, ...localErrors };

  useEffect(() => {
    if (!siteTimezone) return;
    setValidFrom(
      toZonedDateTimeInputValue(invitation.valid_from, siteTimezone),
    );
    setValidTo(toZonedDateTimeInputValue(invitation.valid_to, siteTimezone));
  }, [invitation.id, invitation.valid_from, invitation.valid_to, siteTimezone]);

  function clearFieldError(fieldId: string) {
    setLocalErrors((current) => {
      if (!current[fieldId]) return current;
      const next = { ...current };
      delete next[fieldId];
      return next;
    });
    setFormError(null);
    onEdit();
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    onEdit();
    if (!siteTimezone) {
      setFormError(
        "The Site time zone is unavailable. Retry the workspace before editing.",
      );
      return;
    }
    const nextErrors: Record<string, string> = {};
    let start: Date | null = null;
    let end: Date | null = null;
    try {
      start = fromZonedDateTimeInputValue(validFrom, siteTimezone);
    } catch (error) {
      nextErrors["edit-invitation-valid-from"] =
        error instanceof Error ? error.message : "Choose a valid access window.";
    }
    try {
      end = fromZonedDateTimeInputValue(validTo, siteTimezone);
    } catch (error) {
      nextErrors["edit-invitation-valid-to"] =
        error instanceof Error ? error.message : "Choose a valid access window.";
    }
    if (start && end && end <= start) {
      nextErrors["edit-invitation-valid-to"] =
        "The access window must end after it starts.";
    }
    setLocalErrors(nextErrors);
    if (Object.keys(nextErrors).length || !start || !end) return;
    onSave({
      valid_from: start.toISOString(),
      valid_to: end.toISOString(),
      max_uses: clampMaxUses(maxUses),
      purpose: purpose.trim() || null,
    });
  }

  if (!open) {
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-[var(--vms-line-strong)] px-3 py-2 text-sm font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)]"
        >
          Edit invitation
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-xl border border-[var(--vms-line)] p-4"
    >
      <h3 className="text-sm font-semibold">Edit invitation</h3>
      <p className="text-xs text-[var(--vms-ink-muted)]">
        An invitation can be changed until a visitor checks in.
      </p>
      <p className="text-xs leading-5 text-[var(--vms-ink-muted)]">
        {siteTimezone
          ? `Times use the Site time zone (${siteTimezone}).`
          : "Loading the Site time zone before access can be changed."}
      </p>
      {timezoneError ? (
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--vms-danger)]">
          <span>{timezoneError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRetryTimezone}
          >
            Retry time zone
          </Button>
        </div>
      ) : null}
      <FormErrorSummary errors={fieldErrors} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="edit-invitation-valid-from"
          label="Access starts"
          required
          error={fieldErrors["edit-invitation-valid-from"]}
        >
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              value={validFrom}
              onChange={(event) => {
                setValidFrom(event.target.value);
                clearFieldError("edit-invitation-valid-from");
              }}
              className={fieldControlClassName}
              disabled={!siteTimezone || saving}
            />
          )}
        </Field>
        <Field
          id="edit-invitation-valid-to"
          label="Access ends"
          required
          error={fieldErrors["edit-invitation-valid-to"]}
        >
          {(control) => (
            <input
              {...control}
              type="datetime-local"
              value={validTo}
              onChange={(event) => {
                setValidTo(event.target.value);
                clearFieldError("edit-invitation-valid-to");
              }}
              className={fieldControlClassName}
              disabled={!siteTimezone || saving}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          id="edit-invitation-max-uses"
          label="Maximum entries"
          error={fieldErrors["edit-invitation-max-uses"]}
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              value={maxUses}
              onChange={(event) => {
                setMaxUses(event.target.value);
                clearFieldError("edit-invitation-max-uses");
              }}
              onBlur={() => setMaxUses(String(clampMaxUses(maxUses)))}
              className={fieldControlClassName}
            />
          )}
        </Field>
        <Field
          id="edit-invitation-purpose"
          label="Purpose"
          error={fieldErrors["edit-invitation-purpose"]}
        >
          {(control) => (
            <input
              {...control}
              value={purpose}
              onChange={(event) => {
                setPurpose(event.target.value);
                clearFieldError("edit-invitation-purpose");
              }}
              className={fieldControlClassName}
            />
          )}
        </Field>
      </div>
      {formError ?? requestErrorAlert ? (
        <InlineAlert tone="danger">
          {formError ?? requestErrorAlert}
        </InlineAlert>
      ) : null}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(false)}
          disabled={saving}
          className="min-h-11"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={saving || !siteTimezone}
          className="min-h-11"
          isLoading={saving}
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function DetailLine({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-500  ">
        <Icon className="h-4 w-4" />
      </div>
      <div>
        <p className="text-xs font-medium text-zinc-500 ">{label}</p>
        <p className="mt-0.5 text-sm font-medium">{value}</p>
      </div>
    </div>
  );
}
