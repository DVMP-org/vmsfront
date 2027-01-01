"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, KeyRound, QrCode, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { parseApiError } from "@/lib/error-utils";
import { formatDateTime } from "@/lib/datetime";
import { humanize } from "@/lib/strings";
import { useSiteAccess } from "@/features/context/use-site-access";
import type { PlacePerson } from "@/features/people/api";
import {
  accessCredentialsApi,
  type AccessCredential,
  type AccessCredentialType,
} from "./api";

export function AccessCredentialDialog({
  person,
  siteId,
  onClose,
}: {
  person: PlacePerson | null;
  siteId?: string | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { siteTimezone } = useSiteAccess();
  const { confirmAction, confirmationDialog } = useConfirmAction();
  const [credentialType, setCredentialType] =
    useState<AccessCredentialType>("permanent_code");
  const [label, setLabel] = useState("");
  const [issuedSecret, setIssuedSecret] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "success" | "danger";
    message: string;
  } | null>(null);
  const query = useQuery({
    queryKey: ["access-credentials", person?.party.id],
    queryFn: () => accessCredentialsApi.list(person!.party.id),
    enabled: !!person,
  });
  const issue = useMutation({
    mutationFn: () =>
      accessCredentialsApi.issue({
        party_id: person!.party.id,
        ...(siteId ? { site_id: siteId } : {}),
        credential_type: credentialType,
        ...(label.trim() ? { label: label.trim() } : {}),
      }),
    onSuccess: async (credential) => {
      setIssuedSecret(credential.credential || "");
      setLabel("");
      await queryClient.invalidateQueries({
        queryKey: ["access-credentials", person?.party.id],
      });
      setFeedback({ tone: "success", message: "Access credential issued." });
    },
    onError: (error) => {
      const parsed = parseApiError(error);
      const knownFields = ["credential_type", "credentialType", "label"];
      const hasUnmapped = Object.keys(parsed.fieldErrors).some(
        (field) => !knownFields.includes(field),
      );
      setFeedback(
        Object.keys(parsed.fieldErrors).length === 0 || hasUnmapped
          ? { tone: "danger", message: parsed.message }
          : null,
      );
    },
  });
  const lifecycle = useMutation({
    mutationFn: ({
      credential,
      action,
    }: {
      credential: AccessCredential;
      action: "suspend" | "revoke" | "replace";
    }) =>
      accessCredentialsApi.lifecycle(
        credential.id,
        action,
        siteId ?? undefined,
      ),
    onSuccess: async (credential, variables) => {
      if (variables.action === "replace" && credential.credential) {
        setIssuedSecret(credential.credential);
      }
      await queryClient.invalidateQueries({
        queryKey: ["access-credentials", person?.party.id],
      });
      setFeedback({
        tone: "success",
        message: `Credential ${variables.action}d.`,
      });
    },
    onError: (error) =>
      setFeedback({ tone: "danger", message: parseApiError(error).message }),
  });

  function requestLifecycleAction(
    credential: AccessCredential,
    action: "revoke" | "replace",
  ) {
    const credentialName =
      credential.label || humanize(credential.credential_type);
    confirmAction({
      title:
        action === "revoke"
          ? "Revoke this credential?"
          : "Replace this credential?",
      description:
        action === "revoke"
          ? `“${credentialName}” will stop granting access immediately. This credential cannot be restored.`
          : `“${credentialName}” will be replaced with a new secret. The current secret will stop working.`,
      confirmLabel:
        action === "revoke" ? "Revoke credential" : "Replace credential",
      onConfirm: () => lifecycle.mutateAsync({ credential, action }),
    });
  }

  async function suspendCredential(credential: AccessCredential) {
    try {
      await lifecycle.mutateAsync({ credential, action: "suspend" });
    } catch {
      // The lifecycle mutation reports the error inline above.
    }
  }

  useEffect(() => {
    if (!person) {
      setIssuedSecret("");
      setLabel("");
      setCredentialType("permanent_code");
      setFeedback(null);
    }
  }, [person]);

  if (!person) return null;
  const parsedIssueError = issue.isError ? parseApiError(issue.error) : null;
  const issueFieldErrors = parsedIssueError?.fieldErrors ?? {};
  const credentialTypeError =
    issueFieldErrors.credential_type || issueFieldErrors.credentialType;
  const labelError = issueFieldErrors.label;
  const hasUnmappedIssueError = Object.keys(issueFieldErrors).some(
    (field) =>
      !["credential_type", "credentialType", "label"].includes(field),
  );
  const issueFormError =
    parsedIssueError &&
    (Object.keys(issueFieldErrors).length === 0 || hasUnmappedIssueError)
      ? parsedIssueError.message
      : null;
  const credentials = query.data ?? [];
  return (
    <>
      <Modal
        isOpen
        onClose={onClose}
        title={`Access credentials for ${person.party.display_name}`}
        description="Permanent codes and badge QR credentials are revocable. Authorization is still evaluated against active Place membership and checkpoint policy."
        size="lg"
      >
        <div className="space-y-5">
          {feedback ? (
            <InlineAlert
              tone={feedback.tone}
              onDismiss={() => setFeedback(null)}
            >
              {feedback.message}
            </InlineAlert>
          ) : null}
          {issueFormError ? (
            <InlineAlert tone="danger" title="Credential could not be issued">
              {issueFormError}
            </InlineAlert>
          ) : null}
          {issuedSecret ? (
            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-success)] bg-[var(--vms-success-subtle)] p-4 text-sm text-[var(--vms-success)]">
              <strong>New credential shown once</strong>
              <code className="mt-2 block break-all rounded-[var(--vms-radius-control)] bg-[var(--vms-surface)] p-3 text-xs text-[var(--vms-ink)]">
                {issuedSecret}
              </code>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 min-h-11"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(issuedSecret);
                    setFeedback({
                      tone: "success",
                      message: "Credential copied.",
                    });
                  } catch (error) {
                    setFeedback({
                      tone: "danger",
                      message: parseApiError(error).message,
                    });
                  }
                }}
              >
                <Copy className="h-4 w-4" />
                Copy credential
              </Button>
            </section>
          ) : null}

          <section className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <Field
              id="credential-type"
              label="Credential type"
              error={credentialTypeError}
            >
              {(control) => (
                <select
                  {...control}
                  value={credentialType}
                  onChange={(event) => {
                    setCredentialType(
                      event.target.value as AccessCredentialType,
                    );
                    if (issue.isError) issue.reset();
                  }}
                  className={fieldControlClassName}
                >
                  <option value="permanent_code">Permanent code</option>
                  <option value="badge_qr">Badge QR</option>
                </select>
              )}
            </Field>
            <Field
              id="credential-label"
              label="Label"
              error={labelError}
            >
              {(control) => (
                <input
                  {...control}
                  value={label}
                  maxLength={255}
                  onChange={(event) => {
                    setLabel(event.target.value);
                    if (issue.isError) issue.reset();
                  }}
                  placeholder="Primary staff badge"
                  className={fieldControlClassName}
                />
              )}
            </Field>
            <Button
              className="min-h-11"
              onClick={() => {
                setFeedback(null);
                issue.mutate();
              }}
              isLoading={issue.isPending}
            >
              {credentialType === "badge_qr" ? (
                <QrCode className="h-4 w-4" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Issue credential
            </Button>
          </section>

          <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)]">
            <header className="border-b border-[var(--vms-line)] px-4 py-3">
              <h3 className="font-semibold">Credential lifecycle</h3>
            </header>
            {query.isPending ? (
              <div
                className="space-y-3 p-4"
                role="status"
                aria-label="Loading credential history"
              >
                <Skeleton className="h-5 w-2/5" />
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : query.isError ? (
              <div className="flex flex-col items-start gap-2 p-4" role="alert">
                <p className="text-sm font-medium text-[var(--vms-danger)]">
                  Credential history could not be loaded.
                </p>
                <p className="text-sm text-[var(--vms-ink-muted)]">
                  {parseApiError(query.error).message}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  isLoading={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  Retry loading credentials
                </Button>
              </div>
            ) : credentials.length ? (
              <ul className="divide-y divide-[var(--vms-line)]">
                {credentials.map((credential) => (
                  <li
                    key={credential.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm">
                          {credential.label ||
                            humanize(credential.credential_type)}
                        </strong>
                        <Badge
                          variant={
                            credential.status === "active"
                              ? "success"
                              : credential.status === "suspended"
                                ? "warning"
                                : credential.status === "revoked"
                                  ? "danger"
                                  : "neutral"
                          }
                        >
                          {humanize(credential.status)}
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                        Issued{" "}
                        {formatDateTime(credential.issued_at, siteTimezone)}
                        {credential.last_used_at
                          ? ` · Last used ${formatDateTime(credential.last_used_at, siteTimezone)}`
                          : ""}
                      </p>
                    </div>
                    {credential.status === "active" ? (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-11 sm:min-h-9"
                          disabled={lifecycle.isPending}
                          onClick={() =>
                            requestLifecycleAction(credential, "replace")
                          }
                        >
                          Replace
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="min-h-11 sm:min-h-9"
                          disabled={lifecycle.isPending}
                          onClick={() => void suspendCredential(credential)}
                        >
                          Suspend
                        </Button>
                        <Button
                          variant="destructive-outlined"
                          size="sm"
                          className="min-h-11 sm:min-h-9"
                          disabled={lifecycle.isPending}
                          onClick={() =>
                            requestLifecycleAction(credential, "revoke")
                          }
                        >
                          Revoke
                        </Button>
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-start gap-3 p-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--vms-surface-subtle)] text-[var(--vms-ink-muted)]">
                  <ShieldAlert aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-[var(--vms-ink)]">
                    No credentials issued
                  </p>
                  <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                    Issue a permanent code or badge QR above to give this person
                    a credential for checkpoint verification.
                  </p>
                </div>
              </div>
            )}
          </section>
        </div>
      </Modal>
      {confirmationDialog}
    </>
  );
}
