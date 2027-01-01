import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "./Checkbox";
import { EmptyState } from "./EmptyState";
import { InlineAlert } from "./InlineAlert";
import PageLoader from "./PageLoader";

describe("shared Operations Hub states", () => {
  it("links checkbox help and preserves label interaction", () => {
    const onChange = vi.fn();
    render(
      <Checkbox
        label="Include archived records"
        description="Archived records stay read-only."
        onChange={onChange}
      />,
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "Include archived records",
    });
    expect(checkbox).toHaveAccessibleDescription(
      "Archived records stay read-only.",
    );

    fireEvent.click(screen.getByText("Include archived records"));
    expect(onChange).toHaveBeenCalledOnce();
  });

  it("marks a checkbox invalid and links its error message", () => {
    render(
      <Checkbox
        label="Accept terms"
        description="Required to continue."
        error="You must accept the terms."
      />,
    );

    const checkbox = screen.getByRole("checkbox", { name: "Accept terms" });
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
    expect(checkbox).toHaveAccessibleDescription(
      "Required to continue. You must accept the terms.",
    );
    expect(screen.getByRole("alert")).toHaveAttribute(
      "id",
      `${checkbox.id}-error`,
    );
  });

  it("dismisses an inline alert through its close button", () => {
    const onDismiss = vi.fn();
    render(
      <InlineAlert
        tone="success"
        title="Saved"
        onDismiss={onDismiss}
      >
        Changes are live.
      </InlineAlert>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss notification" }),
    );
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("carries an explicit next action in the empty state", () => {
    const onClick = vi.fn();
    render(
      <EmptyState
        title="No properties yet"
        description="Create the first property to begin."
        action={{ label: "Add property", onClick }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add property" }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("announces loading without relying on an emoji", () => {
    render(<PageLoader message="Loading properties" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading properties");
    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
  });
});
