# Standard DataTable filter bar concepts

Open `index.html` in a browser. The controls at the top switch between two
patterns and five states: idle, applied filters, advanced filters open, no
results, and a mobile filter drawer.

## Options

- **A — Inline essentials:** search and two high-use filters stay visible;
  less common filters live under “More filters.” Best for operational registers
  where status and type are frequent tasks.
- **B — One filter panel:** search and one “Filters” control stay visible; all
  criteria are grouped into one panel. Best for registers with many equally
  important or infrequently used filters.

## Recommendation

Use Option A as the default. Keep only the highest-value filters inline, group
the rest in “More filters,” show removable chips for every applied criterion,
and keep result count plus “Clear all” in the same toolbar. On mobile, use full
width search and a filter drawer with an active count and “Show results” action.
If a register has more than two high-use filters, use Option B for that table
without changing the shared interaction contract.

Both options keep the result set and empty state visible, use labels instead of
placeholder-only controls, and retain current filter state in the URL in the
implemented component.
