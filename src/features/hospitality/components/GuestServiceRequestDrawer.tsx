"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Clock3,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Drawer } from "@/components/ui/Drawer";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { StatusBadge, type StatusTone } from "@/components/ui/StatusBadge";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { formatMoneyWithCode } from "@/lib/currency";
import { parseApiError } from "@/lib/error-utils";
import { mapApiFieldErrors } from "@/lib/form-errors";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { hospitalityApi } from "../api";
import type { GuestServiceRequest } from "../contracts";

const statusTones: Record<GuestServiceRequest["status"], StatusTone> = {
  requested: "warning",
  quoted: "info",
  accepted: "success",
  fulfilled: "success",
  declined: "neutral",
  cancelled: "neutral",
};

export function GuestServiceRequestDrawer({
  request,
  isOpen,
  canUpdate,
  busy,
  siteTimezone,
  onClose,
  onAction,
}: {
  request: GuestServiceRequest | null;
  isOpen: boolean;
  canUpdate: boolean;
  busy: boolean;
  siteTimezone?: string | null;
  onClose: () => void;
  onAction: (
    body: Parameters<typeof hospitalityApi.serviceRequests.act>[1],
  ) => void | Promise<unknown>;
}) {
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function submitQuote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!description.trim()) {
      nextErrors["guest-request-description"] = "Describe the service.";
    }
    const numericAmount = Number(amount);
    if (!amount.trim() || !Number.isFinite(numericAmount) || numericAmount < 0) {
      nextErrors["guest-request-amount"] = "Enter an amount of zero or greater.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setFormError(null);
    try {
      await onAction({
        action: "quote",
        quote_description: description.trim(),
        quoted_amount: amount,
      });
    } catch (cause) {
      const parsed = parseApiError(cause);
      const mapped = mapApiFieldErrors(parsed.fieldErrors, {
        quote_description: "guest-request-description",
        quoted_amount: "guest-request-amount",
        description: "guest-request-description",
        amount: "guest-request-amount",
      });
      setErrors(mapped.errors);
      setFormError(
        mapped.hasUnmappedErrors || !Object.keys(mapped.errors).length
          ? parsed.message
          : null,
      );
    }
  }

  return (
    <Drawer
      isOpen={isOpen && Boolean(request)}
      onClose={onClose}
      title="Guest service request"
      description="Review the guest’s request, quote the service or track fulfilment."
      eyebrow="Hospitality operations"
      icon={UserRound}
      className="max-w-2xl"
    >
      {request ? (
        <div className="space-y-6">
          <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--vms-ink-muted)]">
                  Request
                </p>
                <h2 className="mt-2 break-words text-lg font-semibold leading-7 text-[var(--vms-ink)]">
                  {request.request_text}
                </h2>
              </div>
              <StatusBadge tone={statusTones[request.status]}>
                {humanize(request.status)}
              </StatusBadge>
            </div>
            <div className="mt-4 grid gap-3 border-t border-[var(--vms-line)] pt-4 sm:grid-cols-2">
              <Detail
                label="Guest"
                value={request.guest_name || "Guest profile"}
              />
              <Detail
                label="Room"
                value={request.place_name || "Hospitality room"}
              />
              <Detail
                label="Received"
                value={formatDateTime(request.created_at, siteTimezone)}
              />
              {request.quoted_amount ? (
                <Detail
                  label="Quoted amount"
                  value={formatMoneyWithCode(
                    request.quoted_amount,
                    request.currency || "NGN",
                  )}
                />
              ) : null}
            </div>
          </section>

          <section
            aria-label="Related guest records"
            className="grid gap-2 sm:grid-cols-2"
          >
            <Link
              href={`/admin/hospitality/guests/${request.party_id}`}
              className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-4 py-3 text-sm font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <span>Guest profile</span>
              <ArrowUpRight
                className="h-4 w-4 text-[var(--vms-ink-muted)]"
                aria-hidden
              />
            </Link>
            <Link
              href={`/admin/hospitality/billing/${request.hospitality_stay_id}`}
              className="flex min-h-14 items-center justify-between gap-3 rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] px-4 py-3 text-sm font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
            >
              <span>Stay folio</span>
              <ArrowUpRight
                className="h-4 w-4 text-[var(--vms-ink-muted)]"
                aria-hidden
              />
            </Link>
          </section>

          {request.status === "requested" ? (
            <section className="space-y-4 border-t border-[var(--vms-line)] pt-5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--vms-ink)]">
                  Prepare a quote
                </h3>
                <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                  The guest can approve or decline the quote. Approval makes it
                  ready to fulfil and post to the stay folio.
                </p>
              </div>
              {canUpdate ? (
                <form className="grid gap-3" onSubmit={submitQuote}>
                  <Field
                    id="guest-request-description"
                    label="Service details"
                    required
                    error={errors["guest-request-description"]}
                  >
                    {(control) => (
                      <input
                        {...control}
                        maxLength={255}
                        value={description}
                        onChange={(event) => {
                          setDescription(event.target.value);
                          setErrors((current) => {
                            if (!current["guest-request-description"])
                              return current;
                            const next = { ...current };
                            delete next["guest-request-description"];
                            return next;
                          });
                        }}
                        placeholder="Describe the service"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  <Field
                    id="guest-request-amount"
                    label="Amount"
                    required
                    error={errors["guest-request-amount"]}
                  >
                    {(control) => (
                      <input
                        {...control}
                        min="0"
                        step="0.01"
                        type="number"
                        value={amount}
                        onChange={(event) => {
                          setAmount(event.target.value);
                          setErrors((current) => {
                            if (!current["guest-request-amount"]) return current;
                            const next = { ...current };
                            delete next["guest-request-amount"];
                            return next;
                          });
                        }}
                        placeholder="0.00"
                        className={fieldControlClassName}
                      />
                    )}
                  </Field>
                  {formError ? (
                    <InlineAlert
                      tone="danger"
                      title="Quote was not sent"
                      onDismiss={() => setFormError(null)}
                    >
                      {formError}
                    </InlineAlert>
                  ) : null}
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => onAction({ action: "decline" })}
                    >
                      Decline request
                    </Button>
                    <Button type="submit" isLoading={busy}>
                      Send quote
                    </Button>
                  </div>
                </form>
              ) : (
                <PermissionNote />
              )}
            </section>
          ) : null}

          {request.status === "quoted" ? (
            <StatusPanel icon={Clock3} title="Quote sent">
              <p>{request.quote_description}</p>
              {request.quoted_amount ? (
                <p className="mt-1 font-semibold text-[var(--vms-ink)]">
                  {formatMoneyWithCode(
                    request.quoted_amount,
                    request.currency || "NGN",
                  )}
                </p>
              ) : null}
              <p className="mt-2 text-xs">
                Waiting for the guest to approve or decline.
              </p>
            </StatusPanel>
          ) : null}

          {request.status === "accepted" ? (
            <StatusPanel icon={Check} title="Guest approved this service">
              <p>{request.quote_description}</p>
              {request.quoted_amount ? (
                <p className="mt-1 font-semibold text-[var(--vms-ink)]">
                  {formatMoneyWithCode(
                    request.quoted_amount,
                    request.currency || "NGN",
                  )}
                </p>
              ) : null}
              <p className="mt-2 text-xs">
                Mark it fulfilled after delivery to record the service on the
                stay folio.
              </p>
              {canUpdate ? (
                <Button
                  className="mt-4"
                  disabled={busy}
                  isLoading={busy}
                  onClick={() => onAction({ action: "fulfill" })}
                >
                  <Check className="h-4 w-4" aria-hidden />
                  Mark fulfilled
                </Button>
              ) : (
                <PermissionNote />
              )}
            </StatusPanel>
          ) : null}

          {request.status === "fulfilled" ? (
            <StatusPanel icon={Check} title="Service fulfilled">
              <p>
                {request.quote_description ||
                  "The approved service was delivered."}
              </p>
              <p className="mt-2 text-xs">
                The amount is recorded on the stay folio.
              </p>
            </StatusPanel>
          ) : null}

          {request.status === "declined" || request.status === "cancelled" ? (
            <StatusPanel icon={CircleAlert} title="Request closed">
              <p>This request is no longer awaiting action.</p>
            </StatusPanel>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--vms-ink-muted)]">
        {label}
      </dt>
      <dd className="mt-1 truncate text-sm font-medium text-[var(--vms-ink)]">
        {value}
      </dd>
    </div>
  );
}

function StatusPanel({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Check;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--vms-ink)]">
        <Icon className="h-4 w-4 text-[var(--vms-ink-muted)]" aria-hidden />
        {title}
      </h3>
      <div className="mt-3 text-sm leading-6 text-[var(--vms-ink-muted)]">
        {children}
      </div>
    </section>
  );
}

function PermissionNote() {
  return (
    <p className="rounded-[var(--vms-radius-control)] bg-[var(--vms-surface-subtle)] p-3 text-xs leading-5 text-[var(--vms-ink-muted)]">
      You can review requests, but a hospitality update grant is required to
      change them.
    </p>
  );
}
