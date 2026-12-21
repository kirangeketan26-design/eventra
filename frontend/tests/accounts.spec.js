import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const link = (page, name) => page.getByRole("link", { name, exact: true });
const password = "Starry-Autumn-1439!";
async function enter(page, email, secret = password) {
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(secret);
}

test("protected route, signup, profile, refresh, logout and login", async ({
  page,
  context,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/profile");
  await link(page, "Create account").click();
  await page.locator("#name").fill("Riya Shah");
  await enter(page, "riya@example.com", "12345678");
  await button(page, "Create account").click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.locator("#password").fill(password);
  await button(page, "Create account").click();
  await expect(page.getByText("Riya Shah")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/profile");
  await expect(other.getByText("Riya Shah")).toBeVisible();
  await button(page, "Edit name").click();
  await page.locator("#name").fill("Riya S");
  await button(page, "Save changes").click();
  await expect(other.getByText("Riya S")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Riya S")).toBeVisible();
  await button(page, "Sign out").click();
  await expect(button(other, "Sign in")).toBeVisible();
  await enter(page, "RIYA@example.com", "not correct");
  await button(page, "Sign in").click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await page.locator("#password").fill(password);
  await page.getByText("Remember me").click();
  await button(page, "Sign in").click();
  await expect(page.getByText("Riya S")).toBeVisible();
  const cookie = (await context.cookies()).find(
    (c) => c.name === "eventra_refresh",
  );
  expect(cookie.httpOnly).toBe(true);
  expect(cookie.expires).toBeGreaterThan(Date.now() / 1000);
  expect(errors).toEqual([]);
});

test("help, password visibility, keyboard, gallery and recovery", async ({
  page,
}) => {
  await page.goto("/login");
  await button(page, "Next image").click();
  await expect(page.getByText("every step.")).toBeVisible();
  await button(page, "Previous image").click();
  await button(page, "Need help?").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Show password").click();
  await expect(page.locator("#password")).toHaveAttribute("type", "text");
  await link(page, "Forgot password?").click();
  await page.locator("#email").fill("reset@example.com");
  await button(page, "Send reset link").click();
  await expect(page.getByText("Check your inbox")).toBeVisible();
  await page.goto(process.env.RESET_PATH);
  await page.locator("#password").fill(password);
  await button(page, "Update password").click();
  await enter(page, "reset@example.com");
  await button(page, "Sign in").click();
  await expect(page.getByText("Alex")).toBeVisible();
});

test("mobile layout, reduced motion and offline recovery", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 360, height: 740 });
  await page.route("**/auth/bootstrap/", (route) => route.abort(), {
    times: 1,
  });
  await page.goto("/login");
  await button(page, "Try again").click();
  await link(page, "Create account").click();
  await expect(page.locator("#name")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
  await page.locator("#name").fill("Mobile User");
  await enter(page, "mobile@example.com");
  await button(page, "Create account").click();
  await expect(page.getByText("Mobile User")).toBeVisible();
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
});
