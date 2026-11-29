"use client";

import Image from "next/image";
import { useState } from "react";
import { Puzzle } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { pluginEntitlementLabel } from "@/lib/plugin-utils";
import { titleCase } from "@/lib/strings";
import { formatMoney, formatMoneyWithCode } from "@/lib/currency";

import {
    capabilityLabel,
    domainLabel,
    pluginDomains,
    pluginRequirements,
    pluginStatus,
    pluginTitle,
    pluginActionBlockReason,
    type PluginRecord,
} from "../lib";
import type { MarketplacePlugin } from "@/types/plugin";

export function PluginCard({
    plugin,
    installed,
    busy,
    pending,
    onOpen,
    onAction,
}: {
    plugin: PluginRecord;
    installed: boolean;
    busy: boolean;
    pending: boolean;
    onOpen: () => void;
    onAction: () => void;
}) {
    const status = pluginStatus(plugin);
    const domains = pluginDomains(plugin);
    const requirements = pluginRequirements(plugin);
    const marketplace = plugin as MarketplacePlugin;
    const hasMarketplaceDetails =
        typeof marketplace.author === "string" ||
        typeof marketplace.price === "number";
    const actionBlockReason = pluginActionBlockReason(plugin, installed);
    const primaryDisabled = installed
        ? busy || (!plugin.enabled && !plugin.can_enable)
        : busy || !plugin.can_install;

    return (
        <Card className="flex h-full min-w-0 flex-col transition-colors hover:border-[var(--vms-line-strong)]">
            <CardContent className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                    <PluginMark image={plugin.image} />
                    <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </div>

                <h2 className="mt-4 break-words text-base font-semibold leading-6">
                    {pluginTitle(plugin)}
                </h2>
                <p className="mt-1 text-xs text-[var(--vms-ink-muted)]">
                    {plugin.category ? titleCase(plugin.category) : "Business tools"} ·
                    v{plugin.version}
                </p>
                {hasMarketplaceDetails ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                        {marketplace.author ? (
                            <span className="text-[var(--vms-ink-muted)]">
                                By {marketplace.author}
                            </span>
                        ) : <span />}
                        {typeof marketplace.price === "number" ? (
                            <span className="font-semibold tabular-nums text-[var(--vms-ink)]">
                                {marketplace.price === 0
                                    ? "Free"
                                    : marketplace.currency
                                        ? formatMoneyWithCode(
                                            marketplace.price,
                                            marketplace.currency,
                                        )
                                        : formatMoney(marketplace.price)}
                            </span>
                        ) : null}
                    </div>
                ) : null}
                {plugin.description ? (
                    <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--vms-ink-muted)]">
                        {plugin.description}
                    </p>
                ) : null}

                {domains.length ? (
                    <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Supported domains">
                        {domains.slice(0, 4).map((domain) => (
                            <Badge key={domain} variant="secondary">
                                {domainLabel(domain)}
                            </Badge>
                        ))}
                        {domains.length > 4 ? (
                            <Badge variant="outline">+{domains.length - 4}</Badge>
                        ) : null}
                    </div>
                ) : null}

                <p className="mt-3 text-xs text-[var(--vms-ink-muted)]">
                    {requirements.length
                        ? requirements
                            .map(
                                (requirement) =>
                                    `${capabilityLabel(requirement.capability)}${requirement.required === false ? " (optional)" : ""
                                    }`,
                            )
                            .join(" · ")
                        : "No provider requirement"}
                </p>

                <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[var(--vms-line)] pt-4">
                    <div className="flex w-full flex-wrap items-center justify-between gap-3">
                        <p className="text-xs font-semibold">
                            {pluginEntitlementLabel(plugin.entitlement_status ?? "free")}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" onClick={onOpen}>
                                Details
                            </Button>
                            <Button disabled={primaryDisabled} onClick={onAction}>
                                {pending
                                    ? installed
                                        ? "Updating…"
                                        : "Installing…"
                                    : installed
                                        ? plugin.enabled
                                            ? "Disable"
                                            : "Enable"
                                        : "Install"}
                            </Button>
                        </div>
                    </div>
                    {!busy && actionBlockReason ? (
                        <p className="w-full text-xs leading-5 text-[var(--vms-warning)]">
                            {actionBlockReason}
                        </p>
                    ) : null}
                </div>
            </CardContent>
        </Card>
    );
}

function PluginMark({ image }: { image?: string }) {
    const [imageFailed, setImageFailed] = useState(false);
    return (
        <span
            className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]"
            aria-hidden="true"
        >
            {image && !imageFailed ? (
                <Image
                    src={image}
                    alt=""
                    width={44}
                    height={44}
                    unoptimized
                    onError={() => setImageFailed(true)}
                    className="h-full w-full object-contain p-1.5"
                />
            ) : (
                <Puzzle aria-hidden="true" className="h-5 w-5 text-[var(--vms-ink-muted)]" />
            )}
        </span>
    );
}
