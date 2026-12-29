PNPM ?= pnpm
APP ?= admin

.PHONY: install serve dev-app build build-apps lint lint-fix format lint-apps typecheck typecheck-app test test-apps test-e2e verify clean heroku-release

install:
	$(PNPM) install --frozen-lockfile

serve:
	$(PNPM) dev

dev-app:
	$(PNPM) --filter @vms/$(APP) dev

build:
	$(PNPM) build

build-apps:
	$(PNPM) build:apps

lint:
	$(PNPM) lint

lint-fix:
	$(PNPM) exec next lint --fix

format:
	$(PNPM) exec prettier --write src apps packages playwright scripts --ignore-unknown

lint-apps:
	$(PNPM) lint:apps

typecheck:
	$(PNPM) typecheck

typecheck-app:
	$(PNPM) typecheck:app

test:
	$(PNPM) test

test-apps:
	$(PNPM) test:workspace

test-e2e:
	$(PNPM) test:e2e

verify:
	$(PNPM) verify

clean:
	$(PNPM) exec turbo run clean

heroku-release:
	HEROKU_APP="$(HEROKU_APP)" HEROKU_REMOTE="$(HEROKU_REMOTE)" PYTHON="$(PYTHON)" ./scripts/heroku_release.sh
