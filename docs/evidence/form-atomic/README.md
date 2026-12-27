# Form atom error state

Date: 2026-12-27. Status: focused Playwright Chromium verification passed on desktop and mobile.

## Scenario

`playwright/specs/form-atoms.spec.ts` opens the public `/design-system/` gallery and verifies the form atom section:

- visible labels and help text stay associated with their inputs;
- the invalid Workspace URL input exposes `aria-invalid="true"` and the expected accessible description;
- one shared alert message renders beneath the invalid input with the error icon;
- the invalid control uses the danger border and danger-subtle background;
- the invalid label uses the danger text colour.

The scenario runs in `desktop-chromium` (1440×1000) and `mobile-chromium` (Pixel 7, 390×844).

## Evidence

- `desktop-chromium--fields-error-state.png`
- `mobile-chromium--fields-error-state.png`

Both images were captured by the scenario's `captureElement` fixture from the rendered `.gallery-form` section.

## Command

```bash
bash ../run-playwright-linux.sh specs/form-atoms.spec.ts \
  --project=desktop-chromium --project=mobile-chromium
```

Result: 2 passed.
