import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "chrome",
  args: ["--disable-dev-shm-usage"],
});
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const routes = [
    ...readFileSync(".next/server/app/sitemap.xml.body", "utf8").matchAll(
      /<loc>([^<]+)<\/loc>/g,
    ),
  ].map((m) => new URL(m[1]).pathname);
  assert.equal(routes.length, 70);
  routes.push("/cart", "/account", "/en/cart", "/en/account");
  await page.route("**/*", async (route) => {
    const path = decodeURI(new URL(route.request().url()).pathname);
    if (path === "/api/studio") return route.fulfill({ status: 503, json: {} });
    if (path === "/icon.svg")
      return route.fulfill({ path: "src/app/icon.svg" });
    const file = routes.includes(path)
      ? ".next/server/app/" + (path === "/" ? "index" : path.slice(1)) + ".html"
      : path.startsWith("/_next/static/")
        ? path.replace("/_next/", ".next/")
        : "public" + path;
    await route.fulfill({ path: file });
  });
  mkdirSync(".next/visual", { recursive: true });
  for (const width of [1440, 390, 768, 320, 1024]) {
    await page.setViewportSize({ width, height: width === 1440 ? 950 : 844 });
    for (const route of routes) {
      await page.goto("http://localhost" + route);
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          Array.from(document.images, (image) => image.decode()),
        );
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) errors.push([width, route, overflow]);
      if (route.endsWith("quote")) await page.locator("select").waitFor();
      if (
        [
          "/",
          "/en",
          "/wear",
          "/catalogue",
          "/quote",
          "/product/wear0",
        ].includes(route)
      ) {
        await page.screenshot({
          path: ".next/visual/" + width + (route.slice(1) || "home") + ".png",
        });
      }
    }
    console.log(width, errors);
  }
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("http://localhost/");
  await page.locator(".motto").scrollIntoViewIfNeeded();
  await page.waitForSelector(".motto.visible-words");
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect.getTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  await page.screenshot({ path: ".next/visual/motto.png" });
  await page.goto("http://localhost/en/quote?item=wear0");
  await page.waitForSelector("select");
  assert.equal(await page.locator("select").inputValue(), "Wear — Hoodies");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
