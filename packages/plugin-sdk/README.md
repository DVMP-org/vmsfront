# VMS Plugin SDK

`@dvmp-org/plugin-sdk` defines the plugin contribution and sandbox bridge contracts.

## Widgets

Declare widgets in Core's `contributes.widgets` manifest using a stable key,
title, required permission, and a host-owned slot:

- `site.dashboard.after_metrics` — all four domain overviews, after summary metrics.
- `site.dashboard.after_insights` — all four domain overviews, after the operations insight row.
- `site.dashboard.my_work` and `site.dashboard.attention` — general Site dashboard areas.
- `site.work_order.summary`

VMSFront mounts an immutable Core artifact only when Core declares it, the Site
activates the plugin, the effective dashboard domain matches the widget's
optional `domains` declaration, and the user has the contribution permission. Artifacts are fetched through the authenticated
host API, SHA-256 checked, then rendered in an `allow-scripts`-only iframe with
a transferred `MessagePort`. The host never follows a manifest URL or path and
never sends bearer credentials to the plugin. Network, nested frames, objects,
forms, and referrers are blocked inside the frame.

The SDK client is created inside the plugin from the transferred MessagePort.
Its context contains plugin identity and organization/Site/Place scope, but no
user identity or credentials. Declared routes mount at
`/plugins/{plugin_slug}{route.path}`; Studio publishes route paths as absolute
paths and assigns each contribution its own artifact ID (equal to its key).
The current release uses the same HTML bytes, version, and SHA-256 for all its
route and widget artifacts.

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
