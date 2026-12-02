"use client";

import Link from "next/link";
import { ArrowUpRight, Bell } from "lucide-react";

import { SettingsCard } from "./SettingsPrimitives";

export function NotificationPreferencesCard() {
  return (
    <SettingsCard
      title="Account notification preferences"
      description="Delivery preferences are saved for your account in this Organization."
    >
      <Link
        href="/notifications/preferences"
        className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--vms-line)] px-3 text-sm font-semibold text-[var(--vms-ink)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
      >
        <Bell aria-hidden="true" className="h-4 w-4" />
        Manage notification preferences
        <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </SettingsCard>
  );
}
