"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  useCurrentSubscription,
  useUpdateSubscription,
  useCancelSubscription,
  useReactivateSubscription,
} from "@/hooks/use-subscription";
import { useCurrentOrganization, usePlans } from "@/hooks/use-organization";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { InlineAlert } from "@/components/ui/InlineAlert";
import {
  Crown,
  Calendar,
  CreditCard,
  AlertTriangle,
  ArrowRight,
  Check,
  X,
  Zap,
  RefreshCw,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatMoneyWithCode } from "@/lib/currency";
import { formatDate } from "@/lib/datetime";
import { parseApiError } from "@/lib/error-utils";
import { SubscriptionStatus, Plan } from "@/types/subscription";
import { planEntitlements } from "@/features/subscription/plan-entitlements";

function StatusBadge({ status }: { status: SubscriptionStatus }) {
  const config = {
    [SubscriptionStatus.ACTIVE]: {
      label: "Active",
      variant: "success" as const,
    },
    [SubscriptionStatus.PAST_DUE]: {
      label: "Past Due",
      variant: "warning" as const,
    },
    [SubscriptionStatus.CANCELED]: {
      label: "Canceled",
      variant: "danger" as const,
    },
  };

  const { label, variant } = config[status] || {
    label: status,
    variant: "default" as const,
  };

  return <Badge variant={variant}>{label}</Badge>;
}

