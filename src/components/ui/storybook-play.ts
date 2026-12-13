import { expect } from "storybook/test";

/**
 * Shared smoke interaction inherited by every component and feature story.
 * It catches stories that load successfully but fail to render content into
 * the Storybook canvas. Individual stories can add more specific interactions.
 */
export async function playStorySmoke({
  canvasElement,
}: {
  canvasElement: HTMLElement;
}) {
  const hasCanvasContent =
    canvasElement.childElementCount > 0 ||
    Boolean(canvasElement.textContent?.trim());
  const hasDialogPortal = Boolean(
    canvasElement.ownerDocument.querySelector(
      '[role="dialog"], [role="alertdialog"]',
    ),
  );

  await expect(hasCanvasContent || hasDialogPortal).toBeTruthy();
}
