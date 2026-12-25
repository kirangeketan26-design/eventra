import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });

test("staff dashboard reconciles customer reservation, cancellation and report", async ({
  page,
  browser,
}) => {
  if (process.env.CAPTURE_UI) {
    await page.emulateMedia({ reducedMotion: "reduce" });
  }
  const customer = await browser.newPage();
  await customer.goto("http://127.0.0.1:5174/");
  await customer.getByRole("link", { name: "View event" }).first().click();
  await customer.getByRole("link", { name: "Book now" }).click();
  await customer.getByRole("link", { name: "Create account" }).click();
  await customer.locator("#name").fill("Jordan Reviewer");
  await customer.locator("#email").fill("reviewer@example.com");
  await customer.locator("#password").fill("Autumn-Reviewer-728!");
  await button(customer, "Create account").click();
  await expect(
    customer.getByRole("heading", { name: "Reserve tickets" }),
  ).toBeVisible();
  await button(customer, "Add ticket").click();
  await button(customer, "Confirm booking").click();
  await expect(
    customer.getByRole("heading", { name: "Booking confirmed" }),
  ).toBeVisible();
  await customer.goto("http://127.0.0.1:5174/admin");
  await expect(customer.getByText("Staff access required")).toBeVisible();

  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/admin");
  await page.locator("#email").fill("editor@example.com");
  await page.locator("#password").fill("Test-Editor-124!");
  await button(page, "Sign in").click();
  await expect(
    page.getByRole("heading", { name: "Booking activity" }),
  ).toBeVisible();
  await expect(page.locator(".recent-panel")).toContainText("Jordan Reviewer");
  await page.getByLabel("Reporting period").selectOption("7d");
  await expect(page.getByLabel("Reporting period")).toHaveValue("7d");
  if (process.env.CAPTURE_UI) {
    await page.bringToFront();
    await expect(
      page.locator(".recharts-pie-sector path").first(),
    ).toBeVisible();
    await page.screenshot({
      path: "../.local/admin.png",
      fullPage: true,
      animations: "disabled",
    });
  }
  await page.getByRole("button", { name: "Quick search" }).click();
  await page.getByLabel("Search admin").fill("reviewer@example.com");
  await page.getByRole("button", { name: /Search bookings for/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Confirmed");
  await page.getByLabel("Status filter").selectOption("confirmed");
  await button(page, "View").click();
  await expect(
    page.getByRole("dialog", { name: "Booking details" }),
  ).toContainText("reviewer@example.com");
  await expect(
    page.getByRole("dialog", { name: "Booking details" }),
  ).toContainText("Upper 01 · A1, Upper 01 · A2");
  await button(page, "Cancel booking").click();
  await button(page, "Confirm cancellation").click();
  await expect(page.getByText("No records found.")).toBeVisible();
  await page.getByLabel("Status filter").selectOption("cancelled");
  await expect(page.locator("tbody")).toContainText("Cancelled");
  await button(page, "View").click();
  await expect(
    page.getByRole("dialog", { name: "Booking details" }),
  ).toContainText("Editor");
  await expect(button(page, "Cancel booking")).toHaveCount(0);
  await button(page, "Close details").click();

  await page.getByRole("link", { name: "Customers", exact: true }).click();
  await page.getByLabel("Search by name or email").fill("reviewer@example.com");
  await button(page, "Search").click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Jordan Reviewer");
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const download = page.waitForEvent("download");
  await button(page, "Export CSV").click();
  expect((await download).suggestedFilename()).toBe("eventra-events.csv");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page.locator(".recent-panel")).toContainText("Cancelled");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".metrics")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await button(page, "Open admin menu").click();
  await page.getByRole("link", { name: "Categories", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Categories" })).toBeVisible();
  expect(errors).toEqual([]);
  await customer.close();
});
