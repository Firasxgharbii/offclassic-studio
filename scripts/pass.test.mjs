import { createJiti } from "jiti";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
const j = createJiti(import.meta.url, {
  alias: { "@": process.cwd() + "/src" },
  fsCache: false,
});
test("30 editable templates + empty canvas per locale", async () => {
  const { names, templates, design } = await j.import(
    "../src/lib/loyalty/model.ts",
  );
  assert.equal(new Set(names).size, 30);
  for (const en of [false, true]) {
    const docs = templates(en);
    assert.equal(docs.length, 31);
    assert.equal(docs[30].layers.length, 0);
    for (const doc of docs) design.parse(doc);
  }
});
test("offline CMS signature only — ephemeral test certificate, not Apple issuance", async () => {
  mkdirSync(".local", { recursive: true });
  const dir = mkdtempSync(".local/qa-");
  try {
    const key = dir + "/key.pem",
      cert = dir + "/cert.pem";
    const create = (pem, path) =>
      execFileSync(
        "openssl",
        [
          "req",
          "-new",
          "-x509",
          "-newkey",
          "rsa:2048",
          "-nodes",
          "-keyout",
          pem,
          "-out",
          path,
          "-days",
          "1",
          "-subj",
          "/CN=QA",
        ],
        { stdio: "ignore" },
      );
    create(key, cert);
    create(dir + "/ca.key", dir + "/ca.pem");
    Object.assign(process.env, {
      APPLE_PASS_ID: "pass.invalid",
      APPLE_TEAM_ID: "QA",
      APPLE_PASS_SECRET: randomUUID(),
      APPLE_CERT: cert,
      APPLE_KEY: key,
      APPLE_WWDR: dir + "/ca.pem",
      APPLE_KEY_PASSWORD: "",
      STUDIO_ORIGIN: "https://example.invalid",
    });
    const { apple } = await j.import("../src/server/passes.ts");
    const data = await apple({
      id: randomUUID(),
      owner: "qa",
      company: "QA",
      balance: 5,
      revoked: false,
      reward: "QA",
      unit: "points",
    });
    writeFileSync(dir + "/test.zip", data);
    execFileSync("unzip", ["-q", "test.zip"], { cwd: dir, stdio: "ignore" });
    execFileSync(
      "openssl",
      [
        "smime",
        "-verify",
        "-binary",
        "-inform",
        "DER",
        "-in",
        "signature",
        "-content",
        "manifest.json",
        "-noverify",
      ],
      { cwd: dir, stdio: "ignore" },
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
