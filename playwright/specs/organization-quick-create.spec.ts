import { expect, test } from "../fixtures/test";

import { vmsConfig } from "../configs/vms.config";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test("organization quick create saves a HERE address on a new Site", async ({
  context,
  page,
  scenario,
}, testInfo) => {
  await installCanonicalApi(page);
  const tenant = await seedSession(context);

  await page.goto(`${tenant}/organization/sites`);
  const search = page.getByRole("button", {
    name: "Search organization pages",
  });
  await expect(search).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Organization settings" }),
  ).toBeVisible();
  if (testInfo.project.name.startsWith("desktop")) {
    await expect(
      page.getByText(vmsConfig.organizationName).first(),
    ).toBeVisible();
  }
  await search.click();
  const searchDialog = page.getByRole("dialog", { name: "Go to a page" });
  await expect(searchDialog).toBeVisible();
  await expect(
    searchDialog.getByRole("option", { name: /Sites/ }),
  ).toBeVisible();
  await searchDialog.getByRole("button", { name: "Close navigation" }).click();

  await scenario.step("Open the resource menu", async () => {
    const trigger = page.getByRole("button", { name: "Create a resource" });
    await expect(trigger).toBeVisible();
    await trigger.click();

    const menu = page.getByRole("menu", { name: "Create a resource" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem")).toHaveCount(3);
  });

  await scenario.step("Open the Create Site drawer", async () => {
    await page
      .getByRole("menuitem", { name: /Site Add/ })
      .click();
    await expect(page).toHaveURL(/\/organization\/sites\/?\?create=site$/);
    await expect(
      page.getByRole("dialog", { name: "Create Site" }),
    ).toBeVisible();
  });

  await scenario.step("Select the HERE address", async () => {
    const drawer = page.getByRole("dialog", { name: "Create Site" });
    await drawer.getByLabel("Find an address").fill("12 Marina Road");
    const suggestion = drawer.getByRole("option", {
      name: /12 Marina Road, Lagos, Nigeria/,
    });
    await expect(suggestion).toBeVisible();
    await expect(drawer.getByText("Powered by HERE")).toBeVisible();
    await suggestion.click();
    await expect(
      drawer.getByText("Selected: 12 Marina Road, Lagos, Nigeria"),
    ).toBeVisible();
    await expect(drawer.getByLabel("Address", { exact: true })).toHaveValue(
      "12 Marina Road, Lagos, Nigeria",
    );
  });

  await scenario.step("Submit the new Site", async () => {
    const drawer = page.getByRole("dialog", { name: "Create Site" });
    await drawer.getByLabel("Site name").fill("Marina House");
    await drawer.getByLabel("Operating type").selectOption("mixed_use");
    await drawer.getByLabel("Manager email").fill("manager@example.test");

    const createRequest = page.waitForRequest(
      (request) =>
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/organizations/harbour/sites",
    );
    await drawer.getByRole("button", { name: "Create Site" }).click();
    const request = await createRequest;
    expect(request.postDataJSON()).toMatchObject({
      name: "Marina House",
      location: {
        provider_reference: "here:af:streetsection:e2e-marina-road",
      },
    });
  });
});

test("a signed-in user can edit their profile location", async ({
  context,
  page,
}) => {
  await installCanonicalApi(page);
  const tenant = await seedSession(context);

  await page.goto(`${tenant}/profile?context=admin`);
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();

  const search = page.getByLabel("Find an address");
  await search.fill("12 Marina Road");
  const suggestion = page.getByRole("option", {
    name: /12 Marina Road, Lagos, Nigeria/,
  });
  await expect(suggestion).toBeVisible();
  await suggestion.click();
  await expect(
    page.getByText("Selected: 12 Marina Road, Lagos, Nigeria"),
  ).toBeVisible();

  const saveRequest = page.waitForRequest(
    (request) =>
      request.method() === "PUT" &&
      new URL(request.url()).pathname === "/user/me",
  );
  await page.getByRole("button", { name: "Save changes" }).click();
  const request = await saveRequest;
  expect(request.postDataJSON()).toMatchObject({
    address: "12 Marina Road, Lagos, Nigeria",
    location: {
      provider_reference: "here:af:streetsection:e2e-marina-road",
    },
  });
  await expect(page.getByText("Your profile was saved.")).toBeVisible();
});
