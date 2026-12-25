# Plugin release projection

VMSFront ships reviewed React contributions in its own release. Tenant
installation and Site activation decide whether a contribution is visible; they
do not upload or execute a tenant bundle.

The release workflow stages plugin frontend bundles from the signed immutable
catalog published by Platform Admin. A local Studio package or PR artifact is
not a published release. Wait for Platform Admin's main-branch publish job to
finish, then set `PLUGIN_CATALOG_TAG` to the exact catalog tag it created. Set
the same value in Core. A manual `workflow_dispatch`
can select a one-off `plugin_catalog_tag`; the selected immutable tag takes
precedence over the repository or environment variable. A catalog tag is
required; the workflow never selects a moving `latest` alias.

Use the same concrete catalog tag for Core and Front when promoting an
environment. Core and Front pull-request checks run without private release
assets; their push and manual release workflows require the selected catalog
and fail closed if it is missing or invalid. Catalog tags are immutable, so
recording the tag on the app release identifies the exact plugin versions and
bundle digests that were projected. The
catalog signature and each plugin artifact digest are verified by Core's release
tooling before `src/plugins/generated/` is included in the Front deployment. Set
`PLUGIN_CATALOG_SHA256` when the environment also pins the catalog bytes.
Front host releases use the selected snapshot before typechecking and building
the plugin registry. GitHub pull-request checks and Vercel previews use an empty
generated registry while retaining the host's normal tests; they do not require
private release assets or signing configuration.

Configure `PLUGIN_CATALOG_SIGNING_KEY_ID` and the matching PEM public key in
`PLUGIN_CATALOG_PUBLIC_KEY` as Front repository or environment variables. The
private signing key remains in Platform Admin Actions and is never copied to
Front.

Publishing a plugin release creates a catalog snapshot only; it does not deploy
that snapshot to a customer environment or activate the plugin for an
organization. Once the exact tag is configured, build and promote Core and
Front with the same selected tag through their existing release procedures.
Core runs the approved plugin migration streams in its controlled deployment
path. The reviewed backend and frontend code ship with the Core and Front host
releases; organization installation and Site activation then make the declared
contributions available.
