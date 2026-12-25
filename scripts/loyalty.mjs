import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("loyalty-captures", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ reducedMotion: "reduce" });
  p.setDefaultTimeout(5000);
  const errors = [];
  let signed = false;
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path === "/api/studio")
      return r.request().method() === "POST"
        ? r.fulfill({ status: 409, json: {} })
        : r.fulfill({
            json: signed
              ? {
                  owner: "test",
                  role: "owner",
                  teams: [{ owner: "test", company: "QA", role: "owner" }],
                  cards: [{ id: "test", label: "QA", points: 0 }],
                  versions: [],
                  activity: [],
                  metrics: { active: 0, repeat: 0, credited: 0, debits: 0 },
                  stats: { total: 1, balance: 0 },
                  trend: [],
                }
              : {},
          });
    if (path.startsWith("/oc-") || path === "/loyalty-worker.js")
      return r.fulfill({ path: "public" + path });
    return r.fulfill({
      path: path.startsWith("/_next/")
        ? path.replace("/_next/", ".next/")
        : path === "/icon.svg"
          ? "src/app/icon.svg"
          : ".next/server/app" + path + ".html",
    });
  });
  for (const en of [true, false]) {
    await p.setViewportSize({ width: en ? 1280 : 390, height: 850 });
    await p.goto("http://localhost" + (en ? "/en" : "") + "/loyalty-studio");
    await p.waitForLoadState("networkidle");
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await click(en ? "Create a card" : "Créer une carte");
    if (!en) await click("Éléments");
    await click(en ? "+ Text" : "+ Texte");
    await p.locator("fieldset input").first().fill("OC");
    await click(en ? "Duplicate" : "Dupliquer");
    await click(en ? "Undo" : "Annuler");
    await click(en ? "Redo" : "Rétablir");
    await click(en ? "Save · device" : "Enregistrer · local");
    await click(en ? "Blank card" : "Page blanche");
    await click(en ? "Restore" : "Restaurer");
    await p.getByText("2 — OC").waitFor();
    await Promise.all([p.waitForEvent("download"), click("PNG")]);
    await click(en ? "Preview" : "Aperçu");
    await p.locator(".phone").waitFor();
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
    );
  }
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: width < 700 ? 844 : 980 });
    await p.goto("http://localhost/loyalty-studio");
    await p.waitForLoadState("networkidle");
    for (let tab = 0; tab < 13; tab++) {
      if (!(await p.locator("aside").isVisible()))
        await p.locator(".trigger").click();
      await p.locator('[data-tab="' + tab + '"]').click();
      if (tab === 1) await p.locator("canvas.upper-canvas").waitFor();
      else await p.locator("section").waitFor();
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 0) errors.push({ width, tab, overflow });
      if (width === 390 || width === 1440)
        await p.screenshot({
          path: "loyalty-captures/" + width + "-" + tab + ".png",
          fullPage: true,
        });
    }
    console.log(width);
  }
  signed = true;
  await p.goto("http://localhost/en/loyalty-studio");
  await p.locator('[data-tab="3"]').click();
  await p.getByRole("button", { name: "QA ↗" }).click();
  await p.locator('[name="delta"]').fill("-5");
  await p.locator('[name="reason"]').fill("QA");
  p.once("dialog", (d) => d.accept());
  await p.getByRole("button", { name: "Review" }).click();
  await p.getByText(/Conflict/).waitFor();
  await p.keyboard.press("Escape");
  await p.locator('[data-tab="7"]').click();
  await p.getByLabel("QR", { exact: true }).fill("offclassic:card:test");
  await p.getByText("QA · 0 pts").waitFor();
  await p.locator('[data-tab="2"]').click();
  await p.getByRole("searchbox").fill("Escale");
  await p.locator(".collection button").first().click();
  await p.getByText("Duplicate and edit").click();
  await p.locator("canvas.upper-canvas").waitFor();
  assert.deepEqual(errors, []);
  console.log("OK");
} finally {
  await b.close();
}
