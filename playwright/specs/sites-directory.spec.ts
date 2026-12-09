import { expect, test } from "../fixtures/test";

import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

function makeSites() {
    const base = {
        organization_id: "org-harbour",
        parent_site_id: null,
        use_case: "mixed_use",
        description: null,
        is_active: true,
        created_at: "2026-01-01T00:00:00Z",
        updated_at: "2026-01-01T00:00:00Z",
    };
    return [
        {
            ...base,
            id: "site-harbour",
            name: "Harbour Court",
            slug: "harbour-court",
            address: "19 Marina Road, Lagos",
        },
        {
            ...base,
            id: "site-meadow",
            name: "Meadow House",
            slug: "meadow-house",
            address: "4 Meadow Lane, Lagos",
        },
        {
            ...base,
            id: "site-old-wharf",
            name: "Old Wharf",
            slug: "old-wharf",
            address: "2 Wharf Road, Lagos",
            is_active: false,
        },
    ];
}

test.describe("@canonical @collections organization Sites directory", () => {
    test("search and status filters narrow the Site register", async ({
        context,
        page,
    }) => {
        await installCanonicalApi(page, { sites: makeSites() });
        const tenant = await seedSession(context);
        await page.goto(`${tenant}/organization/sites`);

        const siteText = (name: string) =>
            page.getByText(name, { exact: true }).filter({ visible: true });

        await expect(
            page.getByRole("heading", { name: "Sites", exact: true }),
        ).toBeVisible();
        await expect(page.getByText("3 of 3 Sites")).toBeVisible();
        await expect(siteText("Harbour Court")).toBeVisible();
        await expect(siteText("Meadow House")).toBeVisible();
        await expect(siteText("Old Wharf")).toBeVisible();

        const search = page.getByRole("searchbox", { name: "Search Sites" });
        await search.fill("Meadow");
        await expect(page.getByText("1 of 3 Sites")).toBeVisible();
        await expect(siteText("Meadow House")).toBeVisible();
        await expect(siteText("Harbour Court")).toHaveCount(0);
        await expect(siteText("Old Wharf")).toHaveCount(0);

        await search.fill("");
        await page.getByLabel("Filter by status").selectOption("archived");
        await expect(page.getByText("1 of 3 Sites")).toBeVisible();
        await expect(siteText("Old Wharf")).toBeVisible();
        await expect(siteText("Meadow House")).toHaveCount(0);

        await page.getByLabel("Filter by status").selectOption("all");
        await expect(page.getByText("3 of 3 Sites")).toBeVisible();
        await expect(siteText("Harbour Court")).toBeVisible();
    });
});
