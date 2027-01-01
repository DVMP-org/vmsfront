import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DataTable } from "../src";

describe("@dvmp-org/ui DataTable filter hint", () => {
  it("renders a filter definition hint beside its label", () => {
    render(
      <DataTable
        data={[{ id: "one", name: "Ada", role: "Resident" }]}
        columns={[
          { key: "name", header: "Name" },
          { key: "role", header: "Role" },
        ]}
        availableFilters={[
          {
            field: "role",
            label: "Role",
            type: "select",
            hint: "Only live records",
            options: [
              { value: "Resident", label: "Resident" },
              { value: "Administrator", label: "Administrator" },
            ],
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("button", { name: "About Role" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Only live records")).toBeInTheDocument();
  });
});
