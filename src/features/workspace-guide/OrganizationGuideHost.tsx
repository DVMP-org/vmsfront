"use client";

import { usePathname } from "next/navigation";

import { useUseCaseCatalog } from "@/features/organization-onboarding/queries";
import {
  useOrganizationActivation,
  useOrganizationSites,
} from "@/features/organization-workspace/queries";
import { useCurrentOrganization } from "@/hooks/use-organization";
import { useAuthStore } from "@/store/auth-store";

import { buildOrganizationGuide } from "./model";
import { workspaceGuideKey } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { useWorkspaceGuideSession } from "./useWorkspaceGuideSession";
import { WorkspaceGuideModal } from "./WorkspaceGuideModal";

function normalizedPathname(pathname: string | null): string {
  const trimmed = (pathname ?? "/").replace(/\/+$/, "");
  return trimmed || "/";
}

/**
 * First-open Organization guide. Mounted inside `OrganizationAccessGuard`,
 * so it only exists for verified organization administrators. It opens once
 * per user per organization on the organization home and reopens from the
 * organization sidebar.
 */
export function OrganizationGuideHost() {
  const pathname = usePathname();
  const { organization } = useCurrentOrganization();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const slug = organization?.slug ?? null;
  const isEligible = !!slug && !!userId;
  const key = slug ? workspaceGuideKey("organization", slug) : null;

  const session = useWorkspaceGuideSession({
    workspaceKey: key,
    isEligible,
    isHome: normalizedPathname(pathname) === "/organization",
    userId,
  });

  const activeGuide = useWorkspaceGuideUi((state) => state.activeGuide);
  const activation = useOrganizationActivation(slug, {
    enabled: session.isOpen,
  });
  const sites = useOrganizationSites(slug, { enabled: session.isOpen });
  const catalog = useUseCaseCatalog(session.isOpen);

  const guide =
    session.isOpen && key && organization && activation.data
      ? buildOrganizationGuide({
          organization: {
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
          },
          activation: activation.data,
          catalog: catalog.data ?? null,
          sites: sites.data ?? null,
        })
      : null;

  if (!guide || !key || activeGuide !== "workspace") return null;

  return (
    <WorkspaceGuideModal
      guide={guide}
      initialStep={session.lastStep}
      onDismiss={session.dismiss}
      onComplete={session.complete}
    />
  );
}
