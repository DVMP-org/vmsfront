import { expect, test } from "../fixtures/test";
import { installCanonicalApi, seedSession } from "../fixtures/canonical-api";

test("@canonical @finance transaction registers preserve each record's currency", async ({
  context,
  page,
}, testInfo) => {
  await installCanonicalApi(page, {
    transactions: [
      {
        id: "transaction-usd-e2e",
        reference: "TRX-USD-E2E",
        amount: 25000,
        currency: "USD",
        type: "charge",
        status: "success",
        processor: "paystack",
        description: "Synthetic USD transaction",
        created_at: "2026-12-08T10:00:00Z",
        paid_at: "2026-12-08T10:01:00Z",
        payload: null,
        metadata: null,
      },
    ],
  });
  const tenant = await seedSession(context);
  await page.goto(`${tenant}/admin/transactions/`);

  await expect(
    page.getByRole("heading", { name: "Transactions", exact: true }),
  ).toBeVisible();
  const register =
    testInfo.project.name === "mobile-chromium"
      ? page.getByRole("list", { name: "Payment transactions row summaries" })
      : page.getByRole("table", { name: "Payment transactions" });
  await expect(register.getByText("$25,000", { exact: true })).toBeVisible();
  await register.getByRole("button", { name: /View/ }).click();

  await expect(
    page.getByRole("heading", { name: /TRX-USD-E2E/ }),
  ).toBeVisible();
  await expect(page.getByText("$25,000", { exact: true })).toBeVisible();
  await expect(page.getByText("USD", { exact: true })).toBeVisible();
  const detailUrl = new URL(page.url());
  expect(detailUrl.origin + detailUrl.pathname).toBe(
    `${tenant}/admin/transactions/transaction-usd-e2e/`,
  );
  expect(detailUrl.searchParams.get("site_id")).toBe("site-harbour");
});
