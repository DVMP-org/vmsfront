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

The server projects active plugin navigation, workspace routes and operations
in the Place workspace context (`plugin_navigation` and `plugin_pages`). The
host matches a navigation route to its declared workspace route path and mounts
the release-bundled component from the generated plugin registry. Plugin
feature components belong in Plugin Studio, never in VMSFront.
