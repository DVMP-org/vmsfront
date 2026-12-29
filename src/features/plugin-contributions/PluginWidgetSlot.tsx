"use client";

import { useEffect, useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
import type {
  PluginWidgetDeclaration,
  PluginWidgetHostContext,
  PluginWidgetSlot as PluginWidgetSlotName,
} from "@dvmp-org/plugin-sdk";
import { loadPlugins } from "@/lib/plugin_loader";
import type { LoadedPlugin } from "@/types/plugin";
import { PluginContributionMount } from "./PluginContributionMount";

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
      <LoaderCircle
        className="h-4 w-4 animate-spin motion-reduce:animate-none"
        aria-hidden
      />
      Loading plugin widgets
    </div>
  );
}

const GRID_SPAN_CLASSES = {
  6: "md:col-span-6",
  12: "md:col-span-12",
} as const;

type GridSpan = keyof typeof GRID_SPAN_CLASSES;

function requestedSpan(widget: PluginWidgetDeclaration): GridSpan {
  return widget.grid_span === 6 ? 6 : 12;
}

/**
 * Pack widgets into complete 12-column rows. When a half-width widget cannot
 * pair with another half-width widget in the same row, it expands to a full
 * row so the overview never renders an orphaned column beside it.
 */
export function resolveWidgetSpans(
  widgets: PluginWidgetDeclaration[],
): GridSpan[] {
  const spans: GridSpan[] = widgets.map(requestedSpan);
  let pendingHalf: number | null = null;
  for (let index = 0; index < spans.length; index += 1) {
    if (spans[index] === 12) {
      if (pendingHalf !== null) {
        spans[pendingHalf] = 12;
        pendingHalf = null;
      }
      continue;
    }
    if (pendingHalf === null) {
      pendingHalf = index;
    } else {
      pendingHalf = null;
    }
  }
  if (pendingHalf !== null) spans[pendingHalf] = 12;
  return spans;
}

/** Mounts only Core-declared contributions with a React module in the host build. */
export function PluginWidgetSlot({
  slot,
  context,
}: {
  slot: PluginWidgetSlotName;
  context: PluginWidgetHostContext;
}) {
  const [plugins, setPlugins] = useState<LoadedPlugin[] | null>(null);

  useEffect(() => {
    let live = true;
    loadPlugins(false).then((loaded) => {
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
          !canUseWidget(widget, context) ||
          (widget.domains?.length &&
            (!context.domain || !widget.domains.includes(context.domain)))
        )
          return [];
        const Component = plugin.contributions?.widgets?.[widget.key];
        return Component ? [{ plugin, widget, Component }] : [];
      });
    });
  }, [context, plugins, slot]);

  if (!plugins) return <LoadingWidget />;
  if (widgets.length === 0) return null;
  const spans = resolveWidgetSpans(widgets.map(({ widget }) => widget));

  return (
    <div
      className="grid grid-flow-row-dense grid-cols-1 gap-4 md:grid-cols-12"
      data-plugin-widget-slot={slot}
    >
      {widgets.map(({ plugin, widget, Component }, index) => (
        <div
          key={`${plugin.backendId ?? plugin.name}:${widget.key}`}
          className={GRID_SPAN_CLASSES[spans[index]]}
          data-plugin-widget-key={widget.key}
          data-plugin-widget-span={spans[index]}
        >
          <PluginContributionMount
            Component={Component}
            pluginId={plugin.backendId ?? plugin.name}
            pluginVersion={plugin.manifest.version ?? "0.0.0"}
            pluginPrefix={`/${plugin.name}`}
            operations={plugin.manifest?.contributes?.operations ?? []}
            scope={{
              organizationId: context.organizationId,
              siteId: context.siteId,
              placeId: context.placeId ?? undefined,
              domain: context.domain,
            }}
            permissions={context.permissions}
          />
        </div>
      ))}
    </div>
  );
}