function ChangePlanModal({
  isOpen,
  onClose,
  currentPlanId,
  currentBillingCycle,
}: {
  isOpen: boolean;
  onClose: () => void;
  currentPlanId: string;
  currentBillingCycle: string;
}) {
  const {
    data: plans,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = usePlans();
  const { mutate: updateSubscription, isPending } = useUpdateSubscription();
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    currentBillingCycle as "monthly" | "yearly",
  );

  const activePlans =
    plans
      ?.filter((p) => p.is_active)
      .sort((a, b) => a.sort_order - b.sort_order) || [];

  const handleChangePlan = () => {
    if (!selectedPlanId) return;
    updateSubscription(
      { plan_id: selectedPlanId, billing_cycle: billingCycle },
      { onSuccess: onClose },
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Change Plan">
      <div className="space-y-6">
        {/* Billing Cycle Toggle */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 p-1 rounded-lg bg-[var(--vms-surface-subtle)] ">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              aria-pressed={billingCycle === "monthly"}
              className={cn(
                "min-h-11 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                billingCycle === "monthly"
                  ? "bg-[var(--vms-surface)] shadow-sm"
                  : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              aria-pressed={billingCycle === "yearly"}
              className={cn(
                "min-h-11 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                billingCycle === "yearly"
                  ? "bg-[var(--vms-surface)] shadow-sm"
                  : "text-[var(--vms-ink-muted)] hover:text-[var(--vms-ink)]",
              )}
            >
              Yearly
            </button>
          </div>
        </div>

        {/* Plans */}
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ) : isError && !plans ? (
          <InlineAlert
            tone="danger"
            title="Subscription plans could not be loaded"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                isLoading={isFetching}
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            }
          >
            {parseApiError(error).message}
          </InlineAlert>
        ) : isError && activePlans.length === 0 ? (
          <InlineAlert
            tone="warning"
            title="The available plan list could not be refreshed"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                isLoading={isFetching}
                onClick={() => void refetch()}
              >
                Retry
              </Button>
            }
          >
            The last loaded list had no active plans. Retry before changing your
            subscription.
          </InlineAlert>
        ) : activePlans.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--vms-line-strong)] p-5 text-center">
            <p className="text-sm font-semibold text-[var(--vms-ink)]">
              No active plans are available
            </p>
            <p className="mt-1 text-sm text-[var(--vms-ink-muted)]">
              Check back later or contact your organization administrator.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {isError ? (
              <InlineAlert
                tone="warning"
                title="Showing the last loaded plans"
                action={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11"
                    isLoading={isFetching}
                    onClick={() => void refetch()}
                  >
                    Retry
                  </Button>
                }
              >
                The latest refresh failed. Existing plan choices remain
                available.
              </InlineAlert>
            ) : null}
            <div className="max-h-[400px] space-y-3 overflow-y-auto pr-1">
              {activePlans.map((plan) => {
                const price =
                  billingCycle === "monthly"
                    ? plan.price_monthly
                    : plan.price_yearly;
                const isCurrentPlan = plan.id === currentPlanId;
                const isSelected = plan.id === selectedPlanId;

                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => !isCurrentPlan && setSelectedPlanId(plan.id)}
                    disabled={isCurrentPlan}
                    aria-pressed={isSelected}
                    className={cn(
                      "w-full p-4 rounded-lg border-2 text-left transition-colors",
                      isCurrentPlan
                        ? "border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] cursor-not-allowed opacity-60"
                        : isSelected
                          ? "border-[var(--vms-action)] bg-[var(--vms-action)]/5"
                          : "border-[var(--vms-line)] hover:border-[var(--vms-line)]",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--vms-ink)] ">
                            {plan.name}
                          </span>
                          {isCurrentPlan && (
                            <Badge variant="outline" className="text-xs">
                              Current
                            </Badge>
                          )}
                        </div>
                        {plan.description && (
                          <p className="text-sm text-[var(--vms-ink-muted)] mt-1">
                            {plan.description}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-bold text-[var(--vms-ink)] ">
                          {formatMoneyWithCode(price, plan.currency)}
                        </span>
                        <span className="text-sm text-[var(--vms-ink-muted)]">
                          /{billingCycle === "monthly" ? "mo" : "yr"}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleChangePlan}
            disabled={!selectedPlanId || isPending}
            isLoading={isPending}
          >
            Change Plan
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function CancelSubscriptionModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { mutate: cancelSubscription, isPending } = useCancelSubscription();
  const [cancelImmediately, setCancelImmediately] = useState(false);

  const handleCancel = () => {
    cancelSubscription(cancelImmediately, { onSuccess: onClose });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Cancel Subscription">
      <div className="space-y-6">
        <div className="flex items-start gap-4 p-4 rounded-lg bg-amber-50 border border-amber-200 ">
          <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="font-medium text-amber-800 ">
              Are you sure you want to cancel?
            </h4>
            <p className="text-sm text-amber-700 mt-1">
              You will lose access to premium features when your subscription
              ends.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-3 p-4 rounded-lg border cursor-pointer hover:bg-[var(--vms-surface-subtle)] ">
            <input
              type="radio"
              name="cancelType"
              checked={!cancelImmediately}
              onChange={() => setCancelImmediately(false)}
              className="h-4 w-4 text-[var(--vms-ink)]"
            />
            <div>
              <span className="font-medium text-[var(--vms-ink)] ">
                Cancel at period end
              </span>
              <p className="text-sm text-[var(--vms-ink-muted)]">
                Keep access until your current billing period ends
              </p>
            </div>
          </label>
          <label className="flex items-center gap-3 p-4 rounded-lg border cursor-pointer hover:bg-[var(--vms-surface-subtle)] ">
            <input
              type="radio"
              name="cancelType"
              checked={cancelImmediately}
              onChange={() => setCancelImmediately(true)}
              className="h-4 w-4 text-[var(--vms-ink)]"
            />
            <div>
              <span className="font-medium text-[var(--vms-ink)] ">
                Cancel immediately
              </span>
              <p className="text-sm text-[var(--vms-ink-muted)]">
                Lose access right away (no refund)
              </p>
            </div>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onClose}>
            Keep Subscription
          </Button>
          <Button
            variant="destructive"
            onClick={handleCancel}
            isLoading={isPending}
          >
            Cancel Subscription
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function SubscriptionSection() {
  const router = useRouter();
  const { organization } = useCurrentOrganization();
  const {
    data: subscription,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useCurrentSubscription();
  const { mutate: reactivate, isPending: isReactivating } =
    useReactivateSubscription();
  const [showChangePlanModal, setShowChangePlanModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const hasSubscription =
    subscription && subscription.status !== SubscriptionStatus.CANCELED;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-72 mt-2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-10 w-32" />
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isError && subscription === undefined) {
    return (
      <InlineAlert
        tone="danger"
        title="Subscription details could not be loaded"
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            isLoading={isFetching}
            onClick={() => void refetch()}
          >
            Retry
          </Button>
        }
      >
        {parseApiError(error).message}
      </InlineAlert>
    );
  }

  const staleNotice = isError ? (
    <InlineAlert
      tone="warning"
      title="Showing the last loaded subscription"
      action={
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          isLoading={isFetching}
          onClick={() => void refetch()}
        >
          Retry
        </Button>
      }
    >
      The latest refresh failed. The previously loaded subscription state is
      still shown.
    </InlineAlert>
  ) : null;

  // No subscription - show CTA to subscribe
  if (!subscription || !hasSubscription) {
    return (
      <div className="space-y-6">
        {staleNotice}
        <Card>
          <CardContent className="py-12">
            <div className="text-center max-w-md mx-auto">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--vms-action)]/10 mb-6">
                <Zap className="h-8 w-8 text-[var(--vms-ink)]" />
              </div>
              <h2 className="text-2xl font-bold text-[var(--vms-ink)] mb-2">
                No Active Subscription
              </h2>
              <p className="text-[var(--vms-ink-muted)] mb-6">
                {organization?.name} doesn&apos;t have an active subscription.
                Subscribe to a plan to unlock all features.
              </p>
              <Button
                onClick={() => router.push("/organizations/plans")}
                size="lg"
              >
                <Crown className="mr-2 h-5 w-5" />
                View Plans
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>

              {subscription?.status === SubscriptionStatus.CANCELED &&
                !subscription?.cancel_at_period_end && (
                  <div className="mt-6 p-4 rounded-lg bg-[var(--vms-surface-subtle)] ">
                    <p className="text-sm text-[var(--vms-ink-muted)] mb-3">
                      Your subscription was cancelled. You can reactivate it to
                      continue where you left off.
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => reactivate()}
                      isLoading={isReactivating}
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Reactivate Subscription
                    </Button>
                  </div>
                )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Active subscription
  const plan = subscription.plan;
  const currentPrice =
    subscription.billing_cycle === "yearly"
      ? plan?.price_yearly
      : plan?.price_monthly;
  const entitlements = planEntitlements(plan?.features, subscription.usage);

  return (
    <div className="space-y-6">
      {staleNotice}
      {/* Current Plan */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-3">
                <Crown className="h-5 w-5 text-[var(--vms-ink)]" />
                Current Plan
              </CardTitle>
              <CardDescription className="mt-1">
                Manage your subscription and billing
              </CardDescription>
            </div>
            <StatusBadge status={subscription.status} />
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Plan Details */}
          <div className="p-6 rounded-xl border border-[var(--vms-line)] bg-[var(--vms-surface)]">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-xl font-bold text-[var(--vms-ink)] ">
                  {plan?.name || "Unknown Plan"}
                </h3>
                <p className="text-[var(--vms-ink-muted)] mt-1">
                  {plan?.description}
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-[var(--vms-ink)] ">
                  {currentPrice != null && plan
                    ? formatMoneyWithCode(currentPrice, plan.currency)
                    : "—"}
                </div>
                <div className="text-sm text-[var(--vms-ink-muted)]">
                  per{" "}
                  {subscription.billing_cycle === "yearly" ? "year" : "month"}
                </div>
              </div>
            </div>

            {entitlements.length > 0 ? (
              <div className="mt-5 border-t border-[var(--vms-line)] pt-5">
                <h4 className="text-sm font-semibold text-[var(--vms-ink)]">
                  Plan limits and benefits
                </h4>
                <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {entitlements.map((feature) => (
                    <div
                      key={feature.key}
                      className="flex items-start gap-2 text-sm"
                    >
                      <Check
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vms-success)]"
                      />
                      <div>
                        <dt className="font-medium text-[var(--vms-ink)]">
                          {feature.label}
                        </dt>
                        <dd className="text-[var(--vms-ink-muted)]">
                          {feature.detail}
                        </dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>

          {/* Billing Info */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-lg bg-[var(--vms-surface-subtle)] ">
              <div className="flex items-center gap-2 text-[var(--vms-ink-muted)] mb-1">
                <Calendar className="h-4 w-4" />
                <span className="text-sm">Current Period</span>
              </div>
              <div className="font-medium text-[var(--vms-ink)] ">
                {subscription.current_period_start &&
                subscription.current_period_end
                  ? `${formatDate(subscription.current_period_start)} - ${formatDate(
                      subscription.current_period_end,
                    )}`
                  : "—"}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[var(--vms-surface-subtle)] ">
              <div className="flex items-center gap-2 text-[var(--vms-ink-muted)] mb-1">
                <CreditCard className="h-4 w-4" />
                <span className="text-sm">Next Billing</span>
              </div>
              <div className="font-medium text-[var(--vms-ink)] ">
                {subscription.current_period_end
                  ? formatDate(subscription.current_period_end)
                  : "—"}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-[var(--vms-surface-subtle)] ">
              <div className="flex items-center gap-2 text-[var(--vms-ink-muted)] mb-1">
                <RefreshCw className="h-4 w-4" />
                <span className="text-sm">Billing Cycle</span>
              </div>
              <div className="font-medium text-[var(--vms-ink)] capitalize">
                {subscription.billing_cycle || "Monthly"}
              </div>
            </div>
          </div>

          {/* Cancellation Warning */}
          {subscription.cancel_at_period_end && (
            <div className="flex items-start gap-4 p-4 rounded-lg bg-amber-50 border border-amber-200 ">
              <AlertTriangle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-medium text-amber-800 ">
                  Subscription Ending
                </h4>
                <p className="text-sm text-amber-700 mt-1">
                  Your subscription will end on{" "}
                  {subscription.current_period_end
                    ? formatDate(subscription.current_period_end)
                    : "the end of the billing period"}
                  . You can reactivate before then to keep your access.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => reactivate()}
                isLoading={isReactivating}
              >
                Reactivate
              </Button>
            </div>
          )}

          {/* Trial Info */}
          {subscription.trial_ends_at &&
            new Date(subscription.trial_ends_at) > new Date() && (
              <div className="flex items-start gap-4 p-4 rounded-lg bg-blue-50 border border-blue-200 ">
                <Zap className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-medium text-blue-800 ">Trial Active</h4>
                  <p className="text-sm text-blue-700 mt-1">
                    Your trial ends on {formatDate(subscription.trial_ends_at)}.
                    Add a payment method to continue after the trial.
                  </p>
                </div>
              </div>
            )}

          {/* Actions */}
          <div className="flex flex-wrap gap-3 pt-4 border-t">
            <Button onClick={() => setShowChangePlanModal(true)}>
              <ArrowRight className="mr-2 h-4 w-4" />
              Change Plan
            </Button>
            {!subscription.cancel_at_period_end && (
              <Button
                variant="outline"
                onClick={() => setShowCancelModal(true)}
              >
                <X className="mr-2 h-4 w-4" />
                Cancel Subscription
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Modals */}
      <ChangePlanModal
        isOpen={showChangePlanModal}
        onClose={() => setShowChangePlanModal(false)}
        currentPlanId={subscription.plan_id}
        currentBillingCycle={subscription.billing_cycle || "monthly"}
      />
      <CancelSubscriptionModal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
      />
    </div>
  );
}
