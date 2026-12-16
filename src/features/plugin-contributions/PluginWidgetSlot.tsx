"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type {
  PluginWidgetDeclaration,
  PluginWidgetHostContext,
  PluginWidgetSlot as PluginWidgetSlotName,
} from "@dvmp-org/plugin-sdk";
import { loadEnabledPluginRecords } from "@/lib/plugin_loader";
import type { BackendPlugin } from "@/types/plugin";
import { PluginArtifactFrame } from "./PluginArtifactFrame";

function canUseWidget(
  widget: PluginWidgetDeclaration,
  context: PluginWidgetHostContext,
) {
  return (
    context.permissions.includes("*") ||
    context.permissions.includes(widget.permission)
  );
}

function LoadingWidget() {
  return (
    <div
      role="status"
      className="flex min-h-24 items-center justify-center gap-2 text-sm text-[var(--vms-ink-muted)]"
    >
      <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />
      Loading plugin widgets
    </div>
  );
}

/** Mounts only Core-declared contributions with a React module in the host build. */
export function PluginWidgetSlot({
  slot,
  context,
}: {
  slot: PluginWidgetSlotName;
  context: PluginWidgetHostContext;
}) {
  const [plugins, setPlugins] = useState<BackendPlugin[] | null>(null);

  useEffect(() => {
    let live = true;
    loadEnabledPluginRecords().then((loaded) => {
      if (live) setPlugins(loaded);
    });
    return () => {
      live = false;
    };
  }, []);

  const widgets = useMemo(() => {
    if (!plugins) return [];
    return plugins.flatMap((plugin) => {
      // Core's workspace context is authoritative for Site activation.
      if (!context.activePlugins.includes(plugin.name)) return [];
      return (plugin.manifest?.contributes?.widgets ?? []).flatMap((widget) => {
        if (
          widget.slot !== slot ||
          !widget.artifact ||
          !canUseWidget(widget, context) ||
          (widget.domains?.length && (!context.domain || !widget.domains.includes(context.domain)))
        ) return [];
        return [{ plugin, widget }];
      });
    });
  }, [context, plugins, slot]);

  if (!plugins) return <LoadingWidget />;
  if (widgets.length === 0) return null;

  return (
    <div className="grid gap-4" data-plugin-widget-slot={slot}>
      {widgets.map(({ plugin, widget }) => (
        <PluginArtifactFrame
          key={`${plugin.id}:${widget.key}`}
          kind="widget"
          title={widget.title}
          pluginId={plugin.id}
          pluginVersion={plugin.version}
          pluginSlug={plugin.name}
          contributionKey={widget.key}
          artifact={widget.artifact!}
          pluginPrefix={plugin.manifest?.prefix || `/${plugin.name}`}
          operations={plugin.manifest?.contributes?.operations ?? []}
          scope={{
            organizationId: context.organizationId,
            siteId: context.siteId,
            placeId: context.placeId ?? undefined,
            domain: context.domain,
          }}
          permissions={context.permissions}
        />
      ))}
    </div>
  );
}
