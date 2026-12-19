# Plugin release projection

VMSFront ships reviewed React contributions in its own release. Tenant
installation and Site activation decide whether a contribution is visible; they
do not upload or execute a tenant bundle.

The release workflow stages plugin frontend bundles from the signed immutable
catalog published by Platform Admin. Set the `PLUGIN_CATALOG_TAG` repository or
environment variable to the catalog tag used by Core. A manual `workflow_dispatch`
can select a one-off `plugin_catalog_tag`; the selected immutable tag takes
precedence over the repository or environment variable. A catalog tag is
required; the workflow never selects a moving `latest` alias.

Use the same concrete catalog tag for Core and Front when promoting an
environment. Catalog tags are immutable, so recording the tag on the app release
identifies the exact plugin versions and bundle digests that were projected. The
catalog signature and each plugin artifact digest are verified by Core's release
tooling before `src/plugins/generated/` is included in the Front deployment. Set
`PLUGIN_CATALOG_SHA256` when the environment also pins the catalog bytes.
Front builds and releases use the same selected snapshot before typechecking
and building the plugin registry. Pull requests use an empty generated registry
while retaining the host's normal tests; they do not require private release
assets or signing configuration.

Configure `PLUGIN_CATALOG_SIGNING_KEY_ID` and the matching PEM public key in
`PLUGIN_CATALOG_PUBLIC_KEY` as Front repository or environment variables. The
private signing key remains in Platform Admin Actions and is never copied to
Front.

Publishing a plugin release creates a catalog snapshot. It does not deploy that
snapshot to a customer environment. Build and promote Core and Front with the
same selected tag through their existing release procedures.
