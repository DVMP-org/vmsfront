import type { ComponentType } from "react";
import type { PluginWidgetProps } from "@dvmp-org/plugin-sdk";

export interface PluginWidgetRegistration {
  plugin: string;
  key: string;
  /**
   * Statically declared import so Next can emit a lazy chunk. Core manifests
   * select an existing registration; they never supply module paths or code.
   */
  load: () => Promise<{ default: ComponentType<PluginWidgetProps> }>;
}

/**
 * Approved React widget modules bundled into this VMSFront release.
 * Studio publishes a plugin package; VMSFront adds the package import here
 * before that package can be mounted by the host.
 */
export const PLUGIN_WIDGET_REGISTRY: readonly PluginWidgetRegistration[] = [];
