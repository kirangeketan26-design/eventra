import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
async function catalogue(page) {
  const events = [];
  let next = "/api/v1/events/";
  while (next) {
    const data = await (await page.request.get(next)).json();
    events.push(...data.results);
    if (!data.next) break;
    const url = new URL(data.next);
    next = url.pathname + url.search;
  }
  return events;
}
async function screenshot(page, name) {
  if (process.env.CAPTURE_UI)
    await page.screenshot({
      path: "../.local/" + name + ".png",
      animations: "disabled",
    });
}
async function venueReady(page) {
  await expect(page.locator(".venue-window canvas")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator(".venue-loading")).toHaveCount(0, {
    timeout: 15000,
  });
  await expect(page.locator(".venue-window canvas")).toHaveAttribute(
    "data-moving",
    "false",
    { timeout: 15000 },
  );
}

test("3D seat preview, sign-in return, selection, booking, cancellation and resale", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1440, height: 980 });
  const opera = (await catalogue(page)).find(
    (e) => e.venue_template === "opera",
  );
  await page.goto("/events/" + opera.id);
  await link(page, "Preview seats in 3D").click();
  const publicUrl = page.url();
  await venueReady(page);
  await screenshot(page, "venue");
  const canvas = page.locator(".venue-window canvas");
  await canvas.hover();
  const card = page.getByRole("tooltip");
  await expect(card).toContainText("₹2,499");
  await expect(card).toContainText("Available");
  await expect(card.locator(".sightline")).toContainText(/\d+\.\d m.*°/);
  await expect(page.locator(".seat-choice")).toHaveCount(0);
  await canvas.click();
  await expect(page.locator(".seat-reading .sightline")).toBeVisible();
  const label = await page.locator(".seat-id b").innerText();
  expect(label).toMatch(/^[A-Z]+[0-9]+$/);
  await button(page, "View from seat").click();
  await venueReady(page);
  await expect(page.locator(".look-around")).toBeVisible();
  await screenshot(page, "from-seat");
  await button(page, "Next seat").click();
  await expect(page.locator(".seat-id b")).not.toHaveText(label);
  await button(page, "Previous seat").click();
  await expect(page.locator(".seat-id b")).toHaveText(label);
  await canvas.press("ArrowRight");
  await button(page, "Full screen").click();
  await expect(page.locator(".expanded")).toBeVisible();
  await page.keyboard.press("Escape");
  await button(page, "Overview").click();
  await link(page, "Sign in to select").click();
  await link(page, "Create account").click();
  await page.locator("#name").fill("Ari Shah");
  await page.locator("#email").fill("seats@example.com");
  await page.locator("#password").fill("Autumn-Evening-628!");
  await button(page, "Create account").click();
  await expect(page.locator(".seat-id b")).toHaveText(label);
  await button(page, "Select seat").click();
  await expect(button(page, "Remove seat " + label)).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/[45]:\d\d/);
  await button(page, "2D map").click();
  await button(page, "Seat A4, available").click();
  await button(page, "Select seat").click();
  await expect(button(page, "Remove seat A4")).toBeVisible();
  await expect(page.locator(".cost b")).toHaveText("₹4,998");
  const guest = await browser.newPage();
  await guest.goto(publicUrl);
  await button(guest, "2D map").click();
  await button(guest, "Seat A4, held").hover();
  await expect(guest.getByRole("tooltip")).toContainText("On hold");
  await page.reload();
  await expect(button(page, "Remove seat A4")).toBeVisible();
  await venueReady(page);
  await screenshot(page, "held-seats");
  // Lose the first response after the server has already assigned both seats.
  await page.route(
    "**/api/v1/bookings/",
    async (route) => {
      const created = await route.fetch();
      expect(created.status()).toBe(201);
      await route.abort();
    },
    { times: 1 },
  );
  await button(page, "Confirm booking").click();
  await expect(page.getByRole("alert")).toContainText("verify the result");
  await page.reload();
  await button(page, "Retry request").click();
  await expect(page.locator(".ticket-data")).toContainText("A4, " + label);
  await guest.reload();
  await button(guest, "2D map").click();
  await button(guest, "Seat A4, booked").hover();
  await expect(guest.getByRole("tooltip")).toContainText("Booked");
  await button(page, "Cancel booking").click();
  await button(page, "Yes, cancel booking").click();
  await expect(page.locator(".order-list")).toContainText("A4, " + label);
  await guest.reload();
  await button(guest, "2D map").click();
  await expect(button(guest, "Seat A4, available")).toBeVisible();
  await guest.close();
  expect(errors).toEqual([]);
});

