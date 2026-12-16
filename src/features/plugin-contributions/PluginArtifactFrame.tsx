"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  PluginScope,
  PluginWidgetArtifactReference,
} from "@dvmp-org/plugin-sdk";
import { apiClient } from "@/lib/api-client";
import type { PluginApiOperationDeclaration } from "@/types/plugin";
import { dispatchPluginApiOperation } from "./operation-dispatch";
import { artifactEndpoint, makeCspDocument, sha256Hex } from "./artifact-security";
import { createPluginConnectMessage } from "./plugin-bridge";

type FrameKind = "widget" | "route";

export function PluginArtifactFrame({
  kind,
  title,
  pluginId,
  pluginSlug,
  pluginVersion,
  contributionKey,
  artifact,
  operations,
  pluginPrefix,
  scope,
  permissions,
  params,
}: {
  kind: FrameKind;
  title: string;
  pluginId: string;
  pluginSlug: string;
  pluginVersion: string;
  contributionKey: string;
  artifact: PluginWidgetArtifactReference;
  operations: PluginApiOperationDeclaration[];
  pluginPrefix: string;
  scope: PluginScope;
  permissions: string[];
  params?: Record<string, string>;
}) {
  const [srcDoc, setSrcDoc] = useState<string>();
  const [error, setError] = useState(false);
  const [height, setHeight] = useState(360);
  const frame = useRef<HTMLIFrameElement>(null);
  const portRef = useRef<MessagePort>();

  useEffect(() => {
    let cancelled = false;
    setSrcDoc(undefined);
    setError(false);
    if (!scope.siteId || artifact.id !== contributionKey || !/^[a-f0-9]{64}$/i.test(artifact.sha256)) {
      setError(true);
      return;
    }
    apiClient
      .get<string>(artifactEndpoint(scope.siteId, pluginSlug, artifact.id, artifact.version), { responseType: "text" })
      .then(async (html) => {
        if (typeof html !== "string" || (await sha256Hex(html)) !== artifact.sha256.toLowerCase()) {
          throw new Error("Plugin artifact checksum did not match its approved release.");
        }
        return makeCspDocument(html, artifact.sha256);
      })
      .then((document) => { if (!cancelled) setSrcDoc(document); })
      .catch(() => { if (!cancelled) setError(true); });
    return () => { cancelled = true; };
  }, [artifact, contributionKey, pluginSlug, scope.siteId]);

  const handleLoad = useCallback(() => {
    const target = frame.current?.contentWindow;
    if (!target || !srcDoc) return;
    portRef.current?.close();
    const channel = new MessageChannel();
    const port = channel.port1;
    portRef.current = port;
    port.onmessage = async (event: MessageEvent) => {
      const message = event.data;
      if (!message || typeof message !== "object") return;
      if (message.type === "vms-plugin-widget:resize" && Number.isFinite(message.height)) {
        setHeight(Math.min(1200, Math.max(120, Math.ceil(message.height))));
      }
      if (message.type !== "vms-plugin-widget:api-request") return;
      const requestId = typeof message.requestId === "string" ? message.requestId : "";
      try {
        if (!requestId || typeof message.operation !== "string") throw new Error("Invalid plugin API request.");
        const result = await dispatchPluginApiOperation({
          api: apiClient,
          pluginPrefix,
          operations,
          operation: message.operation,
          pathParameters: message.pathParameters ?? {},
          body: message.body ?? {},
          permissions,
        });
        port.postMessage({ type: "vms-plugin-widget:api-result", requestId, ok: true, result });
      } catch (cause) {
        port.postMessage({
          type: "vms-plugin-widget:api-result",
          requestId,
          ok: false,
          error: { message: cause instanceof Error ? cause.message : "Plugin API request failed." },
        });
      }
    };
    port.start();
    target.postMessage(createPluginConnectMessage({
      pluginId,
      pluginVersion,
      kind,
      contributionKey,
      context: scope,
      params,
    }), "*", [channel.port2]);
  }, [contributionKey, kind, operations, params, permissions, pluginId, pluginPrefix, pluginVersion, scope, srcDoc]);

  useEffect(() => () => portRef.current?.close(), []);

  if (error) return <div role="status" className="rounded border p-4 text-sm">{title} is unavailable.</div>;
  if (!srcDoc) return <div role="status" className="min-h-28 animate-pulse rounded border" aria-label={`Loading ${title}`} />;
  return (
    <iframe
      ref={frame}
      title={title}
      srcDoc={srcDoc}
      sandbox="allow-scripts"
      referrerPolicy="no-referrer"
      onLoad={handleLoad}
      style={{ height, width: "100%", border: 0 }}
      data-plugin-artifact={artifact.id}
    />
  );
}
