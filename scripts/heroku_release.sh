#!/usr/bin/env bash
set -euo pipefail

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"

if ! git diff --quiet || ! git diff --cached --quiet; then
  echo "error: commit or stash tracked changes before releasing to Heroku." >&2
  exit 1
fi

CORE_ROOT="${CORE_ROOT:-}"
if [ -z "$CORE_ROOT" ]; then
  CORE_ROOT="$ROOT/.plugin-core"
fi
if [ ! -d "$CORE_ROOT" ]; then
  echo "error: checkout the Core plugin release tooling before releasing Front." >&2
  exit 1
fi

if [ -n "${PYTHON:-}" ]; then
  read -r -a PYTHON_CMD <<< "$PYTHON"
elif [ -n "$CORE_ROOT" ] && [ -x "$CORE_ROOT/.venv/bin/python" ]; then
  PYTHON_CMD=("$CORE_ROOT/.venv/bin/python")
elif [ -x "$ROOT/.venv/bin/python" ]; then
  PYTHON_CMD=("$ROOT/.venv/bin/python")
elif command -v poetry >/dev/null 2>&1 && [ -n "$CORE_ROOT" ] && [ -f "$CORE_ROOT/pyproject.toml" ]; then
  PYTHON_CMD=(poetry run python)
else
  PYTHON_CMD=(python3)
fi

if [ -n "$CORE_ROOT" ] && [ -d "$CORE_ROOT" ]; then
  artifact_dir="${PLUGIN_RELEASE_ARTIFACT_DIR:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}/plugin-releases}"
  installed_root="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/plugin-installed"
  plugin_repository="${PLUGIN_RELEASE_REPOSITORY:-DVMP-org/vms-platform-admin}"
  catalog_tag="${PLUGIN_CATALOG_TAG:-}"
  if [ -z "$catalog_tag" ]; then
    echo "error: set PLUGIN_CATALOG_TAG to the immutable catalog selected for this Front release." >&2
    exit 1
  fi
  catalog_path="$artifact_dir/catalog.json"
  fetch_args=(
    --artifact-dir "$artifact_dir"
    --repository "$plugin_repository"
    --catalog-tag "$catalog_tag"
    --catalog-path "$catalog_path"
  )
  if [ -n "${PLUGIN_CATALOG_SHA256:-}" ]; then
    fetch_args+=(--catalog-sha256 "$PLUGIN_CATALOG_SHA256")
  fi
  "${PYTHON_CMD[@]}" "$CORE_ROOT/scripts/fetch_plugin_releases.py" \
    "${fetch_args[@]}"
  "${PYTHON_CMD[@]}" "$CORE_ROOT/scripts/reconcile_plugin_releases.py" \
    --catalog "$catalog_path" \
    --artifact-dir "$artifact_dir" \
    --installed-root "$installed_root" \
    --frontend-root "$ROOT/src/plugins"
fi

INDEX_FILE="$(mktemp "${TMPDIR:-/tmp}/heroku-release-index.XXXXXX")"
CREDENTIALS_FILE=""
cleanup() {
  rm -f "$INDEX_FILE"
  if [ -n "$CREDENTIALS_FILE" ]; then
    rm -f "$CREDENTIALS_FILE"
  fi
}
trap cleanup EXIT
rm -f "$INDEX_FILE"

GIT_INDEX_FILE="$INDEX_FILE" git read-tree HEAD
if [ -d src/plugins/generated ]; then
  GIT_INDEX_FILE="$INDEX_FILE" git add -f -- src/plugins/generated
fi
TREE="$(GIT_INDEX_FILE="$INDEX_FILE" git write-tree)"
PARENT="$(git rev-parse HEAD)"
if [ "$TREE" = "$(git rev-parse "$PARENT^{tree}")" ]; then
  DEPLOY_COMMIT="$PARENT"
else
  DEPLOY_COMMIT="$(printf 'chore: include approved plugin frontend releases\n' | \
    git -c user.name='VMS Release' -c user.email='release@invalid' commit-tree "$TREE" -p "$PARENT")"
fi

heroku_app="${HEROKU_APP:-${HEROKU_APP_NAME:-}}"
heroku_remote="${HEROKU_REMOTE:-heroku}"

heroku_api() {
  curl --silent --show-error --fail \
    -H "Accept: application/vnd.heroku+json; version=3" \
    -H "Authorization: Bearer ${HEROKU_API_KEY}" \
    "$@"
}

wait_for_heroku_release() {
  local release_json="" release_status="" attempt
  for attempt in $(seq 1 60); do
    release_json="$(heroku_api "https://api.heroku.com/apps/${heroku_app}/releases")"
    release_status="$(printf '%s' "$release_json" | jq -r 'max_by(.version) | .status // ""')"
    if [ "$release_status" = "succeeded" ] || [ "$release_status" = "failed" ]; then
      break
    fi
    sleep 10
  done
  if [ "$release_status" != "succeeded" ]; then
    echo "error: Heroku release for '${heroku_app}' is '${release_status:-unknown}'." >&2
    printf '%s' "$release_json" | jq -r 'max_by(.version) | "release v\(.version) \(.status)"' >&2
    exit 1
  fi
  printf '%s' "$release_json" | jq -r 'max_by(.version) | "Deployed release v\(.version) (\(.status))."'
}

if [ -n "$heroku_app" ] && [ -n "${HEROKU_API_KEY:-}" ]; then
  if command -v curl >/dev/null 2>&1 && ! heroku_api "https://api.heroku.com/apps/${heroku_app}" >/dev/null; then
    echo "error: HEROKU_API_KEY cannot access Heroku app '${heroku_app}'." >&2
    exit 1
  fi
  CREDENTIALS_FILE="$(mktemp "${TMPDIR:-/tmp}/heroku-git-credentials.XXXXXX")"
  printf 'https://heroku:%s@git.heroku.com\n' "$HEROKU_API_KEY" > "$CREDENTIALS_FILE"
  git -c credential.helper="store --file=${CREDENTIALS_FILE}" \
    push --force "https://git.heroku.com/${heroku_app}.git" "${DEPLOY_COMMIT}:main"
  if command -v curl >/dev/null 2>&1 && command -v jq >/dev/null 2>&1; then
    wait_for_heroku_release
  fi
elif git remote get-url "$heroku_remote" >/dev/null 2>&1; then
  git push --force "$heroku_remote" "${DEPLOY_COMMIT}:main"
  echo "Pushed to '${heroku_remote}'. Check the release with: heroku releases --app ${heroku_app:-<app>}"
else
  echo "error: configure a Heroku remote (heroku git:remote --app <app>) or set HEROKU_APP and HEROKU_API_KEY." >&2
  exit 1
fi
