import { render, screen } from "@testing-library/react";
import { LegalDocument } from "./LegalDocument";

describe("LegalDocument", () => {
  it("renders a readable legal page and contact path", () => {
    render(
      <LegalDocument
        title="Privacy notice"
        introduction="How information is handled."
        sections={[
          {
            id: "scope",
            title: "Who this covers",
            content: <p>Visitors and account holders.</p>,
          },
        ]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Privacy notice", level: 1 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Who this covers" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "support@enfoldapi.to" }),
    ).toHaveAttribute("href", "mailto:support@enfoldapi.to");
  });
});
