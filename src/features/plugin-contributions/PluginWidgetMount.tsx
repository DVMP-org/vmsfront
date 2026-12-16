"use client";

import { lazy, Suspense, useEffect, useMemo } from "react";
import type {
  PluginApiClient,
  PluginHostContext,
  PluginOperationRequest,
  PluginScope,
} from "@dvmp-org/plugin-sdk";
import type { PluginApiOperationDeclaration } from "@/types/plugin";
import { PluginErrorBoundary } from "@/components/PluginErrorBoundary";
import { apiClient } from "@/lib/api-client";
import {
  dispatchPluginApiOperation,
  toPluginOperationRequest,
} from "./operation-dispatch";
import type { PluginWidgetRegistration } from "./widget-registry";

function WidgetLoading({ title }: { title: string }) {
  return (
    <div
      role="status"
      className="min-h-28 animate-pulse rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface-subtle)]"
      aria-label={`Loading ${title}`}
    />
  );
}

function WidgetFailed({ title }: { title: string }) {
  return (
    <div
      role="status"
      className="rounded-[var(--vms-radius-surface)] border border-[var(--vms-line)] bg-[var(--vms-surface)] p-4 text-sm text-[var(--vms-ink-muted)]"
    >
      {title} is temporarily unavailable.
    </div>
  );
}

export function PluginWidgetMount({
  registration,
  title,
  pluginId,
  pluginVersion,
  pluginPrefix,
  operations,
  scope,
  permissions,
}: {
  registration: PluginWidgetRegistration;
  title: string;
  pluginId: string;
  pluginVersion: string;
  pluginPrefix: string;
  operations: PluginApiOperationDeclaration[];
  scope: PluginScope;
  permissions: string[];
}) {
  const Widget = useMemo(() => lazy(registration.load), [registration]);

  const api = useMemo<PluginApiClient>(
    () => ({
      request: <TResponse = unknown>(
        operation: string,
        request: PluginOperationRequest = {},
      ) => {
        const safeRequest = toPluginOperationRequest(request);
        return dispatchPluginApiOperation<TResponse>({
          api: apiClient,
          pluginPrefix,
          operations,
          operation,
          pathParameters: safeRequest.pathParameters ?? {},
          body: safeRequest.body ?? {},
          permissions,
        });
      },
      // The in-host React adapter owns no port/socket; this preserves the SDK
      // lifecycle API shared with isolated plugin runtimes.
      close() {},
    }),
    [operations, permissions, pluginPrefix],
  );

  useEffect(() => () => api.close(), [api]);

  const context = useMemo<PluginHostContext>(
    () => ({ pluginId, pluginVersion, scope, api }),
    [api, pluginId, pluginVersion, scope],
  );

  return (
    <PluginErrorBoundary
      pluginName={title}
      fallback={<WidgetFailed title={title} />}
    >
      <Suspense fallback={<WidgetLoading title={title} />}>
        <Widget context={context} />
      </Suspense>
    </PluginErrorBoundary>
  );
}
