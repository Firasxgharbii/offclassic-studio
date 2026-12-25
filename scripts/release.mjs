import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = "http://127.0.0.1:35496";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "35496",
  ],
  {
    env: {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      NODE_ENV: "production",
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
    viewport: { width: 1376, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  function safe(p) {
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    return p.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(origin + "/")
        ? r.continue()
        : r.abort(),
    );
  }
  await safe(page);
  const fill = (key, value) => page.locator('[name="' + key + '"]').fill(value);
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await page.goto(origin + "/en/account");
  await click("Create a business account");
  await fill("company", "Release QA");
  await fill("email", randomUUID() + "@example.invalid");
  await fill("password", randomUUID());
  await click("Create account");
  await page.getByText("Sign out").waitFor();
  await page
    .getByRole("link", { name: /Loyalty Studio/ })
    .first()
    .click();
  await page.locator(".bar select").waitFor();
  console.log("HTTP registration and studio navigation OK");
  await page.locator('[data-tab="2"]').click();
  await page.getByRole("searchbox").fill("Maison");
  await page.locator(".collection button").first().click();
  await page.getByText(/Duplicate and edit/).click();
  await page.getByText(/Save · account/).click();
  await page.getByText("Revision saved").waitFor();
  await page.locator(".trigger").click();
  await page.locator('[data-tab="5"]').click();
  await fill("branch", "QA");
  await fill("reward", "QA benefit");
  await fill("threshold", "2");
  await page.locator(".club form button").click();
  await page.locator(".poster svg").waitFor();
  const url = await page.locator(".poster a").getAttribute("href");
  assert.ok(url.startsWith(origin + "/en/loyalty-studio?club="));
  const client = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 812 },
  });
  await safe(client);
  await client.goto(url);
  await client.locator('[name="label"]').fill("Member QA");
  await client.locator(".public form button").tap();
  await client.locator(".public svg[role=img]").waitFor();
  const card = await client.locator(".public code").last().innerText();
  assert.ok(
    (await client.context().cookies()).some(
      (c) => c.name.startsWith("oc-") && c.httpOnly && c.path === "/api/studio",
    ),
  );
  await page.locator('[data-tab="7"]').click();
  const code = page.locator('[name="card"]');
  await code.fill("offclassic:card:" + card);
  await code.press("Enter");
  await page.locator('[name="action"]').waitFor();
  await code.fill(randomUUID());
  assert.equal(await page.locator('[name="action"]').count(), 0);
  await code.fill(card);
  await code.press("Enter");
  await fill("amount", "2");
  await page.locator(".club form .dark").click();
  await page.locator('[name="action"]').waitFor({ state: "hidden" });
  await client.reload();
  await client
    .locator(".row:has(time)")
    .filter({ hasText: "QA benefit" })
    .waitFor();
  await client.screenshot({
    path: "loyalty-captures/v5-benefit.png",
    fullPage: true,
  });
  await code.press("Enter");
  await page.locator('[name="action"]').selectOption("redeem");
  await page.locator(".club form .dark").click();
  await page.locator('[name="action"]').waitFor({ state: "hidden" });
  await client.reload();
  await client.getByText("No benefits available.").waitFor();
  assert.equal(
    await client.getByText("QA benefit", { exact: true }).count(),
    1,
  );
  await page.locator('[data-tab="9"]').click();
  await page.locator(".metrics").waitFor();
  await page.screenshot({
    path: "loyalty-captures/v5-statistics.png",
    fullPage: true,
  });
  const report = await (
    await page.request.get(origin + "/api/studio?loyalty=")
  ).json();
  assert.equal(Number(report.metrics.credited), 2);
  assert.deepEqual(errors, []);
  console.log(
    "Separate HTTP sessions, QR value, stale selection, earn, benefit, redemption, history and metrics OK",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
