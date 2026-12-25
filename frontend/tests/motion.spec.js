import { test, expect } from "@playwright/test";

test.use({ hasTouch: true });

for (const quiet of [false, true]) {
  test(
    "navigation and press feedback " +
      (quiet
        ? "respect reduced motion"
        : "animate on touch, keyboard and mouse"),
    async ({ page }) => {
      await page.emulateMedia({
        reducedMotion: quiet ? "reduce" : "no-preference",
      });
      await page.addInitScript(() => {
        window.effects = [];
        document.addEventListener("animationstart", (event) =>
          window.effects.push(event.animationName),
        );
        new MutationObserver((records) => {
          for (const record of records)
            for (const node of record.addedNodes) {
              if (node.classList?.contains("press-glint"))
                window.effects.push("glint");
            }
        }).observe(document, { childList: true, subtree: true });
      });
      const pulses = () =>
        page.evaluate(
          () => window.effects.filter((name) => name === "glint").length,
        );
      await page.goto("/");
      await page.getByRole("button", { name: "Next event" }).tap();
      await expect.poll(pulses).toBe(quiet ? 0 : 1);
      await page.getByRole("button", { name: "Previous event" }).press("Enter");
      await expect.poll(pulses).toBe(quiet ? 0 : 2);
      await page
        .getByRole("link", { name: "View event", exact: true })
        .first()
        .click();
      await expect(page.locator(".details .summary")).toBeVisible();
      await expect.poll(pulses).toBe(quiet ? 0 : 3);
      const pages = () =>
        page.evaluate(
          () => window.effects.filter((name) => name === "page-in").length,
        );
      await expect.poll(pages).toBe(quiet ? 0 : 1);
      await expect(page.locator(".press-glint")).toHaveCount(0);
    },
  );
}
