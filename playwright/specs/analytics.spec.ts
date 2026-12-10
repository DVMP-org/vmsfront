import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical @analytics analytics studio", () => {
    test("briefs the operator, plots the signals and investigates a finding", async ({
        context,
        page,
    }) => {
        await installCanonicalApi(page, { role: "admin" });
        const tenant = await seedSession(context);

        await page.goto(`${tenant}/admin/analytics`);
        await expect(
            page.getByRole("heading", { name: "Analytics" }),
        ).toBeVisible();

        // The briefing sits above the observed signals.
        const controls = page.getByRole("region", { name: "Query controls" });
        await expect(controls).toBeVisible();
        const briefing = page.getByRole("region", { name: "Executive briefing" });
        await expect(briefing).toBeVisible();
        await expect(briefing).toContainText(/confidence/i);
        await expect(
            page.getByRole("region", { name: "Observed signals" }),
        ).toBeVisible();

        // Change the lookback and the granularity from the sticky bar.
        await controls
            .getByRole("group", { name: "Lookback" })
            .getByRole("button", { name: "90d" })
            .click();
        await expect(page).toHaveURL(/range=90/);
        await controls
            .getByRole("group", { name: "Granularity" })
            .getByRole("button", { name: "Weekly" })
            .click();
        await expect(page).toHaveURL(/bucket=week/);

        // A plain-language question is read back to the operator.
        await page
            .getByPlaceholder(/Ask your data/)
            .fill("denied decisions last 30 days weekly");
        await page.getByRole("button", { name: "Run question" }).click();
        await expect(controls).toContainText(/Read as 1 signal/);
        await expect(
            controls.getByRole("button", { name: "Denied decisions" }),
        ).toHaveAttribute("aria-pressed", "true");

        // Investigating a finding loads the records behind it.
        await briefing
            .getByRole("button", { name: "Investigate events" })
            .first()
            .click();
        const inspector = page.getByRole("region", { name: "Event inspector" });
        await expect(inspector).toBeVisible();
        await expect(inspector).toContainText(/record/);
        await expect(
            page.getByRole("region", { name: "Signal breakdown" }),
        ).toBeVisible();
    });

    test("opens every insight with its method and limits", async ({
        context,
        page,
    }) => {
        await installCanonicalApi(page, { role: "admin" });
        const tenant = await seedSession(context);

        await page.goto(`${tenant}/admin/analytics`);
        await page.getByRole("button", { name: "All insights" }).click();

        const drawer = page.getByRole("dialog", { name: "All insights" });
        await expect(drawer).toBeVisible();
        await expect(drawer).toContainText(/No language model is applied yet/);
        await expect(drawer).toContainText(/Counts only/);
    });
});
