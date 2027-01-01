// log in as a resident, open the feed, then open the map

const { test, expect } = require("@playwright/test");

const allowedHosts = new Set([
  "127.0.0.1",
  "localhost",
  "app-flowtify-dev.ashysmoke-e6f3e72d.southeastasia.azurecontainerapps.io",
]);

function assertAllowedTarget(baseURL) {
  const host = new URL(baseURL).hostname;
  if (!allowedHosts.has(host)) {
    throw new Error(`browser check refuses target host ${host}`);
  }
}

test("resident can log in and open the feed and map", async ({ page, baseURL }) => {
  assertAllowedTarget(baseURL);

  const email = process.env.FLOWTIFY_RESIDENT_EMAIL;
  const password = process.env.FLOWTIFY_RESIDENT_PASSWORD;
  if (!email || !password) {
    throw new Error("FLOWTIFY_RESIDENT_EMAIL and FLOWTIFY_RESIDENT_PASSWORD must be set");
  }

  await page.route(/tile\.openstreetmap\.org/, (route) => route.abort());
  await page.route(/nominatim\.openstreetmap\.org/, (route) => route.abort());

  await page.goto("/auth");
  await expect(page.getByRole("heading", { name: "Welcome Back" })).toBeVisible();
  await page.locator("#loginEmail").fill(email);
  await page.locator("#loginPassword").fill(password);
  await page.locator("form:has(#loginEmail) button[type='submit']").click();

  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.getByRole("heading", { name: "Flood Reports" })).toBeVisible();

  await page.goto("/map");
  await expect(page).toHaveURL(/\/map$/);
  await expect(page.locator(".map-container")).toBeVisible();
  await expect(page.locator(".leaflet-container")).toBeVisible();
});