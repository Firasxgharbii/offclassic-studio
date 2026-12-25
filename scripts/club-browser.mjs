import { chromium, devices } from "playwright";
import { createJiti } from "jiti";
import { NextRequest } from "next/server.js";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
delete process.env.DATABASE_URL;
process.env.STUDIO_LOCAL = process.env.STUDIO_TEST = "1";
const root = (process.env.STUDIO_ORIGIN = "http://localhost");
const j = createJiti(import.meta.url, {
  alias: { "@": process.cwd() + "/src" },
  fsCache: false,
});
const { GET, POST } = await j.import("../src/app/api/studio/route.ts");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    serviceWorkers: "block",
    hasTouch: true,
    viewport: { width: 1440, height: 960 },
  });
  p.setDefaultTimeout(7000);
  p.on("dialog", (d) => d.accept());
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  let cookie = "";
  async function call(url, body) {
    const r = await (body ? POST : GET)(
      new NextRequest(url, {
        method: body ? "POST" : "GET",
        headers: { origin: root, cookie, "Content-Type": "application/json" },
        body,
      }),
    );
    if (r.cookies.getAll().length)
      cookie = r.cookies
        .getAll()
        .map((x) => x.name + "=" + x.value)
        .join("; ");
    return r;
  }
  assert.equal(
    (
      await call(
        root + "/api/studio",
        JSON.stringify({
          action: "register",
          company: "QA",
          email: randomUUID() + "@example.invalid",
          password: randomUUID(),
        }),
      )
    ).status,
    200,
  );
  const intercept = async (route) => {
    const url = route.request().url(),
      path = new URL(url).pathname;
    if (path === "/api/studio") {
      const res = await call(url, route.request().postData() ?? undefined);
      return route.fulfill({ status: res.status, json: await res.json() });
    }
    return route.fulfill({
      path: path.startsWith("/_next/")
        ? path.replace("/_next/", ".next/")
        : path === "/icon.svg"
          ? "src/app/icon.svg"
          : path.startsWith("/oc-")
            ? "public" + path
            : ".next/server/app" + path + ".html",
    });
  };
  await p.route("**/*", intercept);
  const merchant = cookie;
  const owner = (await (await call(root + "/api/studio")).json()).user.id;
  await call(
    root + "/api/studio",
    JSON.stringify({
      action: "register",
      company: "QA Admin",
      email: randomUUID() + "@example.invalid",
      password: randomUUID(),
    }),
  );
  const rootCookie = cookie;
  const admin = (await (await call(root + "/api/studio")).json()).user.id;
  const { query } = await j.import("../src/server/database.ts");
  await query('UPDATE "Account" SET role=$1 WHERE id=$2', ["admin", admin]);
  async function send(body) {
    const res = await call(root + "/api/studio", JSON.stringify(body));
    assert.equal(res.status, 200);
    return res.json();
  }
  await send({
    control: "tier",
    tier: "QA",
    config: {
      monthly: 100,
      annual: 1000,
      currency: "CAD",
      trial: 7,
      limits: { clients: 5, cards: 5, branches: 2, staff: 2, campaigns: 1 },
    },
  });
  await send({ control: "assign", owner, tier: "QA", trial: 7 });
  cookie = merchant;
  await p.goto(root + "/loyalty-studio");
  await p.locator(".bar select").waitFor();
  await p.locator('[data-tab="11"]').click();
  await p.locator(".club select").first().selectOption("QA");
  await p.locator('[data-tab="1"]').click();
  await p
    .locator(".desk .panel")
    .first()
    .getByText("+ Texte", { exact: true })
    .click();
  await p.locator("fieldset input").first().fill("QA");
  await p.getByText(/Enregistrer · compte/).click();
  await p.getByText("Révision enregistrée").waitFor();
  await p.locator(".trigger").click();
  await p.locator('[data-tab="5"]').click();
  await p.locator("[name=branch]").fill("QA");
  await p.locator("[name=reward]").fill("QA");
  await p.locator("[name=threshold]").fill("1");
  await p.locator(".club form button").click();
  await p.locator(".poster svg").waitFor();
  await p.screenshot({
    path: "loyalty-captures/v4-publish.png",
    fullPage: true,
  });
  await p.pdf({ path: "loyalty-captures/v4-poster.pdf", format: "A4" });
  const url = await p.locator(".poster a").getAttribute("href");
  cookie = "";
  await p.goto(url);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator("[name=label]").fill("QA");
  await p.locator(".public form button").tap();
  await p.locator(".public svg[role=img]").waitFor();
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: 844 });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      0,
    );
    if (width === 390)
      await p.screenshot({
        path: "loyalty-captures/v4-member.png",
        fullPage: true,
      });
  }
  const card = await p.locator(".public code").last().innerText();
  const customer = cookie;
  for (const profile of ["iPhone 13", "Pixel 7"]) {
    const device = await browser.newPage({
      ...devices[profile],
      serviceWorkers: "block",
    });
    await device.route("**/*", intercept);
    await device.goto(url);
    await device.locator(".public svg[role=img]").waitFor({ timeout: 7000 });
    assert.equal(
      await device.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      0,
    );
    await device.screenshot({
      path: "loyalty-captures/v4-" + profile.replace(" ", "") + ".png",
      fullPage: true,
    });
    await device.setViewportSize({
      width: devices[profile].viewport.height,
      height: devices[profile].viewport.width,
    });
    assert.equal(
      await device.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      0,
    );
    await device.close();
  }
  await p.route(
    "**/api/studio",
    (route) => route.abort("internetdisconnected"),
    { times: 1 },
  );
  await p.locator(".public button").last().tap();
  await p
    .locator(".public [role=status]")
    .filter({ hasText: "indisponible" })
    .waitFor();
  cookie = merchant;
  await p.goto(root + "/loyalty-studio");
  await p.locator(".bar select").waitFor();
  await p.locator('[data-tab="7"]').click();
  await p.locator("[name=card]").fill(card);
  await p.locator(".club form button").first().click();
  await p.locator(".club form .dark").click();
  await p
    .locator(".club [role=status]")
    .getByText("Enregistré")
    .or(p.getByText("Enregistré", { exact: true }))
    .first()
    .waitFor();
  cookie = customer;
  assert.equal(
    (
      await send({
        op: "view",
        publicId: new URL(url).searchParams.get("club"),
      })
    ).benefits.length,
    1,
  );
  cookie = merchant;
  await p.locator(".club form button").first().click();
  await p.locator("[name=action]").selectOption("redeem");
  await p.locator(".club form .dark").click();
  await p.locator("[name=action]").waitFor({ state: "hidden" });
  assert.equal(
    Number(
      (await (await call(root + "/api/studio?loyalty=")).json()).metrics
        .credited,
    ),
    1,
  );
  cookie = customer;
  assert.equal(
    (
      await send({
        op: "view",
        publicId: new URL(url).searchParams.get("club"),
      })
    ).benefits.length,
    0,
  );
  cookie = rootCookie;
  await p.goto(root + "/loyalty-admin");
  await p.locator(".console .metrics").waitFor();
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
    await p
      .locator(".console section>div select")
      .first()
      .selectOption(String(i));
    await p.locator(".console .metrics").waitFor();
    for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: 920 });
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
        0,
        "tab " + i + " at " + width,
      );
      if ([390, 1440].includes(width) && [0, 6, 7, 8].includes(i))
        await p.screenshot({
          path: "loyalty-captures/v4-admin-" + i + "-" + width + ".png",
          fullPage: true,
        });
    }
  }
  assert.deepEqual(errors, []);
  console.log("OK");
} finally {
  await browser.close();
}
