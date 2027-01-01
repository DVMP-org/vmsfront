import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { PageGuideSpec } from "./pageGuides";
import { PageGuide } from "./PageGuide";

const guide: PageGuideSpec = {
  id: "properties",
  module: "properties",
  title: "Properties",
  paths: ["/admin/places"],
  steps: [
    {
      key: "overview",
      title: "Start with the property list",
      description: "Every building, unit, room or space in this Site.",
      target: "page:header",
    },
    {
      key: "create",
      title: "Add a new property",
      description: "Use the main button in the header to create the next Place.",
      target: "page:primary-action",
    },
  ],
};

function mount(overrides: Partial<Parameters<typeof PageGuide>[0]> = {}) {
  const onDismiss = vi.fn();
  const onComplete = vi.fn();
  const view = render(
    <PageGuide
      guide={guide}
      onDismiss={onDismiss}
      onComplete={onComplete}
      {...overrides}
    />,
  );
  return { view, onDismiss, onComplete };
}

describe("PageGuide", () => {
  it("shows the first step with the shared guide chrome and no Back control", () => {
    mount();

    expect(
      screen.getByRole("dialog", { name: /Properties.*property list/ }),
    ).toBeVisible();
    expect(screen.getByText("Step 1 of 2")).toBeVisible();
    expect(
      screen.getByText("Every building, unit, room or space in this Site."),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Close guide" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.getByRole("button", { name: /Next/ })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });

  it("moves through steps with Next and Back and completes on the last", () => {
    const { onComplete } = mount();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", { name: /Properties.*Add a new property/ }),
    ).toBeVisible();
    expect(screen.getByText("Step 2 of 2")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Next/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(
      screen.getByRole("dialog", { name: /Properties.*property list/ }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onComplete).toHaveBeenCalledWith(1);
  });

  it("reports the current step when skipped, closed or escaped", () => {
    const { onDismiss } = mount({ initialStep: 1 });

    fireEvent.click(screen.getByRole("button", { name: "Skip guide" }));
    fireEvent.click(screen.getByRole("button", { name: "Close guide" }));
    fireEvent.keyDown(window, { key: "Escape" });

    expect(onDismiss).toHaveBeenCalledTimes(3);
    expect(onDismiss).toHaveBeenNthCalledWith(1, 1);
    expect(onDismiss).toHaveBeenNthCalledWith(2, 1);
    expect(onDismiss).toHaveBeenNthCalledWith(3, 1);
  });

  it("clamps a saved step that exceeds the available steps", () => {
    mount({ initialStep: 9 });

    expect(
      screen.getByRole("dialog", { name: /Properties.*Add a new property/ }),
    ).toBeVisible();
  });

  it("spotlights the matching on-page target", async () => {
    const rect = {
      top: 100,
      left: 20,
      right: 240,
      bottom: 140,
      width: 220,
      height: 40,
      x: 20,
      y: 100,
      toJSON: () => ({}),
    } as DOMRect;
    const anchor = document.createElement("header");
    anchor.setAttribute("data-guide-target", "page:header");
    anchor.getBoundingClientRect = () => rect;
    anchor.getClientRects = () => [rect] as unknown as DOMRectList;
    document.body.appendChild(anchor);

    try {
      mount();

      await waitFor(() => {
        const spotlight = document.querySelector("[data-guide-spotlight]");
        expect(spotlight).not.toBeNull();
        expect(spotlight?.getAttribute("style")).toContain("top: 96px");
        expect(spotlight?.getAttribute("style")).toContain("left: 16px");
        expect(spotlight?.getAttribute("style")).toContain("width: 228px");
      });
    } finally {
      anchor.remove();
    }
  });

  it("renders the card without a blocking overlay while the target is missing", () => {
    mount();

    expect(document.querySelector("[data-guide-spotlight]")).toBeNull();
    expect(
      screen.getByRole("dialog", { name: /Properties.*property list/ }),
    ).toBeVisible();
  });
});