test("3D seat map fits a phone and opens a view from a small room", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const events = await (await page.request.get("/api/v1/events/")).json();
  const event = events.results.find((item) => item.capacity === 12);
  await page.goto("/events/" + event.id + "/seats");
  await venueReady(page);
  await expect(page.getByLabel("Focus row")).toHaveCount(0);
  await button(page, "Reset camera").click();
  await button(page, "2D map").click();
  await expect(page.locator(".flat-row button")).toHaveCount(12);
  await button(page, "Wheel 6, available").press("Tab");
  await expect(page.getByRole("tooltip")).toContainText("Wheel 7");
  await expect(button(page, "Wheel 7, available")).toHaveAccessibleDescription(
    /Wheel 7.*°/,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await button(page, "Wheel 7, available").press("Enter");
  await button(page, "View from seat").click();
  await venueReady(page);
  await screenshot(page, "seat-mobile");
  await expect(page.locator(".seat-id")).toContainText("Wheel 7");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("3D seat map falls back to keyboard controls without WebGL and respects capacity", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith("webgl")
        ? null
        : getContext.call(this, type, ...args);
    };
  });
  for (const event of await catalogue(page)) {
    await page.goto("/events/" + event.id + "/seats");
    if (!event.capacity) {
      await expect(page.locator(".preview-only")).toContainText("Preview only");
      await expect(link(page, "Sign in to book")).toHaveCount(0);
      continue;
    }
    await expect(page.locator(".fallback-note")).toBeVisible();
    if (event.venue_template === "gallery") {
      await expect(page.locator(".flat-plan em")).toHaveCount(6);
      await expect(page.locator(".flat-plan button")).toHaveCount(0);
      continue;
    }
    await expect(page.locator(".flat-row button")).toHaveCount(
      Math.min(500, event.capacity),
    );
    await page.locator(".flat-row button").last().press("Enter");
    await expect(page.locator(".seat-id")).toBeVisible();
  }
});

test("3D seat views load across every published programme and support touch", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150000);
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const events = await catalogue(page);
  expect(events.length).toBeGreaterThanOrEqual(13);
  for (const event of events) {
    await page.goto("/events/" + event.id + "/seats");
    await venueReady(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(390);
    if (event.capacity === 500) {
      const canvas = page.locator(".venue-window canvas");
      await canvas.tap();
      await expect(page.locator(".seat-reading .sightline")).toContainText(/°/);
      await expect(page.locator(".seat-reading")).toContainText("Available");
      await button(page, "View from seat").tap();
      await venueReady(page);
      await expect(page.locator(".look-around")).toBeVisible();
      const before = await page.locator(".seat-id b").innerText();
      await button(page, "Next seat").tap();
      await expect(page.locator(".seat-id b")).not.toHaveText(before);
      await screenshot(page, "festival-mobile");
    }
  }
  expect(errors).toEqual([]);
  await page.close();
});

