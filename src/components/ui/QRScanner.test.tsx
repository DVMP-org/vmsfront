import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { QRScanner } from "./QRScanner";

vi.mock("html5-qrcode", () => ({
  Html5Qrcode: class {
    start = vi.fn().mockResolvedValue(undefined);
    stop = vi.fn().mockResolvedValue(undefined);
    clear = vi.fn().mockResolvedValue(undefined);
  },
}));

describe("QRScanner", () => {
  it("names the icon-only close action", async () => {
    render(<QRScanner onScan={vi.fn()} onClose={vi.fn()} />);

    expect(
      await screen.findByRole("button", { name: "Close QR scanner" }),
    ).toBeVisible();
  });
});
