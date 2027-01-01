"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { GuestServiceRequest } from "@/features/hospitality/contracts";
import { parseApiError } from "@/lib/error-utils";
import {
  useCreateGuestServiceRequest,
  useDecideGuestServiceRequest,
  useGuestServiceRequests,
} from "./queries";

const label: Record<GuestServiceRequest["status"], string> = {
  requested: "Sent to hotel staff",
  quoted: "Quote ready",
  accepted: "Accepted",
  declined: "Declined",
  fulfilled: "Completed",
  cancelled: "Cancelled",
};

export function GuestStayServiceRequests({
  stayId,
  placeId,
}: {
  stayId: string;
  placeId?: string;
}) {
  const requests = useGuestServiceRequests(stayId);
  const create = useCreateGuestServiceRequest(stayId);
  const decide = useDecideGuestServiceRequest(stayId);
  const [description, setDescription] = useState("");
  const [descriptionError, setDescriptionError] = useState("");
  const [formError, setFormError] = useState("");
  const [kind, setKind] = useState<"room" | "housekeeping" | "maintenance">(
    "room",
  );
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (kind !== "room") return;
    if (description.trim().length < 3) {
      setDescriptionError("Describe what you would like brought to your room.");
      return;
    }
    setDescriptionError("");
    setFormError("");
    try {
      await create.mutateAsync(description);
      setDescription("");
    } catch (cause) {
      const parsed = parseApiError(cause);
      const message =
        parsed.fieldErrors.request_text ??
        parsed.fieldErrors.description ??
        parsed.fieldErrors.text;
      if (message) {
        setDescriptionError(message);
      } else {
        setFormError(parsed.message);
      }
    }
  };
  return (
    <section
      className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] p-4"
      aria-labelledby={`service-requests-${stayId}`}
    >
      <h3 id={`service-requests-${stayId}`} className="text-sm font-semibold">
        Request a service
      </h3>
      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
        Room service is quoted by hotel staff before anything is added to your
        folio.
      </p>
      <div
        className="mt-3 flex flex-wrap gap-2"
        role="group"
        aria-label="Request type"
      >
        {(
          [
            ["room", "Room service"],
            ["housekeeping", "Housekeeping"],
            ["maintenance", "Maintenance"],
          ] as const
        ).map(([key, title]) => (
          <button
            key={key}
            type="button"
            onClick={() => setKind(key)}
            aria-pressed={kind === key}
            className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${kind === key ? "border-[var(--vms-action)] bg-[var(--vms-action-subtle)]" : "border-[var(--vms-line)]"}`}
          >
            {title}
          </button>
        ))}
      </div>
      {kind === "room" ? (
        <form onSubmit={submit} className="mt-3 grid gap-2">
          <Field
            id={`service-request-text-${stayId}`}
            label="What would you like?"
            required
            error={descriptionError || undefined}
          >
            {(control) => (
              <textarea
                {...control}
                required
                minLength={3}
                maxLength={2000}
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  if (descriptionError) setDescriptionError("");
                }}
                placeholder="Describe what you would like brought to your room"
                className={`${fieldControlClassName} min-h-20`}
              />
            )}
          </Field>
          <div>
            <Button
              type="submit"
              size="sm"
              disabled={create.isPending || description.trim().length < 3}
            >
              {create.isPending ? "Sending…" : "Send request"}
            </Button>
          </div>
          {formError ? (
            <InlineAlert tone="danger" title="Request could not be sent">
              {formError}
            </InlineAlert>
          ) : null}
        </form>
      ) : kind === "housekeeping" ? (
        <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          Use the room-care controls below to request cleaning or tell the team
          no service is needed.
        </p>
      ) : (
        <p className="mt-3 text-sm text-[var(--vms-ink-muted)]">
          For a room repair or safety issue,{" "}
          {placeId ? (
            <Link
              className="font-semibold underline"
              href={`/workspace/${placeId}/maintenance/new`}
            >
              open a maintenance request
            </Link>
          ) : (
            "contact reception for help."
          )}
        </p>
      )}
      {decide.isError ? (
        <div className="mt-4">
          <InlineAlert
            tone="danger"
            title="Could not update request"
            onDismiss={() => decide.reset()}
          >
            {parseApiError(decide.error).message}
          </InlineAlert>
        </div>
      ) : null}
      {requests.data?.length ? (
        <ul className="mt-4 divide-y divide-[var(--vms-line)]">
          {requests.data.map((request) => (
            <li key={request.id} className="py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{request.request_text}</span>
                <span className="text-xs text-[var(--vms-ink-muted)]">
                  {label[request.status]}
                </span>
              </div>
              {request.status === "quoted" ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span>
                    {request.quote_description} · {request.currency}{" "}
                    {request.quoted_amount}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      decide.mutate({ id: request.id, decision: "accept" })
                    }
                  >
                    Accept quote
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      decide.mutate({ id: request.id, decision: "decline" })
                    }
                  >
                    Decline
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
