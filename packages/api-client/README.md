# `@dvmp-org/api-client`

The shared HTTP and browser utility package used by VMS web and mobile clients.
The package is published privately to GitHub Packages.

When a caller does not pass `baseURL`, the client reads
`NEXT_PUBLIC_API_URL` (web) or `EXPO_PUBLIC_API_URL` (Expo) before using the
legacy `https://enfoldapi.to` fallback.

## Private packages

The initial `0.1.0` releases of `api-client`, `config`, `domain`, `plugin-sdk`,
and `ui` are published privately to GitHub Packages. Their scope matches the
GitHub owner: `@dvmp-org`.

To publish a later stable version manually, update the selected package's
version, provide `NPM_TOKEN` from a secure local secret store using a GitHub
classic personal access token with `write:packages`, build it when it has a
build script, and publish:

```sh
npm login --scope=@dvmp-org --auth-type=legacy --registry=https://npm.pkg.github.com
pnpm install --frozen-lockfile
pnpm --filter @dvmp-org/api-client build
cd packages/api-client
npm publish --registry=https://npm.pkg.github.com --access restricted
```

Do not commit the token. The repository `.npmrc` reads `NPM_TOKEN` from the
environment. Merging a package version change to `master` publishes that stable
version automatically from CI; a matching tag such as
`package-api-client-v0.1.1` remains a manual retry path.

For any GitHub Actions workflow in `vmsapp` that uses `GITHUB_TOKEN`, grant that
repository package read access in GitHub settings. For local and EAS installs,
set `NPM_TOKEN` from a GitHub classic token with `read:packages`; EAS needs this
as a project secret. Keep credentials out of the repository.

## Continuous integration

Every successful `master` CI build publishes only versions that are not already
on GitHub Packages: first the stable version declared in `package.json`, then a
unique private prerelease of all shared packages, such as `0.2.0-ci.648.1`,
tagged `ci-648`. Pull-request builds validate and compile packages but do not
publish them. Stable package versions are versioned independently; a matching
package tag can manually publish one when needed, for example
`package-api-client-v0.1.1` or `package-domain-v0.1.1`.

The package scope follows its GitHub owner (`DVMP-org`), which is required by
GitHub Packages when publishing from GitHub Actions.

Within vmsfront, consumers use `workspace:*` so CI validates the package source
being changed in the same commit. The Expo app consumes the published semver
releases. In each package's GitHub settings, ensure the `DVMP-org/vmsfront`
repository has Actions write access so `GITHUB_TOKEN` can publish CI builds;
EAS installs use `NPM_TOKEN` with `read:packages`.
