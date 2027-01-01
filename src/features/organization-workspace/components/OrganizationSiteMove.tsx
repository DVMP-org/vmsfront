"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, MoveRight } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { InlineAlert } from "@/components/ui/InlineAlert";
import { Field, fieldControlClassName } from "@/components/ui/form/Field";
import { OrganizationAdminHeader } from "@/features/organization-admin/OrganizationAdminHeader";
import { useAdminProfile } from "@/hooks/use-admin-profile";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { parseApiError } from "@/lib/error-utils";
import { hasAdminPermission } from "@/lib/permissions";

import { parentSiteOptions, subtreeSiteIds } from "../lib";
import {
  useMoveOrganizationSite,
  useOrganizationSite,
  useOrganizationSites,
} from "../queries";
import { SectionHeading, SurfaceCard } from "./organization-ui";

export function OrganizationSiteMove({ siteId }: { siteId: string }) {
  const router = useRouter();
  const { organization } = useCurrentOrganization();
  const slug = organization?.slug ?? null;
  const detail = useOrganizationSite(slug, siteId);
  const portfolio = useOrganizationSites(slug);
  const profile = useAdminProfile();
  const move = useMoveOrganizationSite(slug);
  const [parentId, setParentId] = useState<string>("");
  const [parentError, setParentError] = useState("");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (detail.data && !initialized) {
      setParentId(detail.data.parent_site_id ?? "");
      setInitialized(true);
    }
  }, [detail.data, initialized]);

  const options = useMemo(() => {
    const excluded = subtreeSiteIds(portfolio.data ?? [], siteId);
    return parentSiteOptions(portfolio.data ?? [], excluded);
  }, [portfolio.data, siteId]);
  const hasParentChange =
    initialized && parentId !== (detail.data?.parent_site_id ?? "");

  const canMove =
    profile.isSuccess &&
    !profile.isError &&
    hasAdminPermission(profile.data, "places.move");

  if (detail.isPending) {
    return (
      <div role="status" className="space-y-4">
        <span className="sr-only">Loading Site</span>
        <div className="h-9 w-72 animate-pulse motion-reduce:animate-none rounded bg-[var(--vms-surface-subtle)]" />
        <div className="h-56 animate-pulse motion-reduce:animate-none rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]" />
      </div>
    );
  }

  if ((detail.isError && !detail.data) || !detail.data) {
    return (
      <div className="space-y-4">
        <OrganizationAdminHeader
          eyebrow="Portfolio"
          title="Site unavailable"
          description="This Site could not be loaded for the current organization."
          backHref="/organization/sites"
          backLabel="Back to Sites"
        />
        <InlineAlert
          tone="danger"
          title="Site could not be loaded"
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={() => detail.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(detail.error).message}
        </InlineAlert>
      </div>
    );
  }

  const site = detail.data;
  const currentParent = site.parent_site_id
    ? (portfolio.data?.find((item) => item.id === site.parent_site_id) ?? null)
    : null;

  if (!canMove) {
    return (
      <div className="space-y-4">
        <OrganizationAdminHeader
          eyebrow="Portfolio"
          title={`Move ${site.name}`}
          description="Change the Site's position in the organization hierarchy."
          backHref={`/organization/sites/${site.id}`}
          backLabel="Back to Site"
        />
        <InlineAlert tone="warning" title="Moving unavailable">
          Your current role cannot move organization Sites.
        </InlineAlert>
      </div>
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!portfolio.data || !hasParentChange) return;
    if (move.isError) move.reset();
    if (parentId && !options.some((option) => option.id === parentId)) {
      setParentError("Choose a valid parent Site in this organization.");
      return;
    }
    setParentError("");
    move.mutate(
      {
        siteId: site.id,
        parentSiteId: parentId || null,
      },
      {
        onSuccess: () => {
          router.push(`/organization/sites/${site.id}`);
        },
      },
    );
  }

  const parsedMoveError = move.isError ? parseApiError(move.error) : null;
  const moveFieldErrors = parsedMoveError?.fieldErrors ?? {};
  const parentFieldError =
    moveFieldErrors.parent_site_id || moveFieldErrors.parentSiteId;
  const hasUnmappedMoveError = Object.keys(moveFieldErrors).some(
    (field) => field !== "parent_site_id" && field !== "parentSiteId",
  );
  const serverError =
    parsedMoveError &&
    (Object.keys(moveFieldErrors).length === 0 || hasUnmappedMoveError)
      ? parsedMoveError.message
      : null;

  return (
    <div className="space-y-5">
      <OrganizationAdminHeader
        eyebrow="Portfolio"
        title={`Move ${site.name}`}
        description={
          currentParent
            ? `Currently nested under ${currentParent.name}.`
            : "Currently at the organization root."
        }
        backHref={`/organization/sites/${site.id}`}
        backLabel="Back to Site"
      />

      {detail.isError ? (
        <InlineAlert
          tone="warning"
          title="Site details may be out of date"
          action={
            <Button
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={() => void detail.refetch()}
              isLoading={detail.isFetching}
            >
              Retry
            </Button>
          }
        >
          The latest refresh failed. The loaded Site hierarchy remains available
          for review.
        </InlineAlert>
      ) : null}

      {portfolio.isError ? (
        <InlineAlert
          tone={portfolio.data ? "warning" : "danger"}
          title={
            portfolio.data
              ? "Parent Site choices could not be refreshed"
              : "Parent Site choices could not be loaded"
          }
          action={
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              isLoading={portfolio.isFetching}
              onClick={() => void portfolio.refetch()}
            >
              Retry
            </Button>
          }
        >
          {parseApiError(portfolio.error).message}{" "}
          {portfolio.data
            ? "The loaded hierarchy remains available; the server will validate a move."
            : "Moving is unavailable until the organization hierarchy loads."}
        </InlineAlert>
      ) : null}

      {portfolio.isPending && !portfolio.data ? (
        <p role="status" className="text-sm text-[var(--vms-ink-muted)]">
          Loading available parent Sites…
        </p>
      ) : null}

      <form onSubmit={submit} className="space-y-5">
        <SurfaceCard>
          <SectionHeading
            title="New position"
            description="Choose the Site that should contain this Site. The organization root is available for top-level Sites."
          />
          <div className="space-y-5 px-4 py-4 sm:px-5">
            {serverError ? (
              <InlineAlert tone="danger" title="Site could not be moved">
                {serverError}
              </InlineAlert>
            ) : null}
            <Field
              id="site-parent"
              label="Parent Site"
              error={parentError || parentFieldError}
              description="A Site cannot be moved beneath itself or one of its own child Sites."
            >
              {(control) => (
                <select
                  {...control}
                  value={parentId}
                  disabled={!initialized || !portfolio.data || move.isPending}
                  onChange={(event) => {
                    setParentId(event.target.value);
                    setParentError("");
                    if (move.isError) move.reset();
                  }}
                  className={fieldControlClassName}
                >
                  <option value="">Organization root</option>
                  {options.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
        </SurfaceCard>

        <div className="sticky bottom-0 z-20 -mx-4 flex flex-col-reverse gap-2 border-t border-[var(--vms-line)] bg-[var(--vms-surface)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[var(--vms-shadow-overlay)] sm:static sm:mx-0 sm:flex-row sm:justify-end sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none">
          <Button type="button" variant="outline" className="min-h-11" asChild>
            <Link href={`/organization/sites/${site.id}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Cancel
            </Link>
          </Button>
          <Button
            type="submit"
            className="min-h-11"
            disabled={
              move.isPending ||
              !initialized ||
              !portfolio.data ||
              !hasParentChange
            }
          >
            {move.isPending ? (
              <Loader2
                className="h-4 w-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <MoveRight className="h-4 w-4" aria-hidden="true" />
            )}
            {move.isPending ? "Moving" : "Move Site"}
          </Button>
        </div>
      </form>
    </div>
  );
}
