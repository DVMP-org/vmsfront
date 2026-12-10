"use client";

import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { cn } from "@/lib/utils";
import { ReportPanel } from "@/features/dashboard/DashboardPrimitives";
import type { OrganizationSiteSummary } from "../api";
import {
    portfolioDomainMix,
    portfolioMovement,
    portfolioSiteBars,
} from "../portfolio";

type TooltipEntry = { name?: string; value?: number; payload?: unknown };

function SiteTooltip({
    active,
    payload,
}: {
    active?: boolean;
    payload?: TooltipEntry[];
}) {
    if (!active || !payload?.length) return null;
    const bar = payload[0]?.payload as
        | { name: string; places: number; childSites: number; active: boolean }
        | undefined;
    if (!bar) return null;

    return (
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-xs shadow-[var(--vms-shadow-raised)]">
            <p className="font-semibold text-[var(--vms-ink)]">{bar.name}</p>
            <p className="mt-1 text-[var(--vms-ink-muted)]">
                {bar.places} {bar.places === 1 ? "Place" : "Places"}
                {bar.childSites
                    ? ` · ${bar.childSites} ${bar.childSites === 1 ? "child Site" : "child Sites"}`
                    : ""}
            </p>
            <p className="mt-0.5 text-[var(--vms-ink-muted)]">
                {bar.active ? "Active" : "Archived"}
            </p>
        </div>
    );
}

function MovementTooltip({
    active,
    payload,
    label,
}: {
    active?: boolean;
    payload?: TooltipEntry[];
    label?: string;
}) {
    if (!active || !payload?.length) return null;

    return (
        <div className="rounded-[var(--vms-radius-control)] border border-[var(--vms-line)] bg-[var(--vms-surface)] px-3 py-2 text-xs shadow-[var(--vms-shadow-raised)]">
            <p className="mb-1.5 font-semibold text-[var(--vms-ink)]">Week of {label}</p>
            {payload.map((entry) => (
                <p key={entry.name} className="text-[var(--vms-ink-muted)]">
                    {entry.name}:{" "}
                    <span className="font-semibold tabular-nums text-[var(--vms-ink)]">
                        {entry.value ?? 0}
                    </span>
                </p>
            ))}
        </div>
    );
}

/**
 * Organization-wide portfolio chart.
 *
 * Answers two questions on `/organization`: where the Places sit across the
 * portfolio (one bar per Site, coloured by operating type) and how the
 * directory moved over the last eight weeks (Sites created vs changed). The
 * legend states every operating type with its counts, so the chart never
 * depends on colour alone.
 */
