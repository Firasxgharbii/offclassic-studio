import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
const origin = "http://127.0.0.1:35492";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "35492",
  ],
  {
    env: {
      ...process.env,
      DATABASE_URL: "",
      STUDIO_ORIGIN: origin,
      STUDIO_LOCAL: "1",
      STUDIO_TEST: "1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
    stdio: "inherit",
  },
);
let browser;
try {
  for (let n = 0; n < 80; n++) {
    if (server.exitCode !== null) throw Error("server failed");
    if (
      await fetch(origin + "/")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (res) => {
    if (res.status() >= 400) console.log(res.status(), res.url());
  });
  await page.route("**/*", (route) =>
    route
      .request()
      .url()
      .startsWith(origin + "/")
      ? route.continue()
      : route.abort(),
  );
  const goto = (route) => page.goto(origin + route);
  const click = (text) => page.getByText(text, { exact: true }).first().click();
  const fill = (name, value) =>
    page.locator('[name="' + name + '"]').fill(value);
  const email = randomUUID() + "@example.invalid";
  const password = randomUUID();
  await goto("/en/account");
  await click("Create a business account");
  await fill("company", "Test");
  await fill("email", email);
  await fill("password", password);
  await click("Create account");
  await page.getByText("Sign out").waitFor();
  console.log("registered");
  await goto("/en/catalogue");
  await page.locator("input[type=search]").fill("hoodies");
  assert.equal(await page.locator(".listing").count(), 1);
  await page.locator(".listing h3").click();
  await page.locator("input[type=file]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: await sharp({
      create: { width: 60, height: 40, channels: 3, background: "#faf7ef" },
    })
      .png()
      .toBuffer(),
  });
  await page.locator("svg image").waitFor();
  await page.locator("input[type=range]").first().press("ArrowRight");
  await page.locator("select").last().selectOption("XL");
  await page.locator("input[type=number]").fill("10");
  await click("Save to account");
  await page.getByText("Design saved.").waitFor();
  await click("Add to cart ↗");
  await page.getByText(/XL × 10/).waitFor();
  await page.locator("main a.pill").click();
  await page.getByText(/XL × 10/).waitFor();
  await fill("company", "Test");
  await fill("contact", email);
  await fill("details", "Integration");
  await page.locator("[name=consent]").check();
  await click("Save request →");
  await page.getByText(/Request saved/).waitFor();
  console.log("configuration and quote saved");
  await goto("/account");
  await click("Soumissions");
  await page.getByText("Integration").waitFor();
  await click("Designs");
  await page.getByText(/XL × 10/).waitFor();
  await click("Fidélité");
  await fill("label", "A");
  await click("Créer la carte");
  await page.locator("[aria-label=QR] image").waitFor();
  await fill("delta", "50");
  await fill("reason", "A");
  await page.locator("form:has(input[name=delta]) button").click();
  await page.getByText(/A · 50 points/).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
  await click("Révoquer la carte");
  await click("Confirmer la révocation");
  await page.getByText("Carte révoquée").waitFor();
  await click("Déconnexion");
  await page.getByText("Connexion", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log("account history, card, QR, points and sign-out passed");
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
