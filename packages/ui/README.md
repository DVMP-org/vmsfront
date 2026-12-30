# VMS shared UI

`@dvmp-org/ui` is the publishable atomic UI package for VMS hosts and plugin
frontends. VMSFront, Plugin Studio previews and bundled plugin React packages
all consume this package from GitHub Packages at an exact version. Platform
Admin's own console styling stays local in its separate
`@dvmp-org/platform-admin-ui` workspace package.

The package has React as its only runtime peer dependency. It does not import
Next.js, application paths, Tailwind internals, or host state.

## Styles

Import the compiled stylesheet once at the app or preview root:

```ts
import "@dvmp-org/ui/styles.css";
```

`styles.css` contains the `--vms-*` semantic tokens plus the atom classes.
`@dvmp-org/ui/tokens.css` remains available for hosts that already load their
own Tailwind layer over the same tokens.

## Atoms

- `Button`, `Loader`-style spinner state, `buttonClassName`
- `Input`, `Textarea`, `Select`, `Field`, `FormLabel`, `ErrorMessage`
- `Checkbox`, `Switch`
- `Badge`, `StatusBadge`, `InlineAlert`
- `Avatar`, `Skeleton`, `EmptyState`
- `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`
- `MetricCard` (stateless metric tile with icon, label, value and hint)
- `Modal`, `SlideOver`, `Drawer`, `Tooltip`, `InfoHint`
- `Tabs` (controlled tablist with roving focus and counts)
- `Progress`, `ProgressRing`, `ProgressSteps` (linear, circular and lifecycle
  progress indicators)
- `DefinitionList`, `DefinitionItem`, `Timeline`, `TimelineItem`, `AvatarGroup`
- `ActionMenu` (accessible menu for grouped actions and status changes)
- `useOverlayPresence`, `useDialogFocus`, `useConfirmAction`
- `ProductModule`, `brandVariables`, `contrastRatio`, `validateBrandKit`

```tsx
import { Button, Card, CardContent, InlineAlert, Modal } from "@dvmp-org/ui";

export function Example() {
  return (
    <Card>
      <CardContent>
        <InlineAlert tone="warning">Work order past due</InlineAlert>
        <Button variant="primary">Open work order</Button>
      </CardContent>
    </Card>
  );
}
```

Every component uses the shared `--vms-*` tokens so hosts and plugins present
the same controls, focus rings, status tones and overlay behavior.

## Publishing

Update `packages/ui/package.json` and merge the change to `master`. CI publishes
the stable version to GitHub Packages when that version is not already
published. A matching `package-ui-vX.Y.Z` tag remains a manual retry path through
the `Publish shared package` workflow.
