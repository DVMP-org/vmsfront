import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PluginNotice } from "./PluginUi";

describe("plugin Operations Hub primitives", () => {
  it("exposes contextual notices and actions", () => {
    render(
      <PluginNotice
        tone="danger"
        title="Settings unavailable"
        action={<button type="button">Retry</button>}
      >
        Try a later request.
      </PluginNotice>,
    );

    expect(screen.getByText("Settings unavailable")).toBeVisible();
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
    expect(screen.getByText("Try a later request.")).toBeVisible();
  });
});
