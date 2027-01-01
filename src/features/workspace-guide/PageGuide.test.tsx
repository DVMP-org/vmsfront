import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Modal } from "@/components/ui/Modal";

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

      anchor.remove();
      await waitFor(() =>
        expect(document.querySelector("[data-guide-spotlight]")).toBeNull(),
      );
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

  it("opens the create control and advances to the form when auto-activated", async () => {
    const rect = {
      top: 10,
      left: 10,
      right: 120,
      bottom: 50,
      width: 110,
      height: 40,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    } as DOMRect;
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(rect);
    const rectsSpy = vi
      .spyOn(HTMLElement.prototype, "getClientRects")
      .mockReturnValue([rect] as unknown as DOMRectList);
    const createGuide: PageGuideSpec = {
      id: "interactive",
      module: "properties",
      title: "Properties",
      paths: ["/admin/places"],
      steps: [
        {
          key: "create",
          title: "Add a property",
          description: "Open the create form.",
          target: "page:primary-action",
          activate: "page:primary-action",
        },
        {
          key: "form",
          title: "Fill in the form",
          description: "Complete the opened panel.",
          target: "overlay:form",
        },
      ],
    };

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <span data-guide-target="page:primary-action">
            <button type="button" onClick={() => setOpen(true)}>
              Add Place
            </button>
          </span>
          {open ? (
            <div data-overlay-root="">
              <section role="dialog" data-guide-target="overlay:form">
                <button type="submit">Save Place</button>
              </section>
            </div>
          ) : null}
          <PageGuide
            guide={createGuide}
            autoActivate
            onDismiss={vi.fn()}
            onComplete={vi.fn()}
          />
        </>
      );
    }

    try {
      render(<Harness />);
      expect(
        await screen.findByRole("dialog", {
          name: /Properties.*Fill in the form/,
        }),
      ).toBeVisible();
      expect(
        screen.getByText("Step 2 of 2"),
      ).toBeVisible();
      expect(screen.getByText("Save Place")).toBeVisible();
    } finally {
      rectSpy.mockRestore();
      rectsSpy.mockRestore();
    }
  });

  it("waits for a disabled create control before auto-activating", async () => {
    const rect = {
      top: 10,
      left: 10,
      right: 120,
      bottom: 50,
      width: 110,
      height: 40,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    } as DOMRect;
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(rect);
    const rectsSpy = vi
      .spyOn(HTMLElement.prototype, "getClientRects")
      .mockReturnValue([rect] as unknown as DOMRectList);
    const createGuide: PageGuideSpec = {
      id: "interactive",
      module: "leases",
      title: "Leases",
      paths: ["/admin/leases"],
      steps: [
        {
          key: "create",
          title: "Draft a lease",
          description: "Open the draft lease form.",
          target: "page:primary-action",
          activate: "page:primary-action",
        },
        {
          key: "form",
          title: "Fill in the form",
          description: "Complete the opened panel.",
          target: "overlay:form",
        },
      ],
    };
    let enableCreate: (() => void) | undefined;

    function Harness() {
      const [open, setOpen] = useState(false);
      const [enabled, setEnabled] = useState(false);
      enableCreate = () => setEnabled(true);
      return (
        <>
          <span data-guide-target="page:primary-action">
            <button
              type="button"
              disabled={!enabled}
              onClick={() => setOpen(true)}
            >
              Draft a lease
            </button>
          </span>
          {open ? (
            <div data-overlay-root="">
              <section role="dialog" data-guide-target="overlay:form">
                <button type="submit">Save draft</button>
              </section>
            </div>
          ) : null}
          <PageGuide
            guide={createGuide}
            autoActivate
            onDismiss={vi.fn()}
            onComplete={vi.fn()}
          />
        </>
      );
    }

    try {
      render(<Harness />);
      expect(
        screen.getByRole("dialog", { name: /Leases.*Draft a lease/ }),
      ).toBeVisible();
      expect(screen.queryByRole("dialog", { name: /Fill in the form/ })).toBeNull();

      act(() => enableCreate?.());

      expect(
        await screen.findByRole("dialog", {
          name: /Leases.*Fill in the form/,
        }),
      ).toBeVisible();
      expect(screen.getByText("Save draft")).toBeVisible();
    } finally {
      rectSpy.mockRestore();
      rectsSpy.mockRestore();
    }
  });

  it("clicks the register button on Next and guides the opened create form and save button", async () => {
    const onComplete = vi.fn();
    const createGuide: PageGuideSpec = {
      id: "interactive",
      module: "properties",
      title: "Properties",
      paths: ["/admin/places"],
      steps: [
        {
          key: "overview",
          title: "Start here",
          description: "Page overview.",
          target: "page:header",
        },
        {
          key: "create",
          title: "Add a property",
          description: "Open the create form.",
          target: "page:primary-action",
          activate: "page:primary-action",
        },
        {
          key: "form",
          title: "Fill in the form",
          description: "Complete the opened panel.",
          target: "overlay:form",
        },
        {
          key: "submit",
          title: "Save the property",
          description: "Use the form's save button.",
          target: "overlay:submit",
        },
      ],
    };

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <div data-guide-target="page:primary-action">
            <button type="button" onClick={() => setOpen(true)}>
              Add Place
            </button>
          </div>
          {open ? (
            <div data-overlay-root="">
              <section role="dialog" data-guide-target="overlay:form">
                <form>
                  <input aria-label="Place name" />
                  <button type="submit">Save Place</button>
                </form>
              </section>
            </div>
          ) : null}
          <PageGuide
            guide={createGuide}
            initialStep={1}
            onDismiss={vi.fn()}
            onComplete={onComplete}
          />
        </>
      );
    }

    render(<Harness />);
    expect(
      screen.getByRole("dialog", { name: /Properties.*Add a property/ }),
    ).toBeVisible();

    const rect = {
      top: 10,
      left: 10,
      right: 120,
      bottom: 50,
      width: 110,
      height: 40,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    } as DOMRect;
    const primary = document.querySelector(
      '[data-guide-target="page:primary-action"]',
    ) as HTMLElement;
    primary.getBoundingClientRect = () => rect;
    primary.getClientRects = () => [rect] as unknown as DOMRectList;

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    expect(
      await screen.findByRole("dialog", {
        name: /Properties.*Fill in the form/,
      }),
    ).toBeVisible();
    expect(screen.getByLabelText("Place name")).toBeVisible();
    expect(screen.getByText("Step 3 of 4")).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(
      screen.getByRole("dialog", { name: /Properties.*Save the property/ }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Save Place" })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onComplete).toHaveBeenCalledWith(3);
  });

  it("closes the open form when Next leaves the save step", async () => {
    const rect = {
      top: 10,
      left: 10,
      right: 120,
      bottom: 50,
      width: 110,
      height: 40,
      x: 10,
      y: 10,
      toJSON: () => ({}),
    } as DOMRect;
    const rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(rect);
    const rectsSpy = vi
      .spyOn(HTMLElement.prototype, "getClientRects")
      .mockReturnValue([rect] as unknown as DOMRectList);

    const createGuide: PageGuideSpec = {
      id: "interactive",
      module: "properties",
      title: "Properties",
      paths: ["/admin/places"],
      steps: [
        {
          key: "create",
          title: "Add a property",
          description: "Open the create form.",
          target: "page:primary-action",
          activate: "page:primary-action",
        },
        {
          key: "form",
          title: "Fill in the form",
          description: "Complete the opened panel.",
          target: "overlay:form",
        },
        {
          key: "submit",
          title: "Save the property",
          description: "Use the form's save button.",
          target: "overlay:submit",
          activate: "overlay:close",
        },
        {
          key: "manage",
          title: "Work with existing properties",
          description: "The form is out of the way now.",
          target: "page:content",
        },
      ],
    };

    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button
            type="button"
            data-guide-target="page:primary-action"
            onClick={() => setOpen(true)}
          >
            Add Place
          </button>
          <div data-guide-target="page:content">Places</div>
          <Modal
            isOpen={open}
            onClose={() => setOpen(false)}
            title="Add a Place"
          >
            <form>
              <input aria-label="Place name" />
              <button type="submit">Save Place</button>
            </form>
          </Modal>
          <PageGuide
            guide={createGuide}
            onDismiss={vi.fn()}
            onComplete={vi.fn()}
          />
        </>
      );
    }

    try {
      render(<Harness />);
      fireEvent.click(screen.getByRole("button", { name: /Next/ }));
      expect(
        screen.getByRole("dialog", { name: "Add a Place" }),
      ).toBeVisible();
      expect(
        screen.getByRole("dialog", { name: /Properties.*Fill in the form/ }),
      ).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: /Next/ }));
      expect(
        screen.getByRole("dialog", { name: /Properties.*Save the property/ }),
      ).toBeVisible();

      fireEvent.click(screen.getByRole("button", { name: /Next/ }));

      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "Add a Place" }),
        ).toBeNull(),
      );
      expect(
        screen.getByRole("dialog", {
          name: /Properties.*Work with existing properties/,
        }),
      ).toBeVisible();
    } finally {
      rectSpy.mockRestore();
      rectsSpy.mockRestore();
    }
  });
});
