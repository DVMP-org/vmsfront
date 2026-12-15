import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Building2 } from "lucide-react";

import { MetricStrip } from "./MetricStrip";

describe("MetricStrip", () => {
  it("supports a two-column mobile summary with a narrow-screen fallback", () => {
    render(
      <MetricStrip
        mobileColumns={2}
        metrics={[
          { label: "Active properties", value: 4, detail: "4 portfolio roots" },
          { label: "People in directory", value: 28, detail: "24 active relationships" },
        ]}
      />,
    );

    const strip = screen.getByRole("region", {
      name: "Property operating metrics",
    });
    expect(strip.className).toContain("grid-cols-1");
    expect(strip.className).toContain("min-[360px]:grid-cols-2");
    expect(screen.getByText("People in directory")).toBeInTheDocument();
  });

    it("draws a sparkline and a progress rail with accessible names", () => {
        render(
            <MetricStrip
                metrics={[
                    {
                        label: "Checkpoint events",
                        value: 12,
                        detail: "Recorded today",
                        icon: Building2,
                        tone: "info",
                        sparkline: {
                            values: [1, 3, 2, 5],
                            label: "Checkpoint events per day",
                        },
                        progress: {
                            value: 3,
                            max: 5,
                            label: "3 of 5 relationships active",
                        },
                    },
                ]}
            />,
        );

        expect(
            screen.getByRole("img", { name: "Checkpoint events per day" }),
        ).toBeInTheDocument();
        const progress = screen.getByRole("img", {
            name: "3 of 5 relationships active",
        });
        expect(progress).toBeInTheDocument();
        expect(progress.firstElementChild).toHaveStyle({ width: "60%" });
        expect(screen.getByText("12")).toBeInTheDocument();
    });

    it("does not draw a trend from a single point", () => {
        render(
            <MetricStrip
                metrics={[
                    {
                        label: "Invitations",
                        value: 4,
                        detail: "Valid right now",
                        sparkline: { values: [4], label: "Invitations per day" },
                    },
                ]}
            />,
        );

        expect(
            screen.queryByRole("img", { name: "Invitations per day" }),
        ).toBeNull();
    });

    it("states unavailable metrics instead of plotting them", () => {
        render(
            <MetricStrip
                metrics={[
                    {
                        label: "People",
                        value: 0,
                        detail: "—",
                        state: "error",
                        sparkline: { values: [1, 2], label: "Parties per day" },
                    },
                ]}
            />,
        );

        expect(screen.getByText("Unavailable")).toBeInTheDocument();
        expect(screen.queryByRole("img", { name: "Parties per day" })).toBeNull();
        expect(screen.getByText("Could not load this metric.")).toBeInTheDocument();
    });
});
