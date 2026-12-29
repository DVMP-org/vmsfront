"use client";

import { Check, Clock3, X } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  PanelState,
  ReportPanel,
  StaleDataBanner,
} from "@/features/dashboard/DashboardPrimitives";
import { formatDateTime } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { humanize } from "@/lib/strings";
import {
  useDecideStayExtensionRequest,
  useStayExtensionRequests,
} from "./queries";

export function StayExtensionRequestsPanel({
  contextKey,
  siteTimezone,
  canReview,
  stayId,
  status = "pending",
  showEmptyState = false,
  hideWhileLoading = false,
}: {
  contextKey: string;
  siteTimezone?: string | null;
  canReview: boolean;
  stayId?: string;
  status?: string;
  showEmptyState?: boolean;
  hideWhileLoading?: boolean;
}) {
  const requests = useStayExtensionRequests(contextKey, true, {
    stayId,
    status,
  });
  if (hideWhileLoading && requests.isPending) return null;
  if (
    !showEmptyState &&
    !requests.isPending &&
    !requests.isError &&
    !requests.data?.length
  ) {
    return null;
  }

  return (
    <ReportPanel
      eyebrow="Guest requests"
      title={stayId ? "Stay extension request" : "Stay extension requests"}
      description="Approve only when the room is available. Hotel checkout still requires a balanced folio."
    >
      {requests.isError && requests.data ? (
        <StaleDataBanner
          message={parseApiError(requests.error).message}
          onRetry={() => void requests.refetch()}
          isRetrying={requests.isFetching}
        />
      ) : null}
      {requests.isPending && !requests.data ? (
        <PanelState
          compact
          kind="loading"
          title="Loading extension requests"
          description="Fetching requests for this hotel."
        />
      ) : requests.isError && !requests.data ? (
        <PanelState
          compact
          kind="error"
          title="Extension requests unavailable"
          description={parseApiError(requests.error).message}
          onRetry={() => void requests.refetch()}
        />
      ) : requests.data?.length ? (
        <ul className="divide-y divide-[var(--vms-line)]">
          {requests.data.map((request) => (
            <ExtensionRequestRow
              key={request.id}
              contextKey={contextKey}
              request={request}
              siteTimezone={siteTimezone}
              canReview={canReview}
            />
          ))}
        </ul>
      ) : (
        <PanelState
          compact
          kind="empty"
          title={
            stayId
              ? "No extension request for this stay"
              : "No pending extension requests"
          }
          description={
            stayId
              ? "There is no extension request recorded for this stay."
              : "New requests from in-house guests will appear here for review."
          }
        />
      )}
    </ReportPanel>
  );
}

function ExtensionRequestRow({
  contextKey,
  request,
  siteTimezone,
  canReview,
}: {
  contextKey: string;
  request: NonNullable<
    ReturnType<typeof useStayExtensionRequests>["data"]
  >[number];
  siteTimezone?: string | null;
  canReview: boolean;
}) {
  const decision = useDecideStayExtensionRequest(contextKey);
  const decide = (value: "approve" | "decline") =>
    decision.mutate({ requestId: request.id, decision: value });

  return (
    <li className="flex flex-wrap items-start gap-4 px-5 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-[var(--vms-ink)]">
            {request.guest_name || "Hotel guest"}
            {request.room_name ? ` · ${request.room_name}` : ""}
          </p>
          {request.status !== "pending" ? (
            <StatusBadge
              tone={request.status === "approved" ? "success" : "danger"}
              className="text-[11px]"
            >
              {humanize(request.status)}
            </StatusBadge>
          ) : null}
        </div>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-[var(--vms-ink-muted)]">
          <Clock3 aria-hidden className="h-3.5 w-3.5" />
          Requested departure{" "}
          {formatDateTime(request.requested_check_out, siteTimezone)}
        </p>
        {request.message ? (
          <p className="mt-2 text-sm leading-6 text-[var(--vms-ink-muted)]">
            {request.message}
          </p>
        ) : null}
      </div>
      {request.status === "pending" ? (
        canReview ? (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              disabled={decision.isPending}
              isLoading={
                decision.isPending && decision.variables?.decision === "approve"
              }
              onClick={() => decide("approve")}
            >
              <Check aria-hidden className="h-3.5 w-3.5" />
              Approve
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={decision.isPending}
              isLoading={
                decision.isPending && decision.variables?.decision === "decline"
              }
              onClick={() => decide("decline")}
            >
              <X aria-hidden className="h-3.5 w-3.5" />
              Decline
            </Button>
          </div>
        ) : (
          <p className="text-xs text-[var(--vms-ink-muted)]">
            Hospitality stay update permission is required to review.
          </p>
        )
      ) : null}
    </li>
  );
}
