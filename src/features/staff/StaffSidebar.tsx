"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    Activity,
    Home,
    LayoutGrid,
    ListChecks,
    ScanLine,
    Settings,
    ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { humanize } from "@/lib/strings";
import { cn } from "@/lib/utils";

import type { StaffContext } from "./api";
import {
    staffStatusTone,
    staffWorkspaceKind,
    type StaffWorkspaceKind,
} from "./lib";

interface StaffNavigationItem {
    hash: string;
    href: string;
    label: string;
    icon: LucideIcon;
}

function staffNavigation(
    kind: StaffWorkspaceKind,
    siteId: string,
): StaffNavigationItem[] {
    const base = `/staff/${siteId}`;
    const items: StaffNavigationItem[] = [
        {
            hash: "#staff-overview",
            href: `${base}#staff-overview`,
            label: "Overview",
            icon: Home,
        },
    ];
    if (kind === "generic") {
        items.push({
            hash: "#staff-access",
            href: `${base}#staff-access`,
            label: "Access overview",
            icon: ShieldCheck,
        });
    }
    if (kind === "maintenance" || kind === "mixed") {
        items.push({
            hash: "#staff-work",
            href: `${base}#staff-work`,
            label: "Assigned work",
            icon: ListChecks,
        });
    }
    if (kind === "checkpoints" || kind === "mixed") {
        items.push(
            {
                hash: "#staff-checkpoint",
                href: `${base}#staff-checkpoint`,
                label: "Checkpoint console",
                icon: ScanLine,
            },
            {
                hash: "#movement-log",
                href: `${base}#movement-log`,
                label: "Movement log",
                icon: Activity,
            },
        );
    }
    return items;
}

function navLinkClass(active: boolean) {
    return cn(
        "relative flex min-h-11 items-center gap-2.5 rounded-[var(--vms-radius-control)] px-3 text-sm transition-colors duration-[var(--vms-motion)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]",
        active
            ? "font-semibold text-[var(--vms-ink)] before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-[var(--vms-active-accent)]"
            : "text-[var(--vms-ink-muted)] hover:bg-[var(--vms-surface-subtle)] hover:text-[var(--vms-ink)]",
    );
}

export function StaffSidebar({
    context,
    onNavigate,
}: {
    context: StaffContext;
    onNavigate?: () => void;
}) {
    const pathname = usePathname();
    const kind = staffWorkspaceKind(context.sections);
    const items = staffNavigation(kind, context.site.id);
    const settingsHref = `/staff/${context.site.id}/settings`;
    const onSettings =
        pathname?.replace(/\/+$/, "") === settingsHref;
    const [activeHash, setActiveHash] = useState("#staff-overview");

    useEffect(() => {
        if (onSettings) return;
        const hash = window.location.hash;
        if (hash) setActiveHash(hash);
    }, [onSettings]);

    return (
        <div className="flex h-full flex-col gap-4 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <section
                aria-label="Staff workspace summary"
                className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3"
            >
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                    Staff workspace
                </p>
                <p className="mt-1 truncate text-sm font-semibold text-[var(--vms-ink)]">
                    {context.employee_name || context.site.name}
                </p>
                {context.employee_name ? (
                    <p className="mt-0.5 truncate text-xs text-[var(--vms-ink-muted)]">
                        {context.site.name}
                    </p>
                ) : null}
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <Badge variant={staffStatusTone(context.status)}>
                        {humanize(context.status)}
                    </Badge>
                    {context.employee_number ? (
                        <Badge variant="outline">{context.employee_number}</Badge>
                    ) : null}
                </div>
                {context.roles.length ? (
                    <p className="mt-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        {context.roles.map((role) => role.name).join(" · ")}
                    </p>
                ) : (
                    <p className="mt-2 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        No employee roles assigned.
                    </p>
                )}
            </section>

            <nav
                aria-label="Staff workspace navigation"
                className="min-h-0 flex-1 overflow-y-auto"
            >
                <p className="mb-1 px-3 text-xs font-medium text-[var(--vms-ink-muted)]">
                    Workspace
                </p>
                <ul className="space-y-0.5">
                    {items.map((item) => {
                        const Icon = item.icon;
                        const activeItem = !onSettings && activeHash === item.hash;
                        return (
                            <li key={item.href}>
                                <Link
                                    href={item.href}
                                    onClick={() => {
                                        setActiveHash(item.hash);
                                        onNavigate?.();
                                    }}
                                    aria-current={activeItem ? "location" : undefined}
                                    className={navLinkClass(activeItem)}
                                >
                                    <Icon aria-hidden className="h-4 w-4 shrink-0" />
                                    <span className="min-w-0 truncate">{item.label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <div className="mt-4 border-t border-[var(--vms-line)] pt-3">
                    <p className="mb-1 px-3 text-xs font-medium text-[var(--vms-ink-muted)]">
                        Account
                    </p>
                    <Link
                        href={settingsHref}
                        onClick={onNavigate}
                        aria-current={onSettings ? "page" : undefined}
                        className={navLinkClass(onSettings)}
                    >
                        <Settings aria-hidden className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 truncate">Settings</span>
                    </Link>
                </div>
            </nav>

            <div className="mt-auto border-t border-[var(--vms-line)] pt-2">
                <Link
                    href="/?lobby=1"
                    prefetch={false}
                    onClick={onNavigate}
                    className="flex min-h-11 items-center gap-2.5 rounded-[var(--vms-radius-control)] px-3 text-sm font-semibold text-[var(--vms-ink)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                    <LayoutGrid aria-hidden className="h-4 w-4 shrink-0" />
                    All workspaces
                </Link>
            </div>
        </div>
    );
}

export function StaffSidebarUnavailable() {
    return (
        <div className="flex h-full flex-col gap-4 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <section className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                    Staff workspace
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--vms-ink)]">
                    Navigation unavailable
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--vms-ink-muted)]">
                    This workspace could not be loaded. Retry from the page.
                </p>
            </section>
            <div className="mt-auto border-t border-[var(--vms-line)] pt-2">
                <Link
                    href="/?lobby=1"
                    prefetch={false}
                    className="flex min-h-11 items-center gap-2.5 rounded-[var(--vms-radius-control)] px-3 text-sm font-semibold text-[var(--vms-ink)] transition-colors duration-[var(--vms-motion)] hover:bg-[var(--vms-surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vms-focus)]"
                >
                    <LayoutGrid aria-hidden className="h-4 w-4 shrink-0" />
                    All workspaces
                </Link>
            </div>
        </div>
    );
}

export function StaffSidebarSkeleton() {
    return (
        <div
            className="space-y-4 p-3"
            role="status"
            aria-label="Loading staff navigation"
        >
            <div className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] p-3">
                <Skeleton className="h-2.5 w-24" />
                <Skeleton className="mt-3 h-4 w-32" />
                <div className="mt-3 flex gap-1.5">
                    <Skeleton className="h-5 w-14 rounded-full" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                </div>
            </div>
            <div className="space-y-1.5">
                <Skeleton className="mx-3 h-2.5 w-20" />
                {[0, 1, 2].map((row) => (
                    <Skeleton key={row} className="h-11 w-full rounded-md" />
                ))}
            </div>
        </div>
    );
}
