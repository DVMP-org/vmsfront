import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PlaceAddressLine } from "./PlaceAddressLine";

describe("PlaceAddressLine", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows the address and remembers when the user hides it", () => {
    const view = render(
      <PlaceAddressLine placeId="place-1" address="14 Marina Road, Lagos" />,
    );

    expect(screen.getByText("14 Marina Road, Lagos")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide place address" }));
    expect(screen.getByText("Address hidden")).toBeInTheDocument();
    expect(
      window.localStorage.getItem("vms:place-address-hidden:place-1"),
    ).toBe("true");

    view.unmount();
    render(
      <PlaceAddressLine placeId="place-1" address="14 Marina Road, Lagos" />,
    );
    expect(screen.getByText("Address hidden")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show place address" }));
    expect(screen.getByText("14 Marina Road, Lagos")).toBeInTheDocument();
  });

  it("does not repeat a place name when the address is missing", () => {
    const { container } = render(
      <PlaceAddressLine placeId="place-1" address="  " />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
