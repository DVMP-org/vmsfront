# Plugin frontends

Plugin source lives in `vms-platform-admin/apps/plugin-studio/plugins/<plugin-id>/`.
Do not add authored plugin directories here.

`src/plugins/generated/<plugin-id>/` is the release projection produced by
`vmscore/scripts/reconcile_plugin_releases.py`. It contains the approved
manifest and compiled React bundle. The directory is gitignored and regenerated
for local development, CI deployment, and direct Heroku releases.

To hydrate the generated plugins locally from the Plugin Studio checkout:

```sh
cd vms-platform-admin
make plugin-release-local plugin=<plugin-id>
```

`src/plugins/registry.ts` maps a party-workspace plugin section declared by the
server to the host component that renders it. It is host wiring, not plugin
source.
