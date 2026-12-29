"use client";

import { createElement, useMemo, type ComponentType } from "react";
import type {
  PluginApiClient,
  PluginHostContext,
  PluginPageProps,
  PluginScope,
  PluginWidgetProps,
} from "@dvmp-org/plugin-sdk";
import { apiClient } from "@/lib/api-client";
import { buildPluginPath } from "@/lib/plugin-utils";
import { withSite } from "@/lib/site-context";
import type { PluginApiOperationDeclaration } from "@/types/plugin";
import {
  dispatchPluginApiOperation,
  toPluginOperationRequest,
} from "./operation-dispatch";

type PluginComponent =
  ComponentType<PluginPageProps> | ComponentType<PluginWidgetProps>;

/** Mounts a release-bundled React contribution with the authenticated host client. */
export function PluginContributionMount({
  Component,
  pluginId,
  pluginVersion,
  pluginPrefix,
  operations,
  permissions,
  scope,
  params,
  pluginHref,
}: {
  Component: PluginComponent;
  pluginId: string;
  pluginVersion: string;
  pluginPrefix: string;
  operations: PluginApiOperationDeclaration[];
  permissions: string[];
  scope: PluginScope;
  params?: Record<string, string>;
  pluginHref?: (routePath: string) => string;
}) {
  const api = useMemo<PluginApiClient>(
    () => ({
      request<TResponse = unknown>(operation: string, request = {}) {
        const parsed = toPluginOperationRequest(request);
        return dispatchPluginApiOperation<TResponse>({
          api: apiClient,
          pluginPrefix,
          operations,
          operation,
          pathParameters: parsed.pathParameters ?? {},
          body: parsed.body ?? {},
          permissions,
        });
      },
      close() {},
    }),
    [operations, permissions, pluginPrefix],
  );

  const href = useMemo(
    () =>
      pluginHref ??
      ((routePath: string) =>
        withSite(buildPluginPath(pluginPrefix, routePath), scope.siteId)),
    [pluginHref, pluginPrefix, scope.siteId],
  );

  const context = useMemo<PluginHostContext>(
    () => ({
      pluginId,
      pluginVersion,
      scope: Object.freeze({ ...scope }),
      api,
      href,
    }),
    [api, href, pluginId, pluginVersion, scope],
  );

  return params
    ? createElement(Component as ComponentType<PluginPageProps>, {
        context,
        params: Object.freeze({ ...params }),
      })
    : createElement(Component as ComponentType<PluginWidgetProps>, { context });
}
