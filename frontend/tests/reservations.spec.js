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

// A 3D panel can have a valid box yet be invisible to the browser compositor.
// Read the rendered ticket to check that both the paper and the QR were drawn.
async function checkTicketInk(page) {
  const ticket = page.locator(".admission-pass");
  const image = await ticket.screenshot({ animations: "disabled" });
  const ink = await page.evaluate(async (data) => {
    const img = new Image();
    img.src = "data:image/png;base64," + data;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = img.width;
    canvas.height = img.height;
    const context = canvas.getContext("2d");
    context.drawImage(img, 0, 0);
    const pixels = context.getImageData(0, 0, img.width, img.height).data;
    let wine = 0,
      black = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > pixels[i + 1] + 30 && pixels[i + 1] < 65) wine++;
      if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) < 30) black++;
    }
    return { wine, black };
  }, image.toString("base64"));
  expect(ink.wine).toBeGreaterThan(10000);
  expect(ink.black).toBeGreaterThan(1000);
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
  await expect(heading(page, "Reserve tickets")).toBeVisible({
    timeout: 15000,
  });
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
  const hinge = page.locator(".ticket-hinge");
  await expect(hinge).toHaveCSS("animation-name", "open-stub");
  const id = await page.locator(".pass-stub code").innerText();
  await button(page, "Replay reveal").click();
  // Check a real intermediate 3D pose without depending on the frame rate.
  await page.evaluate(async () => {
    window.scrollTo(0, 0);
    const animations = document
      .querySelector(".admission-pass")
      .getAnimations({ subtree: true });
    for (const animation of animations) {
      animation.pause();
      animation.currentTime = 630;
    }
    await Promise.all(animations.map((a) => a.ready));
  });
  expect(
    await hinge.evaluate((el) => getComputedStyle(el).transform),
  ).toContain("matrix3d");
  if (process.env.CAPTURE_UI)
    await page.screenshot({ path: "../.local/hinge.png", fullPage: true });
  await page
    .locator(".admission-pass")
    .evaluate((el) =>
      el.getAnimations({ subtree: true }).forEach((a) => a.finish()),
    );
  await expect(page.locator(".admission-pass")).toHaveCSS("opacity", "1");
  await expect(page.locator(".pass-stub code")).toHaveText(id);
  await capture(page, "pass");
  await checkTicketInk(page);
  // Turning the phone or resizing the browser must not fold the QR away again.
  await page.setViewportSize({ width: 390, height: 840 });
  await expect(hinge).toHaveCSS("--fold", /rotateX/);
  await expect(hinge).toHaveCSS("transform", "none");
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(hinge).toHaveCSS("transform", "none");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".pass-actions")).toBeHidden();
  await expect(page.locator(".admission-pass")).toBeVisible();
  await expect(page.locator(".stub-cover")).toBeHidden();
  await expect(page.locator(".pass-stub svg")).toBeVisible();
  await expect(button(page, "Replay reveal")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(heading(guest, "Welcome back")).toBeVisible();
  await guest.close();
  await link(page, "Dashboard").click();
  await expect(page.locator(".statistics strong").first()).toHaveText("1");
  await capture(page, "dashboard");
  await page.getByText("View ticket").click();
  await expect(page.locator(".revealing")).toHaveCount(0);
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
  await expect(page.locator(".ticket-hinge")).toHaveCSS(
    "animation-name",
    "open-stub",
  );
  await expect(page.locator(".ticket-hinge")).toHaveCSS("--fold", /rotateX/);
  await capture(page, "pass-mobile");
  await checkTicketInk(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".ticket-hinge")).toHaveCSS(
    "animation-name",
    "none",
  );
  await expect(page.locator(".pass-stub svg")).toBeVisible();
  await expect(button(page, "Replay reveal")).toBeHidden();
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
