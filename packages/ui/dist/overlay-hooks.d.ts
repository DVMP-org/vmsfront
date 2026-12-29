import * as React from "react";
export declare function useOverlayPresence(open: boolean): {
  readonly present: boolean;
  readonly state: "open" | "closed";
};
export declare function useDialogFocus(
  isOpen: boolean,
  onClose: () => void,
  panelRef: React.RefObject<HTMLElement | null>,
  initialFocusSelector?: string,
  dismissible?: boolean,
): void;
