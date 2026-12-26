"use client";

import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { RequestErrorState } from "@/components/ui/RequestErrorState";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { getApiErrorStatus } from "@/lib/error-utils";
import { hasAdminPermission } from "@/lib/permissions";

/**
 * Organization management is an owner/delegated-administrator surface.
 *
 * Membership alone is not enough: a Site administrator is still an
 * organization member, but they must not inherit organization ownership or
 * portfolio administration. The server enforces the same grants on every
 * organization endpoint; this guard only prevents a confusing empty shell.
 */
export function OrganizationAccessGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = useAdminProfile();
  const organization = useCurrentOrganization();

  const canManage = hasAdminPermission(profile.data, [
    "organizations.show",
    "admins.list",
  ]);
  const verificationFailed = profile.isError || organization.isError;
  const accessCheckRejected = [profile.error, organization.error].some(
    (error) => [401, 403, 404].includes(getApiErrorStatus(error) ?? 0),
  );

  if (
    verificationFailed &&
    (accessCheckRejected || !profile.data || !canManage)
  ) {
    return (
      <RequestErrorState
        variant="blocking"
        title="Organization access could not be verified"
        description="We couldn’t refresh your organization permissions. Check your connection and try again."
        onRetry={() => {
          void profile.refetch();
          void organization.refetch();
        }}
        isRetrying={profile.isFetching || organization.isFetching}
      />
    );
  }

  if (profile.isPending || organization.isPending) {
    return <PageSkeleton label="Loading organization administration" />;
  }

  if (!canManage) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="w-full max-w-lg rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-6 text-center sm:p-8">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[var(--vms-warning-subtle)] text-[var(--vms-warning)]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-xl font-semibold tracking-[-0.02em] text-[var(--vms-ink)]">
            Organization management is restricted
          </h1>
          <p className="mt-2 text-sm leading-6 text-[var(--vms-ink-muted)]">
            Only organization owners and explicitly delegated administrators can
            open this workspace. Site administration remains available inside
            the Site workspaces you are authorized to manage.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild variant="outline">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Open Workspaces
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {verificationFailed ? (
        <div className="px-4 pt-3 sm:px-6">
          <InlineAlert
            tone="warning"
            title="Organization access check could not be refreshed"
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  void profile.refetch();
                  void organization.refetch();
                }}
                isLoading={profile.isFetching || organization.isFetching}
              >
                Retry check
              </Button>
            }
          >
            Showing the workspace using the last successful permission check.
          </InlineAlert>
        </div>
      ) : null}
      {children}
    </>
  );
}
