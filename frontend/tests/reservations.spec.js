import { test, expect } from "@playwright/test";
const button = (page, name) => page.getByRole("button", { name, exact: true });
const heading = (page, name) =>
  page.getByRole("heading", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
async function capture(page, name) {
  if (process.env.CAPTURE_UI)
    await page.screenshot({
      path: "../.local/" + name + ".png",
      fullPage: true,
      animations: "disabled",
    });
}

async function reserveAsGuest(page, email) {
  await page.goto("/");
  await link(page, "View event").first().click();
  await link(page, "Book now").click();
  await link(page, "Create account").click();
  await page.locator("#name").fill("Aisha Patel");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Autumn-Evening-628!");
  await button(page, "Create account").click();
  await expect(heading(page, "Reserve tickets")).toBeVisible();
}

test("reservation, simulated failure and success, private ticket, dashboard, cancellation", async ({
  page,
  browser,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await reserveAsGuest(page, "aisha@example.com");
  await button(page, "Add ticket").click();
  await expect(page.locator(".cost b")).toHaveText("₹4,998");
  await capture(page, "checkout");
  await page.getByText("Optional payment simulation").click();
  await page.locator(".simulation select").selectOption("failure");
  await button(page, "Confirm booking").click();
  await expect(page.getByRole("alert")).toContainText("No seats were reserved");
  await page.getByText("Optional payment simulation").click();
  await page.locator(".simulation select").selectOption("success");
  await button(page, "Confirm booking").click();
  await expect(heading(page, "Booking confirmed")).toBeVisible();
  await expect(page.locator(".pass-stub code")).toHaveText(/^[0-9a-f-]{36}$/);
  await expect(page.locator(".pass-stub svg")).toBeVisible();
  await expect(page.getByText(/Simulated payment successful/)).toBeVisible();
  await capture(page, "pass");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".pass-actions")).toBeHidden();
  await expect(page.locator(".admission-pass")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(heading(guest, "Welcome back")).toBeVisible();
  await guest.close();
  await link(page, "Dashboard").click();
  await expect(page.locator(".statistics strong").first()).toHaveText("1");
  await capture(page, "dashboard");
  await page.getByText("View ticket").click();
  await button(page, "Cancel booking").click();
  await button(page, "Keep tickets").click();
  await button(page, "Cancel booking").click();
  await button(page, "Yes, cancel booking").click();
  await expect(heading(page, "Booking history")).toBeVisible();
  await expect(page.locator(".order-list")).toContainText("Cancelled");
  await page.locator(".order-list a").first().click();
  await expect(heading(page, "Booking details")).toBeVisible();
  await expect(button(page, "Cancel booking")).toHaveCount(0);
  await expect(page.locator(".pass-stub code")).toBeVisible();
  expect(errors).toEqual([]);
});

test("a lost confirmation can be retried after reload without a second order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await reserveAsGuest(page, "retry@example.com");
  await page.route(
    "**/api/v1/bookings/",
    async (route) => {
      const result = await route.fetch();
      expect(result.status()).toBe(201);
      await route.abort();
    },
    { times: 1 },
  );
  await button(page, "Confirm booking").click();
  await expect(page.getByRole("alert")).toContainText("verify the result");
  await page.reload();
  await expect(page.locator(".checkout-grid")).toBeVisible();
  await button(page, "Retry request").click();
  await expect(heading(page, "Booking confirmed")).toBeVisible();
  await capture(page, "pass-mobile");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  await link(page, "My bookings").filter({ visible: true }).first().click();
  await expect(page.locator(".order-list a")).toHaveCount(1);
  await page.locator(".order-list a").click();
  await button(page, "Cancel booking").click();
  await button(page, "Yes, cancel booking").click();
  await expect(heading(page, "Booking history")).toBeVisible();
});
