"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { useAuthStore } from "@/store/auth-store";

import { PageGuide } from "./PageGuide";
import {
  guidePathname,
  pageGuideForPath,
  type PageGuideSpec,
} from "./pageGuides";
import { useWorkspaceGuidePreference } from "./queries";
import {
  workspaceModuleGuideKey,
  type WorkspaceGuideRecord,
} from "./state";
import { useWorkspaceGuideUi } from "./store";
import { useWorkspaceGuideRecorder } from "./useWorkspaceGuideSession";

function moduleGuideAlreadySeen(
  record: WorkspaceGuideRecord | undefined,
): boolean {
  return Boolean(record?.dismissedAt || record?.completedAt);
}

/**
 * Runs the page guide for a module once its page is on screen. Requests come
 * from the setup wizard opening a destination page, from clicking a module in
 * the Site sidebar, or from the sidebar Page guide control. Progress is saved
 * per Site and module in the account preference.
 */
export function WorkspacePageGuideHost() {
  const pathname = usePathname();
  const workspace = useWorkspaceContext();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const context = workspace.data;
  const siteId = context?.site_id ?? null;
  const useCase = context?.effective_use_case ?? null;
  const modules = context?.modules;
  const isEligible =
    !!siteId &&
    !!userId &&
    !workspace.isPending &&
    context?.management?.is_administrator === true;

  const preference = useWorkspaceGuidePreference(userId, isEligible);
  const request = useWorkspaceGuideUi((state) => state.pageGuideRequest);
  const clearRequest = useWorkspaceGuideUi(
    (state) => state.clearPageGuideRequest,
  );
  const activeGuide = useWorkspaceGuideUi((state) => state.activeGuide);
  const claimGuide = useWorkspaceGuideUi((state) => state.claimGuide);
  const releaseGuide = useWorkspaceGuideUi((state) => state.releaseGuide);
  const [open, setOpen] = useState<{
    key: string;
    guide: PageGuideSpec;
    start: number;
    autoActivate: boolean;
  } | null>(null);
  const lastStepRef = useRef(0);
  const settledRef = useRef(false);
  const record = useWorkspaceGuideRecorder(open?.key ?? null, userId);

  useEffect(() => {
    if (!isEligible || !siteId || !request) return;
    if (!preference.isSuccess && !preference.isError) return;
    const guide = pageGuideForPath(request.href, { useCase, modules });
    if (!guide) {
      clearRequest();
      return;
    }
    if (guidePathname(pathname) !== guidePathname(request.href)) return;
    const key = workspaceModuleGuideKey(siteId, guide.id);
    const stored = preference.isSuccess ? preference.data[key] : undefined;
    clearRequest();
    if (request.auto && moduleGuideAlreadySeen(stored)) return;
    const createIndex =
      request.startAt === "create"
        ? guide.steps.findIndex((item) => item.key === "create")
        : -1;
    const opensCreate = createIndex >= 0;
    const start = opensCreate
      ? createIndex
      : stored?.completedAt
        ? 0
        : (stored?.lastStep ?? 0);
    lastStepRef.current = start;
    settledRef.current = false;
    claimGuide("page");
    setOpen({ key, guide, start, autoActivate: opensCreate });
  }, [
    isEligible,
    siteId,
    request,
    preference.isSuccess,
    preference.isError,
    preference.data,
    pathname,
    useCase,
    modules,
    clearRequest,
    claimGuide,
  ]);

  const onGuidePage =
    !!open &&
    open.guide.paths.some(
      (path) => guidePathname(path) === guidePathname(pathname),
    );

  useEffect(() => {
    if (open && !onGuidePage) {
      setOpen(null);
    }
  }, [open, onGuidePage]);

  useEffect(() => {
    if (!open || !activeGuide || activeGuide === "page") return;
    settledRef.current = true;
    setOpen(null);
    record({ lastStep: lastStepRef.current });
  }, [open, activeGuide, record]);

  useEffect(() => {
    if (!open) return;
    return () => {
      if (settledRef.current) return;
      settledRef.current = true;
      record({ lastStep: lastStepRef.current });
    };
  }, [open, record]);

  useEffect(() => {
    if (!open) releaseGuide("page");
  }, [open, releaseGuide]);

  useEffect(() => () => releaseGuide("page"), [releaseGuide]);

  if (!open || !onGuidePage || !isEligible || activeGuide !== "page") {
    return null;
  }

  return (
    <PageGuide
      key={`${open.key}:${open.start}`}
      guide={open.guide}
      initialStep={open.start}
      autoActivate={open.autoActivate}
      onStepChange={(index) => {
        lastStepRef.current = index;
      }}
      onDismiss={(index) => {
        settledRef.current = true;
        setOpen(null);
        record({
          dismissedAt: new Date().toISOString(),
          lastStep: index,
        });
      }}
      onComplete={() => {
        settledRef.current = true;
        setOpen(null);
        record({ completedAt: new Date().toISOString() });
      }}
    />
  );
}
