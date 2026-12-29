# VMS Plugin SDK

`@dvmp-org/plugin-sdk` defines typed React contribution props and the host API
contract for plugins bundled with VMSFront.

## Widgets, pages, and routes

Declare widgets in Core's `contributes.widgets` manifest using a stable key,
title, required permission, and a host-owned slot:

- `site.dashboard.after_metrics` — below summary metrics across Site domains.
- `site.dashboard.after_insights` — below the operations insight row.
- `site.dashboard.my_work` and `site.dashboard.attention` — Site dashboard areas.
- `site.work_order.summary`

Declare pages as routes with a stable key, absolute path, layout, permission,
and React export name. An optional `menu` label groups routes under a named root
menu in the plugin's sidebar section; `menuIcon` sets that root menu's icon and
`icon` sets each route's own icon using host-allowlisted Lucide names. A
plugin-level `icon` sets the section icon. The plugin's `contributions` registry maps those keys to
React components. VMSFront bundles the trusted components with its release and
mounts them directly in the existing React tree after Core reports the plugin
active for the selected Site and the user has permission. Site activation never
uploads or fetches executable plugin code.

Components receive `PluginWidgetProps` or `PluginPageProps`. The host supplies
one React runtime, the authenticated API client, effective organization/Site/
Place scope, the route parameters, and `context.href(routePath)` for navigating
to the plugin's declared routes. `href` keeps host URL shapes (Site
`/plugins/<slug>/...` and party `/workspace/<placeId>/...`) out of plugins, and
attention codes resolve their declared route through the same path. Plugins do
not store or receive bearer tokens. Requests are constrained to
manifest-declared operations and Core rechecks tenant scope and authorization
for each request. A successful request resolves to the operation's payload after
the host unwraps Core's `{ success, status_code, message, data }` response
envelope.

```tsx
export function WorkOrdersWidget({ context }: PluginWidgetProps) {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  useEffect(() => {
    void context.api
      .request<WorkOrder[]>("work-management.work_orders.list")
      .then(setOrders);
  }, [context.api, context.scope.siteId]);
  return <WorkOrderSummary orders={orders} />;
}
```

The `api` client in `PluginHostContext` uses VMSFront's authenticated transport.
Plugin components own their React state; a mutation can re-request data after
success or use the application's query library when that package is available
to the plugin.

## Publishing

Update the package version and push a matching `plugin-sdk-vX.Y.Z` tag. The
`Publish Plugin SDK` workflow builds and tests the package, checks the tag
version, and publishes it to GitHub Packages using the repository
`GITHUB_TOKEN`.