test("stadium flight, trackpad, two tiers, holds, ticket and release", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const events = await catalogue(page);
  expect(events[0].title).toContain("Ajay");
  const url = "/events/" + events[0].id + "/seats";
  await page.goto(url);
  await venueReady(page);
  const canvas = page.locator(".venue-window canvas");
  await button(page, "Play tour").click();
  await expect(page.getByLabel("Stadium block")).toBeDisabled();
  await expect(button(page, "End tour")).toBeVisible();
  await button(page, "End tour").click();
  await expect(page.getByLabel("Stadium block")).toBeEnabled();
  await button(page, "Explore Upper 01").click();
  await venueReady(page);
  await canvas.click();
  const seat = await page.locator(".seat-id b").innerText();
  expect(seat).toMatch(/^Upper 01 · [A-T]\d+$/);
  await button(page, "View from seat").click();
  await venueReady(page);
  await canvas.hover();
  await page.mouse.wheel(140, 0);
  await canvas.press("ArrowRight");
  await button(page, "Overview").click();
  await link(page, "Sign in to select").click();
  await link(page, "Create account").click();
  await page.locator("#name").fill("Stadium Guest");
  await page.locator("#email").fill("stands@example.com");
  await page.locator("#password").fill("Autumn-Evening-628!");
  await button(page, "Create account").click();
  await expect(page.locator(".seat-id b")).toHaveText(seat);
  await button(page, "Select seat").click();
  await expect(button(page, "Remove seat " + seat)).toBeVisible();
  await page.getByLabel("Stadium block").selectOption("48");
  await expect(page.getByLabel("Stadium block")).toHaveValue("48");
  await venueReady(page);
  await button(page, "2D map").click();
  await button(page, "Seat Lower 24 · T25, available").click();
  await button(page, "Select seat").click();
  await expect(button(page, "Remove seat Lower 24 · T25")).toBeVisible();
  await button(page, "Confirm booking").click();
  await expect(page.locator(".ticket-data")).toContainText(
    seat + ", Lower 24 · T25",
  );
  await button(page, "Cancel booking").click();
  await button(page, "Yes, cancel booking").click();
  await expect(page.locator(".order-list")).toContainText("Cancelled");
  await page.goto(url + "?section=48");
  await button(page, "2D map").click();
  await expect(button(page, "Seat Lower 24 · T25, available")).toBeVisible();
  expect(errors).toEqual([]);
});

test("gallery tours use admission tickets without phantom seats", async ({
  page,
}) => {
  const event = (await catalogue(page)).find(
    (e) => e.venue_template === "gallery",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/events/" + event.id + "/seats");
  await venueReady(page);
  await button(page, "Enter gallery").click();
  for (let i = 1; i < 6; i++) await button(page, "Next stop").click();
  await expect(page.locator(".seat-id")).toContainText("Curator lounge");
  await expect(button(page, "Select seat")).toHaveCount(0);
  await link(page, "Sign in to book").click();
  await link(page, "Create account").click();
  await page.locator("#name").fill("Gallery Guest");
  await page.locator("#email").fill("gallery@example.com");
  await page.locator("#password").fill("Autumn-Evening-628!");
  await button(page, "Create account").click();
  await button(page, "Add ticket").click();
  await button(page, "Confirm booking").click();
  await expect(page.locator(".ticket-data")).toContainText("General admission");
  await button(page, "Cancel booking").click();
  await button(page, "Yes, cancel booking").click();
  await expect(page.locator(".order-list")).toContainText("Cancelled");
});

test("every remaining venue keeps its place label through confirmation and cancellation", async ({
  page,
}) => {
  test.setTimeout(160000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/register");
  await page.locator("#name").fill("Venue Tester");
  await page.locator("#email").fill("all-venues@example.com");
  await page.locator("#password").fill("Autumn-Evening-628!");
  await button(page, "Create account").click();
  await expect(page.locator("#email")).toHaveCount(0);
  const events = await catalogue(page);
  for (const event of events.filter(
    (e) => !["stadium", "opera", "gallery"].includes(e.venue_template),
  )) {
    await page.goto("/events/" + event.id + "/seats");
    await venueReady(page);
    await button(page, "2D map").click();
    await page.locator(".flat-row button").first().click();
    if (!event.capacity) {
      await expect(button(page, "Select seat")).toHaveCount(0);
      await expect(button(page, "Confirm booking")).toBeDisabled();
      continue;
    }
    const name = await page.locator(".seat-id b").innerText();
    await button(page, "View from seat").click();
    await venueReady(page);
    await button(page, "Select seat").click();
    await expect(button(page, "Remove seat " + name)).toBeVisible();
    await button(page, "Confirm booking").click();
    await expect(page.locator(".ticket-data")).toContainText(name);
    await button(page, "Cancel booking").click();
    await button(page, "Yes, cancel booking").click();
    await expect(page.locator(".order-list")).toContainText(name);
  }
  expect(errors).toEqual([]);
});
