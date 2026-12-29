import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FileUploader } from "./FileUploader";

describe("FileUploader", () => {
  it("keeps native picker focus out of the scrollable drawer body", async () => {
    const view = render(
      <FileUploader
        kind="image"
        onUpload={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const input =
      view.container.querySelector<HTMLInputElement>("input[type=file]");
    const browse = screen.getByRole("button", {
      name: "Drag files here or browse",
    });
    expect(input).not.toBeNull();
    const clickPicker = vi.spyOn(input!, "click");

    fireEvent.click(browse);

    expect(clickPicker).toHaveBeenCalledOnce();
    expect(input).toHaveAttribute("aria-hidden", "true");
    expect(input).toHaveAttribute("tabindex", "-1");
    expect(input).toHaveClass("fixed", "left-0", "top-0");

    input!.focus();
    fireEvent.focus(window);
    await waitFor(() => expect(browse).toHaveFocus());
  });
});