export function OrganizationPortfolioPulse({
    sites,
}: {
    sites: OrganizationSiteSummary[];
}) {
    if (!sites.length) return null;

    const { bars, hiddenSites } = portfolioSiteBars(sites);
    const mix = portfolioDomainMix(sites);
    const movement = portfolioMovement(sites);
    const placesTotal = sites.reduce((total, site) => total + site.place_count, 0);

    return (
        <ReportPanel
            title="Portfolio pulse"
            description="Places across Sites and how the portfolio changed over the last 8 weeks."
            action={
                <span className="text-[11px] text-[var(--vms-ink-muted)]">
                    {sites.length} {sites.length === 1 ? "Site" : "Sites"} ·{" "}
                    {placesTotal} {placesTotal === 1 ? "Place" : "Places"}
                </span>
            }
        >
            <div className="grid xl:grid-cols-[minmax(0,7fr)_minmax(260px,3fr)]">
                <div className="min-w-0 p-3 sm:p-4">
                    <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                        Places by Site
                    </p>
                    <div
                        role="img"
                        aria-label={`Places per Site: ${bars
                            .map((bar) => `${bar.name} ${bar.places}`)
                            .join(", ")}`}
                        className="h-56 w-full"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={bars}
                                layout="vertical"
                                margin={{ top: 4, right: 16, bottom: 0, left: 0 }}
                                accessibilityLayer
                            >
                                <CartesianGrid
                                    horizontal={false}
                                    strokeDasharray="3 4"
                                    stroke="var(--vms-line)"
                                />
                                <XAxis
                                    type="number"
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 11, fill: "var(--vms-ink-muted)" }}
                                />
                                <YAxis
                                    type="category"
                                    dataKey="name"
                                    width={104}
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 11, fill: "var(--vms-ink-muted)" }}
                                    tickFormatter={(value: string) =>
                                        value.length > 16 ? `${value.slice(0, 15)}…` : value
                                    }
                                />
                                <Tooltip
                                    content={<SiteTooltip />}
                                    cursor={{ fill: "var(--vms-surface-subtle)" }}
                                />
                                <Bar dataKey="places" name="Places" radius={[0, 3, 3, 0]} maxBarSize={18}>
                                    {bars.map((bar) => (
                                        <Cell key={bar.id} fill={bar.color} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    {hiddenSites > 0 ? (
                        <p className="mt-1 text-[11px] text-[var(--vms-ink-muted)]">
                            +{hiddenSites} more {hiddenSites === 1 ? "Site" : "Sites"} in the
                            directory
                        </p>
                    ) : null}
                    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
                        {mix.map((slice) => (
                            <li
                                key={slice.domain}
                                className="flex items-center gap-1.5 text-[11px] leading-4 text-[var(--vms-ink-muted)]"
                            >
                                <span
                                    aria-hidden
                                    className="h-2 w-2 shrink-0 rounded-full"
                                    style={{ background: slice.color }}
                                />
                                {slice.label}
                                <span className="font-semibold tabular-nums text-[var(--vms-ink)]">
                                    {slice.sites}
                                </span>
                                <span className="text-[var(--vms-ink-muted)]">
                                    ({slice.places} {slice.places === 1 ? "Place" : "Places"})
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>

                <aside className="min-w-0 border-t border-[var(--vms-line)] p-3 sm:p-4 xl:border-l xl:border-t-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--vms-ink-muted)]">
                        Portfolio movement
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--vms-ink-muted)]">
                        Sites created and Sites changed, by week.
                    </p>
                    <div
                        role="img"
                        aria-label={`Portfolio movement per week: ${movement
                            .map(
                                (point) =>
                                    `${point.label} ${point.created} created, ${point.updated} changed`,
                            )
                            .join("; ")}`}
                        className="mt-2 h-36 w-full"
                    >
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart
                                data={movement}
                                margin={{ top: 4, right: 4, bottom: 0, left: -22 }}
                                accessibilityLayer
                            >
                                <CartesianGrid
                                    strokeDasharray="3 4"
                                    vertical={false}
                                    stroke="var(--vms-line)"
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    tick={{ fontSize: 10, fill: "var(--vms-ink-muted)" }}
                                />
                                <YAxis
                                    allowDecimals={false}
                                    tickLine={false}
                                    axisLine={false}
                                    width={34}
                                    tick={{ fontSize: 10, fill: "var(--vms-ink-muted)" }}
                                />
                                <Tooltip
                                    content={<MovementTooltip />}
                                    cursor={{ fill: "var(--vms-surface-subtle)" }}
                                />
                                <Bar
                                    dataKey="created"
                                    name="Created"
                                    fill="var(--vms-data-primary)"
                                    radius={[3, 3, 0, 0]}
                                    maxBarSize={10}
                                />
                                <Bar
                                    dataKey="updated"
                                    name="Changed"
                                    fill="var(--vms-active-accent)"
                                    radius={[3, 3, 0, 0]}
                                    maxBarSize={10}
                                />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        {[
                            { label: "Created", color: "var(--vms-data-primary)" },
                            { label: "Changed", color: "var(--vms-active-accent)" },
                        ].map((item) => (
                            <li
                                key={item.label}
                                className={cn(
                                    "flex items-center gap-1.5 text-[11px] text-[var(--vms-ink-muted)]",
                                )}
                            >
                                <span
                                    aria-hidden
                                    className="h-2 w-2 rounded-full"
                                    style={{ background: item.color }}
                                />
                                {item.label}
                            </li>
                        ))}
                    </ul>
                </aside>
            </div>
        </ReportPanel>
    );
}
