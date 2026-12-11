import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test("admin movement register opens an accessible movement detail drawer", async ({
  context,
  page,
}) => {
  await installCanonicalApi(page, { role: "admin" });
  const tenant = await seedSession(context);
  await page.route("**/admin/access-events**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith("/presence")
      ? { items: [], total: 2 }
      : {
          items: [
            {
              id: "movement-e2e-1",
              subject_type: "party",
              person_name: "Ada Okafor",
              place_id: "place-e2e-1",
              place_name: "Harbour Court · Flat 4B",
              gate_id: "gate-e2e-1",
              gate_name: "Main entrance",
              direction: "entry",
              outcome: "denied",
              reason_code: "credential_expired",
              state_before: "outside",
              state_after: "outside",
              credential_type: "invitation_qr",
              credential_reference: "INV-8M2K",
              occurred_at: "2026-12-10T08:25:00Z",
              created_at: "2026-12-10T08:25:01Z",
            },
          ],
          page: 1,
          page_size: 20,
          total: 1,
          total_pages: 1,
        };
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true, data }),
    });
  });
  await page.route("**/admin/gates**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: { items: [{ id: "gate-e2e-1", name: "Main entrance" }] },
      }),
    });
  });
  await page.route("**/admin/places**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: [
          {
            id: "place-e2e-1",
            name: "Harbour Court · Flat 4B",
            children: [],
          },
        ],
      }),
    });
  });

  await page.goto(`${tenant}/admin/passages`);
  await expect(
    page.getByRole("heading", { name: "Movement logs" }),
  ).toBeVisible();
  await expect(page.getByRole("table")).toContainText("Ada Okafor");
  await page
    .getByRole("combobox", { name: "Place" })
    .selectOption("place-e2e-1");
  await expect(
    page.getByRole("button", {
      name: "Remove Place: Harbour Court · Flat 4B filter",
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "View movement details for Ada Okafor" })
    .click();
  const drawer = page.getByRole("dialog", { name: "Movement details" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText("Access denied");
  await expect(drawer).toContainText("Credential expired");
  await expect(
    drawer.getByRole("link", { name: "View full details" }),
  ).toHaveAttribute("href", "/admin/passages/movement-e2e-1/");
});
