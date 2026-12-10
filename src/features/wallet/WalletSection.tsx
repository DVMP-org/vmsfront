"use client";

import { useState } from "react";

import { usePlaceWorkspace } from "@/features/place-workspace/PlaceWorkspaceShell";

import { WalletActivityList } from "./WalletActivityList";
import { WalletPendingTopUps } from "./WalletPendingTopUps";
import { WalletSummaryCard } from "./WalletSummaryCard";

/**
 * The Party's own wallet page: balance first, anything still being verified,
 * then the immutable journal history.
 */
export function WalletSection() {
    const context = usePlaceWorkspace();
    const placeId = context.place.id;
    const [selectedDate, setSelectedDate] = useState<string | null>(null);

    return (
        <div className="space-y-5 [--vms-action:#ff6b4a] [--vms-action-hover:#e85d3f] [--vms-on-action:#1f2933]">
            <WalletSummaryCard
                placeId={placeId}
                variant="full"
                timezone={context.site_timezone}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
            />
            <WalletPendingTopUps placeId={placeId} />
            <WalletActivityList
                placeId={placeId}
                selectedDate={selectedDate}
                timezone={context.site_timezone || "UTC"}
                onClearSelectedDate={() => setSelectedDate(null)}
            />
        </div>
    );
}
