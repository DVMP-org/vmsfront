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
 * opens its guide once per user, and the sidebar Page guide control can replay
 * it through the shared account preference.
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
  const [open, setOpen] = useState<{
    key: string;
    guide: PageGuideSpec;
    start: number;
  } | null>(null);
  const autoOpenedFor = useRef<Record<string, boolean>>({});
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
      setOpen({ key, guide, start: storedStart(stored[key]) });
      return;
    }

    if (autoOpenedFor.current[sessionKey]) return;
    autoOpenedFor.current[sessionKey] = true;
    if (!stored[key]?.dismissedAt && !stored[key]?.completedAt) {
      setOpen({ key, guide, start: storedStart(stored[key]) });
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
  ]);

  useEffect(() => {
    setOpen((current) => (current && current.key !== key ? null : current));
  }, [key]);

  const onGuidePage =
    !!open &&
    !!guide &&
    open.key === key &&
    guidePathname(open.guide.paths[0]) === guidePathname(pathname);

  if (!open || !onGuidePage || !isEligible) return null;

  return (
    <PageGuide
      key={`${open.key}:${open.start}`}
      guide={open.guide}
      initialStep={open.start}
      onDismiss={(index) => {
        setOpen(null);
        record({
          dismissedAt: new Date().toISOString(),
          lastStep: index,
        });
      }}
      onComplete={() => {
        setOpen(null);
        record({ completedAt: new Date().toISOString() });
      }}
    />
  );
}
