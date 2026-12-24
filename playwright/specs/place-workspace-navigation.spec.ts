import { expect, test } from "../fixtures/test";
import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

const placeId = "place-navigation-e2e";
const topic = {
  id: "topic-navigation-e2e",
  title: "Courtyard planting plan",
  category_id: "category-navigation-e2e",
  category_name: "General",
  author_id: "party-navigation-e2e",
  author_name: "Alex Morgan",
  is_pinned: false,
  is_locked: false,
  posts_count: 0,
  created_at: "2026-12-10T09:00:00Z",
  last_post_at: "2026-12-10T09:00:00Z",
};

const placeContext = {
  place: {
    id: placeId,
    name: "Apartment A1",
    slug: "apartment-a1",
    kind: "unit",
    is_active: true,
    site_id: "site-navigation-e2e",
    site_name: "Cedar Block",
    effective_use_case: "residential",
  },
  party: {
    id: "party-navigation-e2e",
    display_name: "Alex Morgan",
    is_active: true,
  },
  relationships: [
    {
      id: "relationship-navigation-e2e",
      role: "resident",
      status: "active",
      place: { id: placeId },
      party: { id: "party-navigation-e2e" },
    },
  ],
  is_place_admin: false,
  effective_use_case: "residential",
  modules: ["access_control", "forum"],
  maintenance_categories: [],
  site_id: "site-navigation-e2e",
};

const homeSite = {
  id: placeContext.site_id,
  name: placeContext.place.site_name,
  slug: "cedar-block",
  use_case: "residential",
  timezone: "Africa/Lagos",
  is_active: true,
  parent_site_id: null,
};
const managedSite = {
  ...homeSite,
  id: "site-harbour",
  name: "Harbour Court",
  slug: "harbour-court",
};

test.describe("@canonical @workspace Place navigation", () => {
  test.beforeEach(async ({ context, page }) => {
    const options = {
      role: "occupant" as const,
      places: [placeContext.place],
      sites: [
        homeSite,
        managedSite,
        { ...homeSite, id: "site-elm", name: "Elm Grove", slug: "elm-grove" },
      ],
      siteAdminIds: [homeSite.id, managedSite.id],
      selectedSite: { id: homeSite.id, name: homeSite.name },
    };
    await installCanonicalApi(page, options);
    const tenant = await seedSession(context, options);
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/**`,
      async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/context")) {
          await route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({ success: true, data: placeContext }),
          });
          return;
        }
        await route.fallback();
      },
    );
    await page.route(
      `${vmsConfig.apiOrigin}/workspace/places/${placeId}/forum/**`,
      async (route) => {
        const path = new URL(route.request().url()).pathname;
        const data = path.endsWith("/context")
          ? {
              site_id: "site-navigation-e2e",
              site_name: "Cedar Block",
              user_id: "party-navigation-e2e",
              is_admin: false,
              can_manage_categories: false,
              can_moderate_topics: false,
              can_delete_topics: false,
              can_moderate_posts: false,
              can_review_reports: false,
              categories: [
                {
                  id: "category-navigation-e2e",
                  name: "General",
                  description: "Community conversations",
                  topic_count: 1,
                },
              ],
            }
          : path.endsWith(`/topics/${topic.id}/posts`)
            ? { topic, items: [], total: 0, page: 1, page_size: 20 }
            : undefined;
        if (data === undefined) {
          await route.fallback();
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data }),
        });
      },
    );
    await page.goto(
      `${tenant}/workspace/${placeId}/forums/topic/${topic.id}`,
    );
  });

  test("switches from a Place topic to another Site's management and keeps it on reload", async ({
    page,
    scenario,
  }) => {
    await expect(
      page.getByRole("heading", { name: topic.title }),
    ).toBeVisible();
    const menu = page.getByRole("button", { name: "Toggle navigation" });
    if (await menu.isVisible()) await menu.click();
    await page
      .getByRole("button", { name: /Cedar Block - Apartment A1/ })
      .click();
    const target = page.getByRole("button", { name: /Harbour Court management/ });
    await expect(target).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Elm Grove management/ }),
    ).toHaveCount(0);
    await scenario.capture("Place switcher");

    async function expectManagementAfter(navigate: () => Promise<unknown>) {
      const [response] = await Promise.all([
        page.waitForResponse((response) => {
          const url = new URL(response.url());
          return (
            response.request().method() === "GET" &&
            url.pathname === "/workspace/context" &&
            url.searchParams.get("site_id") === managedSite.id
          );
        }),
        navigate(),
      ]);
      expect(response.ok()).toBe(true);
      expect(response.request().headers()["x-site"]).toBe(managedSite.id);
      expect((await response.json()).data).toMatchObject({
        site_id: managedSite.id,
        management: {
          is_administrator: true,
          selected_site: { id: managedSite.id, name: managedSite.name },
        },
      });
      await expect(page).toHaveURL(/\/admin\/?\?site_id=site-harbour$/);
      await expect(
        page.getByRole("heading", { name: "Overview", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(
          `Units, occupancy, finance and operations for ${managedSite.name}.`,
        ),
      ).toBeVisible();
    }

    await expectManagementAfter(() => target.click());
    await expectManagementAfter(() => page.reload());
  });

  test("keeps the Place section active on a nested topic route", async ({
    page,
  }, testInfo) => {
    await expect(
      page.getByRole("heading", { name: topic.title }),
    ).toBeVisible();
    let navigation = page.getByRole("navigation", {
      name: "Place workspace navigation",
    });
    if (testInfo.project.name === "mobile-chromium") {
      await page.getByRole("button", { name: "Toggle navigation" }).click();
      navigation = page.getByRole("dialog", { name: "Place workspace" });
    }
    await expect(
      navigation.getByRole("link", { name: "Community forum" }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      navigation.getByRole("link", { name: "Home overview" }),
    ).not.toHaveAttribute("aria-current", "page");
  });

  test("keeps the mobile drawer isolated and restores focus after Escape", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chromium");
    const trigger = page.getByRole("button", { name: "Toggle navigation" });
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await trigger.click();

    const dialog = page.getByRole("dialog", { name: "Place workspace" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog.getByRole("link", { name: "Community forum" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      dialog.getByRole("link", { name: "Home overview" }),
    ).not.toHaveAttribute("aria-current", "page");
    const backgroundIsolated = await page.locator("body > *").evaluateAll(
      (elements) =>
        elements
          .filter(
            (element) =>
              !element.matches("script, style, [data-overlay-root]"),
          )
          .every((element) => (element as HTMLElement).inert),
    );
    expect(backgroundIsolated).toBe(true);
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("link", { name: "All workspaces" })).toBeFocused();
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");

    await trigger.click();
    await expect(dialog).toBeVisible();
    await page.locator('[data-overlay-root] > div[aria-hidden="true"]').click({
      position: { x: 380, y: 80 },
    });
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
