import type { IconComponent } from "./utils";

/**
 * Inline SVG icons used only by the DataTable register. Kept in the package so
 * the table has no dependency on lucide-react or any other icon set.
 */
function makeIcon(displayName: string, children: React.ReactNode): IconComponent {
  function Icon({ className }: { className?: string }) {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        {children}
      </svg>
    );
  }
  Icon.displayName = displayName;
  return Icon;
}

export const IconArrowDown = makeIcon(
  "IconArrowDown",
  <>
    <path d="M12 5v14" />
    <path d="m19 12-7 7-7-7" />
  </>,
);

export const IconArrowUp = makeIcon(
  "IconArrowUp",
  <>
    <path d="m5 12 7-7 7 7" />
    <path d="M12 19V5" />
  </>,
);

export const IconArrowUpDown = makeIcon(
  "IconArrowUpDown",
  <>
    <path d="m21 16-4 4-4-4" />
    <path d="M17 20V4" />
    <path d="m3 8 4-4 4 4" />
    <path d="M7 4v16" />
  </>,
);

export const IconCheckSquare = makeIcon(
  "IconCheckSquare",
  <>
    <path d="m9 11 3 3L22 4" />
    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
  </>,
);

export const IconChevronLeft = makeIcon(
  "IconChevronLeft",
  <path d="m15 18-6-6 6-6" />,
);

export const IconChevronRight = makeIcon(
  "IconChevronRight",
  <path d="m9 18 6-6-6-6" />,
);

export const IconChevronsLeft = makeIcon(
  "IconChevronsLeft",
  <>
    <path d="m11 17-5-5 5-5" />
    <path d="m18 17-5-5 5-5" />
  </>,
);

export const IconChevronsRight = makeIcon(
  "IconChevronsRight",
  <>
    <path d="m6 17 5-5-5-5" />
    <path d="m13 17 5-5-5-5" />
  </>,
);

export const IconColumns3 = makeIcon(
  "IconColumns3",
  <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M9 3v18" />
    <path d="M15 3v18" />
  </>,
);

export const IconFilterX = makeIcon(
  "IconFilterX",
  <>
    <path d="M13.013 3H2l8 9.46V19l4 2v-8.54l.9-1.055" />
    <path d="m22 3-5 5" />
    <path d="m17 3 5 5" />
  </>,
);

export const IconInbox = makeIcon(
  "IconInbox",
  <>
    <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
    <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
  </>,
);

export const IconLayoutGrid = makeIcon(
  "IconLayoutGrid",
  <>
    <rect width="7" height="7" x="3" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="3" rx="1" />
    <rect width="7" height="7" x="14" y="14" rx="1" />
    <rect width="7" height="7" x="3" y="14" rx="1" />
  </>,
);

export const IconList = makeIcon(
  "IconList",
  <>
    <path d="M3 12h.01" />
    <path d="M3 18h.01" />
    <path d="M3 6h.01" />
    <path d="M8 12h13" />
    <path d="M8 18h13" />
    <path d="M8 6h13" />
  </>,
);

export const IconRows3 = makeIcon(
  "IconRows3",
  <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path d="M21 9H3" />
    <path d="M21 15H3" />
  </>,
);

export const IconSearch = makeIcon(
  "IconSearch",
  <>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </>,
);

export const IconSearchX = makeIcon(
  "IconSearchX",
  <>
    <path d="m13.5 8.5-5 5" />
    <path d="m8.5 8.5 5 5" />
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </>,
);

export const IconSlidersHorizontal = makeIcon(
  "IconSlidersHorizontal",
  <>
    <line x1="21" x2="14" y1="4" y2="4" />
    <line x1="10" x2="3" y1="4" y2="4" />
    <line x1="21" x2="12" y1="12" y2="12" />
    <line x1="8" x2="3" y1="12" y2="12" />
    <line x1="21" x2="16" y1="20" y2="20" />
    <line x1="12" x2="3" y1="20" y2="20" />
    <line x1="14" x2="14" y1="2" y2="6" />
    <line x1="8" x2="8" y1="10" y2="14" />
    <line x1="16" x2="16" y1="18" y2="22" />
  </>,
);

export const IconSquare = makeIcon(
  "IconSquare",
  <rect width="18" height="18" x="3" y="3" rx="2" />,
);

export const IconX = makeIcon(
  "IconX",
  <>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </>,
);
