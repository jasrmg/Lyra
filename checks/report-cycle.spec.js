// resident posts a report, then admin verifies and resolves it

const { test, expect } = require("@playwright/test");

const allowedHosts = new Set([
  "127.0.0.1",
  "localhost",
  "app-flowtify-dev.ashysmoke-e6f3e72d.southeastasia.azurecontainerapps.io",
]);
const cyclePrefix = "[lyra-cycle]";
const cycleDescription = `${cyclePrefix} playwright report cycle`;

function assertAllowedTarget(baseURL) {
  const host = new URL(baseURL).hostname;
  if (!allowedHosts.has(host)) {
    throw new Error(`browser check refuses target host ${host}`);
  }
}

async function login(page, email, password) {
  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
  await page.locator("#loginEmail").fill(email);
  await page.locator("#loginPassword").fill(password);
  await page.locator("form:has(#loginEmail) button[type='submit']").click();
}

async function logout(page) {
  await page.locator("#profileBtn").click();
  await page.locator("#logoutBtn").click();
  await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
}

test("resident posts a report and admin verifies and resolves it", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000);
  assertAllowedTarget(baseURL);

  const residentEmail = process.env.FLOWTIFY_RESIDENT_EMAIL;
  const residentPassword = process.env.FLOWTIFY_RESIDENT_PASSWORD;
  const adminEmail = process.env.FLOWTIFY_ADMIN_EMAIL;
  const adminPassword = process.env.FLOWTIFY_ADMIN_PASSWORD;
  if (!residentEmail || !residentPassword || !adminEmail || !adminPassword) {
    throw new Error("resident and admin check accounts must be set");
  }

  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.route(/nominatim\.openstreetmap\.org/, (route) => route.abort());

  await login(page, residentEmail, residentPassword);
  await expect(page).toHaveURL(/\/feed$/);
  await page.getByRole("button", { name: "Report Flooding" }).click();
  await expect(page.getByRole("heading", { name: "Report Flooding" })).toBeVisible();

  const picker = page.locator(".map-picker-container");
  await expect(page.locator(".map-picker-container.leaflet-container")).toBeVisible();
  await expect(page.getByText("Loading map...")).toBeHidden({ timeout: 10_000 });
  await picker.click();
  await page.locator("#severity").selectOption("moderate");
  await page.locator("#description").fill(cycleDescription);
  await page.getByRole("button", { name: "Submit Report" }).click();
  await expect(
    page.getByText("Report submitted successfully! Waiting for admin approval.")
  ).toBeVisible();

  await logout(page);
  await login(page, adminEmail, adminPassword);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.locator("#reportsSection").getByRole("heading", { name: "Pending Reports" })
  ).toBeVisible();

  const pendingRow = page.locator("#reportsSection tr", { hasText: cyclePrefix });
  await expect(pendingRow).toBeVisible();
  await pendingRow.getByRole("button", { name: "View Details" }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("Report approved successfully!")).toBeVisible();

  const verifiedRow = page.locator("#verifiedReportsSection tr", {
    hasText: cyclePrefix,
  });
  await expect(verifiedRow).toBeVisible();
  await verifiedRow.getByRole("button", { name: "View Details" }).click();
  await page.getByRole("button", { name: "Mark as Resolved" }).click();
  await page.getByRole("button", { name: "Yes, Resolve" }).click();
  await expect(page.getByText("Report marked as resolved!")).toBeVisible();
});