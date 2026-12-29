"use client";

import type { PluginWidgetSlot } from "@dvmp-org/plugin-sdk";
import { useWorkspaceContext } from "@/features/context/use-workspace-context";
import { workspacePermissions } from "@/features/context/api";
import { useAuthStore } from "@/store/auth-store";
import { PluginWidgetSlot as PluginWidgetSlotRenderer } from "./PluginWidgetSlot";

export function PluginDashboardSlot({
  slot,
  domain,
}: {
  slot: PluginWidgetSlot;
  domain: "residential" | "commercial" | "hospitality" | "mixed_use";
}) {
  const workspace = useWorkspaceContext();
  const user = useAuthStore((state) => state.user);
  const data = workspace.data;
  if (
    !data ||
    workspace.isPending ||
    !data.site_id ||
    data.effective_use_case !== domain
  )
    return null;
  return (
    <PluginWidgetSlotRenderer
      slot={slot}
      context={{
        organizationId: data.organization_id,
        siteId: data.site_id,
        placeId: data.place_id ?? undefined,
        domain: data.effective_use_case,
        userId: user?.id ?? "",
        permissions: workspacePermissions(data),
        activePlugins: data.active_plugins,
      }}
    />
  );
}
