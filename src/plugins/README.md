# Plugin frontends

Plugin source lives in `vms-platform-admin/apps/plugin-studio/plugins/<plugin-id>/`.
Do not add authored plugin directories here.

`src/plugins/generated/<plugin-id>/` is an ignored build projection containing
the approved manifest and compiled React bundle. The host imports these
components into its existing React tree. Plugin activation and Core
authorization decide which declared routes and widgets can be used; this
projection does not create a separate tenant runtime.

## Current catalog consumer path

The signed catalog is published by Platform Admin as `catalog.json` with its
detached signature `catalog.json.sig`, in an immutable
`plugin-catalog/v<version>` release. Core and Front must select the same exact
tag. A local Studio archive is only a candidate; publishing the catalog does
not deploy a host or install a plugin in an organization.

The current VMSFront catalog-consumer work is PR [#376](https://github.com/DVMP-org/vmsfront/pull/376).
That workflow checks out the Core repository to use Core's Python catalog
verification and release projection scripts. The workflow must do this in
each job that projects plugin files because GitHub Actions jobs have separate
filesystems. It projects the React package into the ignored generated
registry before building/deploying Front. Core remains the owner of backend
release staging, Core-kit compatibility checks, and plugin migrations.

The target is a shared, versioned catalog verification package consumed by
both hosts, plus a small Front-owned Node/TypeScript projection tool. The
shared package verifies the catalog signature/key ID, optional catalog
SHA-256, release descriptors, and bundle digests. Front's tool then extracts
only the declared frontend package and generates the React registry. It does
not install backend code or run migrations. Core keeps backend release
staging, compatibility checks, and migration execution. The shared package
removes verifier drift; the Front-owned projector removes the Core source
checkout. This is follow-up work; the current PR still uses Core's scripts.

The planned shared package belongs to the Platform Admin monorepo and ships as
an immutable wheel plus SHA-256 on a private GitHub Release at
`plugin-catalog-tool/v<version>`. Both host pipelines pin the same tool version
and digest. Front still needs read access to Platform Admin plugin/tool
release assets, but it no longer needs a Core repository checkout or Core
repository access.

## Local projection

For development with the Platform Admin checkout available, run:

```sh
cd vms-platform-admin
make plugin-release-local plugin=<plugin-id>
```

The generated registry is build output and is gitignored. Do not commit it as
plugin source. For host release and exact catalog pin configuration, follow
the VMS docs [plugin guide](https://docs.dvmp.org/guides/plugins.html).

## Runtime boundary

Core exposes active plugin navigation, workspace routes, and operations in
the Place workspace context (`plugin_navigation` and `plugin_pages`). Front
matches a declared navigation route to its declared page and mounts the
release-bundled React component. Components share the host React runtime and
normal API client/hooks. Core rechecks the active identity, tenant/Site
relationship, and permissions on every protected request.
