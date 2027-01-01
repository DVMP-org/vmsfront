"use client";

import { usePathname } from "next/navigation";

import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAuthStore } from "@/store/auth-store";

import { buildSiteGuide } from "./model";
import { pageGuideForPath } from "./pageGuides";
import { useSiteActivation, useSiteModuleList } from "./queries";
import { workspaceGuideKey } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { useWorkspaceGuideSession } from "./useWorkspaceGuideSession";
import { WorkspaceGuideModal } from "./WorkspaceGuideModal";

function normalizedPathname(pathname: string | null): string {
  const trimmed = (pathname ?? "/").replace(/\/+$/, "");
  return trimmed || "/";
}

/**
 * First-open Site guide. Mounted inside the admin shell's authority guards,
 * so it only exists for a verified Site administrator. It opens once per user
 * per Site when they land on the workspace home, and reopens on request from
 * the sidebar.
 */
export function WorkspaceGuideHost() {
  const pathname = usePathname();
  const workspace = useWorkspaceContext();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const context = workspace.data;
  const siteId = context?.site_id ?? null;
  const isEligible =
    !!siteId &&
    !!userId &&
    !workspace.isPending &&
    context?.management?.is_administrator === true;
  const key = siteId ? workspaceGuideKey("site", siteId) : null;

  const session = useWorkspaceGuideSession({
    workspaceKey: key,
    isEligible,
    isHome: normalizedPathname(pathname) === "/admin",
    userId,
  });
  const requestPageGuide = useWorkspaceGuideUi(
    (state) => state.requestPageGuide,
  );
  const activeGuide = useWorkspaceGuideUi((state) => state.activeGuide);

  const activation = useSiteActivation(siteId, session.isOpen);
  const siteModules = useSiteModuleList(siteId, session.isOpen && isEligible);

  const guide =
    session.isOpen && key && context && activation.data
      ? buildSiteGuide({
          context,
          activation: activation.data,
          siteModules: siteModules.data ?? null,
        })
      : null;

  if (!guide || !key || !context || activeGuide !== "workspace") return null;

  return (
    <WorkspaceGuideModal
      guide={guide}
      initialStep={session.lastStep}
      siteId={siteId}
      onDismiss={session.dismiss}
      onComplete={session.complete}
      onOpenDestination={(href, options) => {
        if (
          pageGuideForPath(href, {
            useCase: context.effective_use_case,
            modules: context.modules,
          })
        ) {
          requestPageGuide(href, {
            auto: false,
            ...(options?.create ? { startAt: "create" as const } : {}),
          });
        }
      }}
    />
  );
}
