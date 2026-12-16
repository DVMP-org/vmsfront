import type { PluginScope, PluginWidgetHostMessage } from "@dvmp-org/plugin-sdk";

export function createPluginConnectMessage({
  pluginId,
  pluginVersion,
  kind,
  contributionKey,
  context,
  params,
}: {
  pluginId: string;
  pluginVersion: string;
  kind: "route" | "widget";
  contributionKey: string;
  context: Readonly<PluginScope>;
  params?: Readonly<Record<string, string>>;
}): PluginWidgetHostMessage {
  return {
    type: "vms-plugin-ui:connect",
    protocolVersion: 1,
    plugin: { id: pluginId, version: pluginVersion },
    contribution: { kind, key: contributionKey },
    context,
    params,
  };
}
