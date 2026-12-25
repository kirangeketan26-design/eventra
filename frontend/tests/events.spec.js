import { test, expect } from "@playwright/test";

const btn = (page, name) => page.getByRole("button", { name, exact: true });
test("discover, save, filter and paginate the programme", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Ajay–Atul",
  );
  await expect(
    page.getByRole("link", { name: "Explore stadium in 3D" }),
  ).toHaveAttribute("href", /events\/\d+\/seats$/);
  await btn(page, "Next event").click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Midnight",
  );
  await page.getByLabel("Search events or venues").fill("Royal Opera");
  await page
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "Music & Concerts" });
  await btn(page, "Find events").click();
  await expect(page.locator(".event-card")).toHaveCount(1);
  await btn(page, "Save Midnight Symphony").click();
  await page.getByText("Midnight Symphony", { exact: true }).click();
  await expect(page.getByText("About the event")).toBeVisible();
  await page.getByText("Back to events").click();
  await expect(
    page.getByRole("heading", { name: "Explore events", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Search events or venues")).toHaveValue(
    "Royal Opera",
    { timeout: 12000 },
  );
  await page.getByText("Clear filters").click();
  await btn(page, "Next page").click();
  await expect(page.locator(".event-card")).toHaveCount(4);
  await page.getByLabel("Saved events").click();
  await expect(page.locator(".event-card")).toHaveCount(1);
  await btn(page, "Unsave Midnight Symphony").click();
  await expect(page.getByText("No saved events yet")).toBeVisible();
});

test("staff publishes, visitor finds, staff edits and deactivates", async ({
  page,
  browser,
}) => {
  await page.goto("/manage");
  await page.locator("#email").fill("editor@example.com");
  await page.locator("#password").fill("Test-Editor-124!");
  await btn(page, "Sign in").click();
  await page.getByText("Manage categories").click();
  await page.getByLabel("Category name").fill("Premiere");
  await btn(page, "Add category").click();
  await expect(btn(page, "Rename Premiere")).toBeVisible();
  await page.getByText("New event").click();
  await page.getByLabel("Title", { exact: true }).fill("Test premiere");
  await page
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "Premiere" });
  await page.getByLabel("Venue and city").fill("Studio, Pune");
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Local start").fill(tomorrow + "T19:15");
  await page.getByLabel("Price (₹)").fill("599");
  await page.getByLabel("Capacity").fill("80");
  await page
    .getByLabel("Description", { exact: true })
    .fill("An evening at the studio.");
  await page
    .locator("input[type=file]")
    .setInputFiles("public/programme/dance.jpg");
  await page.getByLabel("Venue layout").selectOption("dance");
  await btn(page, "Preview venue in 3D").click();
  await expect(page.locator("#venue-preview canvas")).toBeVisible();
  await btn(page, "2D map").click();
  await expect(page.locator(".flat-plan button")).toHaveCount(66);
  await btn(page, "Next section").click();
  await expect(page.locator(".flat-plan button")).toHaveCount(14);
  await expect(page.getByText("Preview only", { exact: false })).toBeVisible();
  await page.getByLabel("Publish event").check();
  await btn(page, "Save event").click();
  const row = page.locator(".staff-row").filter({ hasText: "Test premiere" });
  await expect(row).toBeVisible();
  const guest = await browser.newPage({ baseURL: "http://127.0.0.1:5174" });
  await guest.goto("/");
  await guest.getByLabel("Search events or venues").fill("Studio");
  await guest
    .getByLabel("Category", { exact: true })
    .selectOption({ label: "Premiere" });
  await guest.getByLabel("Event date").fill(tomorrow);
  await btn(guest, "Find events").click();
  // The home feature and catalogue can both include the newest event.
  await expect(
    guest.getByRole("heading", { name: "Explore events", exact: true }),
  ).toBeVisible();
  await expect(guest.locator(".event-card")).toHaveCount(1);
  await guest.getByText("Test premiere").click();
  await expect(guest.locator(".summary")).toContainText("599");
  await expect(guest.locator(".banner img")).toHaveAttribute("src", /webp$/);
  await row.getByText("Edit").click();
  await expect(page.getByLabel("Venue layout")).toHaveValue("dance");
  await page.getByLabel("Price (₹)").fill("799");
  await btn(page, "Save event").click();
  await expect(row).toContainText("799");
  await guest.reload();
  await expect(guest.locator(".summary")).toContainText("799");
  page.on("dialog", (d) => d.accept());
  await row.getByText("Deactivate").click();
  await expect(row).toContainText("Draft");
  await guest.reload();
  await expect(guest.getByText("This page is unavailable")).toBeVisible();
  await btn(page, "Delete Test premiere").click();
  await expect(row).toHaveCount(0);
  await guest.close();
});

test("phone menu, navigation and empty results", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await btn(page, "Menu").click();
  await page
    .getByRole("navigation", { name: "Mobile" })
    .getByText("Explore events")
    .click();
  await expect(
    page.getByRole("heading", { name: "Explore events", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search events or venues").fill("no match for this");
  await btn(page, "Find events").click();
  await expect(page.getByText("No matching events")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.goto("/not-found");
  await expect(page.getByText(/Page not found/)).toBeVisible();
});

test("contact form posts to the test inbox", async ({ page }) => {
  await page.goto("/about");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByText("Contact")
    .click();
  await page.getByLabel("Your email").fill("guest@example.com");
  await page.getByLabel("Message").fill("Is accessible seating available?");
  await btn(page, "Send message").click();
  await expect(page.getByText("Message sent.")).toBeVisible();
});
