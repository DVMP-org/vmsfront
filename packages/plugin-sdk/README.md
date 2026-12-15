# VMS Plugin SDK

`@dvmp-org/plugin-sdk` defines the shared React widget and host API contracts.

## Widgets

Declare widgets in Core's `contributes.widgets` manifest using a stable key,
title, required permission, and a host-owned slot:

- `site.dashboard.my_work`
- `site.dashboard.attention`
- `site.work_order.summary`

VMSFront mounts a React component only when Core declares the widget, the Site
activates the plugin, the user has the contribution permission, and the plugin
component is included in the VMSFront lazy import registry. Manifest data cannot
provide executable code or a module URL.

Widget components receive a `PluginWidgetProps` value. Route page components
receive `PluginPageProps`, which adds decoded route parameters. Both receive
the same host-provided API client and scoped context. Its context contains
plugin identity, organization/Site/Place scope, and the host API client:

```ts
const rows = await context.api.request("enfold-work-management.work_orders.list");
const created = await context.api.request("enfold-work-management.work_orders.tasks.create", {
  pathParameters: { order_id },
  body: { title: "Inspect the lobby" },
});
```

The host accepts only manifest-declared operation keys, verifies path and body
arguments against their schemas, checks the current capability, then calls
Core through the authenticated VMSFront API client. The SDK has no bearer-token
field or token storage.

## Publishing

Update the package version and push a matching `plugin-sdk-vX.Y.Z` tag. The
`Publish Plugin SDK` workflow builds and tests the package, checks the tag
version, and publishes it to GitHub Packages using the repository
`GITHUB_TOKEN`.
