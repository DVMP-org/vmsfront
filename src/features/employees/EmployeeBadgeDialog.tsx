"use client";

import { useEffect, useState } from "react";
import { Copy, KeyRound, QrCode, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { Modal } from "@/components/ui/Modal";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Skeleton } from "@/components/ui/Skeleton";
import { useConfirmAction } from "@/components/ui/useConfirmAction";
import { useSiteAccess } from "@/features/context/use-site-access";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import { getFullName } from "@/lib/utils";

import type { EmployeeBadge, EmployeeBadgeType, SiteEmployee } from "./api";
import { employeeBadgeTypeLabel } from "./lib";
import {
    useEmployeeBadges,
    useIssueEmployeeBadge,
    useUpdateEmployeeBadge,
} from "./queries";

export function EmployeeBadgeDialog({
    siteId,
    employee,
    canManage,
    onClose,
}: {
    siteId: string | null | undefined;
    employee: SiteEmployee | null;
    canManage: boolean;
    onClose: () => void;
}) {
    if (!employee) return null;
    return (
        <EmployeeBadgeDialogContent
            siteId={siteId}
            employee={employee}
            canManage={canManage}
            onClose={onClose}
        />
    );
}

function EmployeeBadgeDialogContent({
    siteId,
    employee,
    canManage,
    onClose,
}: {
    siteId: string | null | undefined;
    employee: SiteEmployee;
    canManage: boolean;
    onClose: () => void;
}) {
    const { siteTimezone } = useSiteAccess();
    const { confirmAction, confirmationDialog } = useConfirmAction();
    const [credentialType, setCredentialType] =
        useState<EmployeeBadgeType>("badge_qr");
    const [label, setLabel] = useState("");
    const [expiresAt, setExpiresAt] = useState("");
    const [issuedSecret, setIssuedSecret] = useState("");
    const [feedback, setFeedback] = useState<{
        tone: "success" | "danger";
        message: string;
    } | null>(null);
    const employeeId = employee.id;
    const resolvedSiteId = siteId ?? undefined;
    const query = useEmployeeBadges(resolvedSiteId, employeeId, true);
    const issue = useIssueEmployeeBadge(resolvedSiteId, employeeId);
    const lifecycle = useUpdateEmployeeBadge(resolvedSiteId, employeeId);

    useEffect(() => {
        setIssuedSecret("");
        setLabel("");
        setExpiresAt("");
        setCredentialType("badge_qr");
        setFeedback(null);
    }, [employee.id]);

    const credentials = query.data ?? [];
    const employeeName = getFullName(
        employee.user.first_name,
        employee.user.last_name,
        employee.user.name || employee.user.email,
    );

    function requestLifecycleAction(
        credential: EmployeeBadge,
        action: "revoke" | "replace",
    ) {
        const credentialName =
            credential.label || employeeBadgeTypeLabel(credential.credential_type);
        confirmAction({
            title:
                action === "revoke"
                    ? "Revoke this employee badge?"
                    : "Replace this employee badge?",
            description:
                action === "revoke"
                    ? `“${credentialName}” stops working at every checkpoint immediately.`
                    : `“${credentialName}” gets a new secret. The current secret stops working immediately.`,
            confirmLabel:
                action === "revoke" ? "Revoke badge" : "Replace badge",
            onConfirm: () => submitLifecycle(credential, action),
        });
    }

    async function submitIssue() {
        try {
            const expires_at = expiresAt
                ? new Date(expiresAt).toISOString()
                : undefined;
            const result = await issue.mutateAsync({
                credential_type: credentialType,
                ...(label.trim() ? { label: label.trim() } : {}),
                ...(expires_at ? { expires_at } : {}),
            });
            setIssuedSecret(result.credential || "");
            setLabel("");
            setExpiresAt("");
            setFeedback({ tone: "success", message: "Badge issued." });
        } catch (error) {
            setFeedback({
                tone: "danger",
                message: parseApiError(error).message,
            });
        }
    }

    async function submitLifecycle(
        credential: EmployeeBadge,
        action: "suspend" | "revoke" | "replace",
    ) {
        try {
            const result = await lifecycle.mutateAsync({
                credentialId: credential.id,
                action,
            });
            if (action === "replace" && result.credential) {
                setIssuedSecret(result.credential);
            }
            const actionLabel = {
                replace: "replaced",
                suspend: "suspended",
                revoke: "revoked",
            }[action];
            setFeedback({
                tone: "success",
                message: `Badge ${actionLabel}.`,
            });
        } catch (error) {
            setFeedback({
                tone: "danger",
                message: parseApiError(error).message,
            });
        }
    }

    return (
        <>
            <Modal
                isOpen
                onClose={onClose}
                title={`Employee badge for ${employeeName}`}
                description="Use this badge at Site checkpoints. It follows the same access policy as other credentials and is separate from any Party badge the employee holds."
                size="lg"
            >
                <div className="space-y-5">
                    {feedback ? (
                        <InlineAlert tone={feedback.tone}>
                            {feedback.message}
                        </InlineAlert>
                    ) : null}
                    {issuedSecret ? (
                        <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-success)]/40 bg-[var(--vms-success-subtle)] p-4">
                            <p className="text-sm font-semibold text-[var(--vms-ink)]">
                                Copy this secret now
                            </p>
                            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                                It cannot be shown again.
                            </p>
                            <code className="mt-3 block break-all rounded-[var(--vms-radius-control)] bg-[var(--vms-surface)] px-3 py-2 font-mono text-sm text-[var(--vms-ink)]">
                                {issuedSecret}
                            </code>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="min-h-11"
                                    onClick={async () => {
                                        try {
                                            await navigator.clipboard.writeText(issuedSecret);
                                            setFeedback({
                                                tone: "success",
                                                message: "Badge secret copied.",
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
                                    Copy secret
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="min-h-11"
                                    onClick={() => window.print()}
                                >
                                    Print badge
                                </Button>
                            </div>
                        </section>
                    ) : null}

                    {canManage ? (
                        <section className="space-y-2">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                                <Field id="employee-badge-type" label="Badge type">
                                    {(control) => (
                                        <select
                                            {...control}
                                            value={credentialType}
                                            onChange={(event) =>
                                                setCredentialType(
                                                    event.target.value as EmployeeBadgeType,
                                                )
                                            }
                                            className={fieldControlClassName}
                                        >
                                            <option value="badge_qr">Badge QR</option>
                                            <option value="permanent_code">Permanent code</option>
                                        </select>
                                    )}
                                </Field>
                                <Field id="employee-badge-label" label="Label">
                                    {(control) => (
                                        <input
                                            {...control}
                                            value={label}
                                            maxLength={255}
                                            onChange={(event) => setLabel(event.target.value)}
                                            placeholder="Main staff badge"
                                            className={fieldControlClassName}
                                        />
                                    )}
                                </Field>
                                <Field id="employee-badge-expiry" label="Expires">
                                    {(control) => (
                                        <input
                                            {...control}
                                            type="datetime-local"
                                            value={expiresAt}
                                            onChange={(event) => setExpiresAt(event.target.value)}
                                            className={fieldControlClassName}
                                        />
                                    )}
                                </Field>
                                <Button
                                    className="min-h-11"
                                    disabled={employee.status !== "active" || issue.isPending}
                                    isLoading={issue.isPending}
                                    onClick={() => void submitIssue()}
                                >
                                    {credentialType === "badge_qr" ? (
                                        <QrCode className="h-4 w-4" />
                                    ) : (
                                        <KeyRound className="h-4 w-4" />
                                    )}
                                    Issue badge
                                </Button>
                            </div>
                            <p className="text-xs leading-[18px] text-[var(--vms-ink-muted)]">
                                Expiry is optional. Leave it blank for a badge with no expiry.
                            </p>
                        </section>
                    ) : (
                        <p className="text-sm text-[var(--vms-ink-muted)]">
                            You do not have permission to manage employee badges.
                        </p>
                    )}
                    {employee.status !== "active" && canManage ? (
                        <p className="text-sm text-[var(--vms-ink-muted)]">
                            This employee is {humanize(employee.status).toLowerCase()}. New
                            badges can only be issued to an active employee.
                        </p>
                    ) : null}

                    <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)]">
                        <header className="border-b border-[var(--vms-line)] px-4 py-3">
                            <h3 className="font-semibold">Badge history</h3>
                        </header>
                        {query.isPending ? (
                            <div
                                className="space-y-3 p-4"
                                role="status"
                                aria-label="Loading employee badges"
                            >
                                <Skeleton className="h-5 w-2/5" />
                                <Skeleton className="h-4 w-3/5" />
                                <Skeleton className="h-11 w-full" />
                            </div>
                        ) : query.isError ? (
                            <div className="flex flex-col items-start gap-2 p-4" role="alert">
                                <p className="text-sm font-medium text-[var(--vms-danger)]">
                                    Could not load employee badges.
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
                                    Retry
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
                                                        employeeBadgeTypeLabel(credential.credential_type)}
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
                                                {credential.expires_at
                                                    ? ` · Expires ${formatDateTime(credential.expires_at, siteTimezone)}`
                                                    : ""}
                                                {credential.last_used_at
                                                    ? ` · Last used ${formatDateTime(credential.last_used_at, siteTimezone)}`
                                                    : ""}
                                            </p>
                                        </div>
                                        {canManage &&
                                        (credential.status === "active" ||
                                            credential.status === "suspended") ? (
                                            <div className="flex flex-wrap gap-2">
                                                {employee.status === "active" ? (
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
                                                ) : null}
                                                {credential.status === "active" ? (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="min-h-11 sm:min-h-9"
                                                        disabled={lifecycle.isPending}
                                                        onClick={() =>
                                                            void submitLifecycle(credential, "suspend")
                                                        }
                                                    >
                                                        Suspend
                                                    </Button>
                                                ) : null}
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
                                        No badges issued
                                    </p>
                                    <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
                                        Issue a badge so this employee can check in and out at
                                        checkpoints.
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
