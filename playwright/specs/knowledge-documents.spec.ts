import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test.describe("@canonical @organization Knowledge documents", () => {
  test("organization admin uploads tagged knowledge and sees its processing state", async ({
    context,
    page,
    scenario,
  }) => {
    const api = await installCanonicalApi(page);
    const tenant = await seedSession(context);
    await page.goto(`${tenant}/organization/knowledge`);

    await expect(
      page.getByRole("heading", { name: "Knowledge documents", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "AI assistant usage" }),
    ).toBeVisible();
    await expect(page.getByText("4 of 300 used")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No knowledge documents yet" }),
    ).toBeVisible();
    const file = page.getByLabel("Document file");
    await file.setInputFiles({
      name: "resident-handbook.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Resident handbook synthetic fixture"),
    });
    await page.getByLabel("Display title").fill("Resident handbook");
    await page.getByLabel(/Tags/).fill("residents, policies");

    await scenario.step("Upload a tagged document", async () => {
      await page.getByRole("button", { name: /Upload and process/ }).click();
      await expect(
        page.getByText("Document uploaded and queued for processing"),
      ).toBeVisible();
      await expect(
        page.getByText("Resident handbook", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText("residents", { exact: true })).toBeVisible();
      await expect(page.getByText("policies", { exact: true })).toBeVisible();
      await expect(page.getByText("Queued", { exact: true })).toBeVisible();
    });

    expect(api.mutations).toContain("knowledge.upload");
  });
});
