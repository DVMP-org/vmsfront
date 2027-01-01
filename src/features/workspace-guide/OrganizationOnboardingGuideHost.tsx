"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

import { useAuthStore } from "@/store/auth-store";

import { onboardingGuideForPath } from "./onboardingGuides";
import { PageGuide } from "./PageGuide";
import { guidePathname, type PageGuideSpec } from "./pageGuides";
import { useWorkspaceGuidePreference } from "./queries";
import { organizationOnboardingGuideKey } from "./state";
import { useWorkspaceGuideUi } from "./store";
import { useWorkspaceGuideRecorder } from "./useWorkspaceGuideSession";

function storedStart(
  record: { completedAt?: string; lastStep?: number } | undefined,
): number {
  return record?.completedAt ? 0 : (record?.lastStep ?? 0);
}

/**
 * First-run guide for the organization onboarding steps. Each onboarding page
 * opens its guide once per user and saves progress or completion when the user
 * moves on through the flow.
 */
export function OrganizationOnboardingGuideHost() {
  const pathname = usePathname();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const guide = onboardingGuideForPath(pathname);
  const key = guide ? organizationOnboardingGuideKey(guide.id) : null;
  const isEligible = !!guide && !!key && !!userId;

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
  } | null>(null);
  const autoOpenedFor = useRef<Record<string, boolean>>({});
  const settledRef = useRef(false);
  const lastStepRef = useRef(0);
  const record = useWorkspaceGuideRecorder(open?.key ?? null, userId);

  useEffect(() => {
    if (!guide || !key || !isEligible) {
      setOpen(null);
      return;
    }
    if (!preference.isSuccess && !preference.isError) return;
    const stored = preference.isSuccess ? preference.data : {};
    const sessionKey = `${userId}:${key}`;

    if (
      request &&
      onboardingGuideForPath(request.href)?.id === guide.id &&
      !request.auto
    ) {
      clearRequest();
      autoOpenedFor.current[sessionKey] = true;
      const start = storedStart(stored[key]);
      lastStepRef.current = start;
      settledRef.current = false;
      claimGuide("page");
      setOpen({ key, guide, start });
      return;
    }

    if (autoOpenedFor.current[sessionKey]) return;
    autoOpenedFor.current[sessionKey] = true;
    if (!stored[key]?.dismissedAt && !stored[key]?.completedAt) {
      const start = storedStart(stored[key]);
      lastStepRef.current = start;
      settledRef.current = false;
      claimGuide("page");
      setOpen({ key, guide, start });
    }
  }, [
    guide,
    key,
    isEligible,
    userId,
    preference.isSuccess,
    preference.isError,
    preference.data,
    request,
    clearRequest,
    claimGuide,
  ]);

  useEffect(() => {
    setOpen((current) => (current && current.key !== key ? null : current));
  }, [key]);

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
      const finalIndex = open.guide.steps.length - 1;
      record(
        lastStepRef.current >= finalIndex
          ? { completedAt: new Date().toISOString(), lastStep: 0 }
          : { lastStep: lastStepRef.current },
      );
    };
  }, [open, record]);

  useEffect(() => {
    if (!open) releaseGuide("page");
  }, [open, releaseGuide]);

  useEffect(() => () => releaseGuide("page"), [releaseGuide]);

  const onGuidePage =
    !!open &&
    !!guide &&
    open.key === key &&
    guidePathname(open.guide.paths[0]) === guidePathname(pathname);

  if (!open || !onGuidePage || !isEligible || activeGuide !== "page") {
    return null;
  }

  return (
    <PageGuide
      key={`${open.key}:${open.start}`}
      guide={open.guide}
      initialStep={open.start}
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
        record({ completedAt: new Date().toISOString(), lastStep: 0 });
      }}
    />
  );
}
