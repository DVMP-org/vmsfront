import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table";

describe("Table scroll region", () => {
  it("exposes a focusable labelled region by default", () => {
    render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Harbour Court</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    const region = screen.getByRole("region", { name: "Data table" });
    expect(region).toHaveAttribute("tabindex", "0");
  });

  it("uses the specific scroll label and shows the mobile scroll hint", () => {
    render(
      <Table
        scrollLabel="Branding themes"
        scrollHint="Scroll horizontally to compare theme colours, status and dates."
      >
        <TableBody>
          <TableRow>
            <TableCell>Default</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    expect(
      screen.getByRole("region", { name: "Branding themes" }),
    ).toBeInTheDocument();
    const hint = screen.getByText(
      "Scroll horizontally to compare theme colours, status and dates.",
    );
    expect(hint).toHaveClass("md:hidden");
  });
});
