import { test, expect } from "@playwright/test";
import { nextCharge } from "./src/billing.js";
test("renovaciones", () => {
  const s = { day: 31, cycle: "monthly" };
  expect(nextCharge(s, new Date(2027, 1, 2))).toEqual(new Date(2027, 1, 28));
  expect(nextCharge(s, new Date(2027, 11, 31, 19))).toEqual(
    new Date(2027, 11, 31),
  );
  expect(
    nextCharge({ ...s, month: 1, cycle: "annual" }, new Date(2027, 2, 1)),
  ).toEqual(new Date(2028, 1, 29));
});
test("pantallas y controles táctiles", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#total")).toHaveText("$837");
  for (const width of [390, 320, 430, 1024]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
    await page.screenshot({
      path: "test-results/home-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 360, height: 720 });
  await expect(page.locator("#add")).toHaveCount(0);
  await page.getByRole("button", { name: /Netflix/ }).tap();
  await page.fill("[name=service]", "Música");
  await page.fill("[name=group]", "Audio");
  await page.fill("[name=price]", "1200");
  await page.selectOption("[name=cycle]", "annual");
  await page.selectOption("[name=month]", "1");
  await page.fill("[name=day]", "29");
  await page.tap("form .primary");
  await expect(page.locator("#total")).toHaveText("$599");
  await page.reload();
  await page.selectOption("#category", "Audio");
  await expect(page.locator("#list button")).toHaveCount(1);
  await page.tap("#list button");
  await page.tap("[name=cancelled]");
  await page.tap("form .primary");
  await expect(page.locator("#total")).toHaveText("$499");
  await page.tap("summary");
  await page.locator("#cancelled button").filter({ hasText: "Música" }).tap();
  await page.tap("[name=cancelled]");
  await page.tap("form .primary");
  await page.tap('a[href="#gastos"]');
  await expect(page.locator("#chart")).toContainText("$100");
});
test("almacenamiento bloqueado", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw Error();
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator("#warning")).toBeVisible();
  await expect(page.locator("#total")).toHaveText("$837");
  await page.tap("#next");
  await expect(page.locator("dialog")).toBeHidden();
  await expect(page.locator("#next")).toHaveJSProperty("tabIndex", -1);
  await page.locator("#list button").first().tap();
  await page.tap("form .primary");
  await expect(page.locator("#error")).toBeVisible();
});
test("última suscripción cancelada", async ({ page }) => {
  await page.goto("/");
  for (let i = 0; i < 3; i++) {
    await page.locator("#list button").first().tap();
    await page.tap("[name=cancelled]");
    await page.tap("form .primary");
  }
  await expect(page.locator("#next")).toBeHidden();
  await expect(page.locator("#total")).toHaveText("$0");
  await expect(page.locator("#list")).toContainText("No tienes");
});

test("corrige fechas anteriores y respeta ediciones posteriores", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => {
    const base = { cycle: "monthly", group: "Streaming", price: 199 };
    localStorage.setItem(
      "sub-track.v1",
      JSON.stringify([
        { ...base, service: "Netflix", day: 29 },
        { ...base, service: "Disney+", day: 15, cancelled: true },
      ]),
    );
  });
  await page.reload();
  await page.getByRole("button", { name: /Netflix/ }).tap();
  await expect(page.locator("[name=day]")).toHaveValue("15");
  await page.fill("[name=day]", "17");
  await page.tap("form .primary");
  await page.reload();
  await page.getByRole("button", { name: /Netflix/ }).tap();
  await expect(page.locator("[name=day]")).toHaveValue("17");
  await page.tap("#close");
  await page.getByRole("button", { name: /Disney/ }).tap();
  await expect(page.locator("[name=day]")).toHaveValue("19");
  await expect(page.locator("[name=price]")).toHaveValue("350");
  await expect(page.locator("#total")).toHaveText("$688");
  await page.tap("[name=cancelled]");
  await page.tap("form .primary");
  await page.reload();
  await expect(page.locator("#total")).toHaveText("$338");
});

test("actualiza Netflix sin cambiar el día guardado", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem(
      "sub-track.v2",
      JSON.stringify([
        {
          service: "Netflix",
          price: 299,
          cycle: "monthly",
          group: "Streaming",
          day: 16,
        },
      ]),
    );
  });
  await page.reload();
  await expect(page.locator("#total")).toHaveText("$338");
  await page.tap("#list button");
  await expect(page.locator("[name=day]")).toHaveValue("16");
});

test("animación según el próximo cobro", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2027, 0, 15, 12));
  await page.goto("/");
  const colors = new Set();
  for (const [day, brand, price] of [
    [15, "netflix", "$338"],
    [19, "disney", "$350"],
    [30, "youtube", "$149"],
  ]) {
    await page.clock.setFixedTime(new Date(2027, 0, day, 12));
    await page.reload();
    await expect(page.locator("#charge")).toHaveText(price);
    colors.add(
      await page
        .locator(".hero")
        .evaluate((e) => getComputedStyle(e).backgroundImage),
    );
    await expect(page.locator(".signature:visible > :first-child")).toHaveCSS(
      "animation-iteration-count",
      "infinite",
    );
    await expect(page.locator(".signature:visible")).toHaveClass(
      new RegExp(brand),
    );
    await page.locator(".hero").screenshot({
      path: "test-results/" + brand + ".png",
      animations: "disabled",
    });
  }
  expect(colors.size).toBe(3);
  await page.tap("#motion");
  await expect(page.locator(".youtube rect").first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".youtube rect").first()).toHaveCSS(
    "animation-name",
    "none",
  );
});
