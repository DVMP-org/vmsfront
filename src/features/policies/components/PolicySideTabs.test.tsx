import { fireEvent, render, screen } from "@testing-library/react";
import { ShieldCheck } from "lucide-react";
import { describe, expect, it, vi } from "vitest";

import { PolicySideTabs } from "./PolicySideTabs";

const tabs = [
    { id: "assignments", label: "Site assignments", icon: ShieldCheck },
    { id: "standards", label: "Policy standards", icon: ShieldCheck },
    { id: "changes", label: "Recent policy changes", icon: ShieldCheck },
];

describe("policy side tabs", () => {
    it("marks the active tab and reports a click", () => {
        const onSelect = vi.fn();
        render(
            <PolicySideTabs
                label="Policy sections"
                tabs={tabs}
                activeId="standards"
                onSelect={onSelect}
            />,
        );

        expect(
            screen.getByRole("tab", { name: "Policy standards" }),
        ).toHaveAttribute("aria-selected", "true");
        fireEvent.click(screen.getByRole("tab", { name: "Site assignments" }));
        expect(onSelect).toHaveBeenCalledWith("assignments");
    });

    it("moves between tabs with the arrow keys", () => {
        const onSelect = vi.fn();
        render(
            <PolicySideTabs
                label="Policy sections"
                tabs={tabs}
                activeId="assignments"
                onSelect={onSelect}
            />,
        );

        fireEvent.keyDown(
            screen.getByRole("tab", { name: "Site assignments" }),
            { key: "ArrowDown" },
        );
        expect(onSelect).toHaveBeenCalledWith("standards");
    });
});
