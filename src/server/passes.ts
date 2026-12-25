import { createHash, createHmac, sign } from "node:crypto";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { query } from "./database";
import sharp from "sharp";
const env = process.env;
const run = promisify(execFile);
type Pass = {
  id: string;
  owner: string;
  company: string;
  balance: number;
  revoked: boolean;
  reward: string;
  unit: string;
};
export async function passFor(id: string) {
  return (
    await query<Pass>(
      `SELECT c.id,c.owner,a.company,CASE WHEN l.rules->>'unit'='stamps' THEN p.stamps ELSE c.points END balance,l.rules->>'unit' AS unit,c.revoked OR h.owner IS NOT NULL AS revoked,coalesce((SELECT label FROM "Benefit" WHERE card=c.id AND used IS NULL AND expires>now() ORDER BY expires LIMIT 1),'—') reward FROM "Card" c JOIN "Pass" p ON c.id=p.card JOIN "Account" a ON a.id=c.owner JOIN "Club" l ON l.owner=c.owner LEFT JOIN "ClubHold" h ON h.owner=c.owner WHERE c.id=$1`,
      [id],
    )
  )[0];
}
export function auth(id: string) {
  if (!env.APPLE_PASS_SECRET || env.APPLE_PASS_SECRET.length < 32)
    throw Error();
  return createHmac("sha256", env.APPLE_PASS_SECRET).update(id).digest("hex");
}
export async function apple(p: Pass) {
  if (
    !env.APPLE_PASS_ID ||
    !env.APPLE_TEAM_ID ||
    !env.APPLE_CERT ||
    !env.APPLE_WWDR ||
    !env.APPLE_KEY ||
    !env.STUDIO_ORIGIN?.startsWith("https://")
  )
    throw Error();
  const dir = await mkdtemp(".local/pass-");
  try {
    const files: Record<string, Buffer> = {
      "pass.json": Buffer.from(
        JSON.stringify({
          formatVersion: 1,
          serialNumber: p.id,
          passTypeIdentifier: env.APPLE_PASS_ID,
          teamIdentifier: env.APPLE_TEAM_ID,
          organizationName: p.company,
          description: p.company,
          logoText: p.company,
          voided: p.revoked,
          webServiceURL: env.STUDIO_ORIGIN + "/api/studio/wallet",
          authenticationToken: auth(p.id),
          barcodes: [
            {
              format: "PKBarcodeFormatQR",
              message: "offclassic:card:" + p.id,
              messageEncoding: "iso-8859-1",
            },
          ],
          storeCard: {
            primaryFields: [
              {
                key: "balance",
                label: p.unit,
                value: p.balance,
                changeMessage: "%@",
              },
            ],
            secondaryFields: [
              { key: "reward", label: "Bonus", value: p.reward },
            ],
          },
        }),
      ),
    };
    for (const n of [1, 2, 3])
      files["icon" + (n === 1 ? "" : "@" + n + "x") + ".png"] = await sharp(
        "public/oc-192.png",
      )
        .resize(n * 29)
        .png()
        .toBuffer();
    const manifest: Record<string, string> = {};
    for (const [key, value] of Object.entries(files)) {
      manifest[key] = createHash("sha1").update(value).digest("hex");
      await writeFile(dir + "/" + key, value);
    }
    await writeFile(dir + "/manifest.json", JSON.stringify(manifest));
    await run(
      "openssl",
      [
        "smime",
        "-binary",
        "-sign",
        "-signer",
        env.APPLE_CERT,
        "-inkey",
        env.APPLE_KEY,
        "-passin",
        "env:APPLE_KEY_PASSWORD",
        "-certfile",
        env.APPLE_WWDR,
        "-in",
        dir + "/manifest.json",
        "-out",
        dir + "/signature",
        "-outform",
        "DER",
      ],
      {
        env: {
          NODE_ENV: process.env.NODE_ENV,
          PATH: env.PATH,
          APPLE_KEY_PASSWORD: env.APPLE_KEY_PASSWORD ?? "",
        },
        timeout: 5000,
      },
    );
    await run(
      "zip",
      ["-q", "pass.zip", ...Object.keys(files), "manifest.json", "signature"],
      { cwd: dir, timeout: 5000 },
    );
    return await readFile(dir + "/pass.zip");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const encode = (v: object) =>
  Buffer.from(JSON.stringify(v)).toString("base64url");
async function jwt(payload: object) {
  const data = encode({ alg: "RS256", typ: "JWT" }) + "." + encode(payload);
  return (
    data +
    "." +
    sign(
      "RSA-SHA256",
      Buffer.from(data),
      await readFile(env.GOOGLE_KEY_FILE!),
    ).toString("base64url")
  );
}
export async function google(p: Pass) {
  const iss = env.GOOGLE_SERVICE_EMAIL,
    issuer = env.GOOGLE_ISSUER_ID;
  if (!iss || !issuer || !env.STUDIO_ORIGIN?.startsWith("https://"))
    throw Error();
  const iat = Math.floor(Date.now() / 1000),
    exp = iat + 3600;
  const grant = await jwt({
    iss,
    iat,
    exp,
    scope: "https://www.googleapis.com/auth/wallet_object.issuer",
    aud: "https://oauth2.googleapis.com/token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: grant,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw Error();
  const { access_token } = await response.json();
  const classId = issuer + "." + p.owner,
    id = issuer + "." + p.id;
  const api = async (path: string, body: object, method = "POST") =>
    fetch("https://walletobjects.googleapis.com/walletobjects/v1/" + path, {
      method,
      headers: {
        Authorization: "Bearer " + access_token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
  if (!p.revoked) {
    const created = await api("loyaltyClass", {
      id: classId,
      issuerName: p.company,
      programName: p.company,
      reviewStatus: "UNDER_REVIEW",
      programLogo: { sourceUri: { uri: env.STUDIO_ORIGIN + "/oc-512.png" } },
    });
    if (!created.ok && created.status !== 409) throw Error();
  }
  const data = {
    state: p.revoked ? "INACTIVE" : "ACTIVE",
    loyaltyPoints: { label: p.unit, balance: { int: p.balance } },
    textModulesData: [{ id: "reward", header: "Bonus", body: p.reward }],
  };
  let result = await api("loyaltyObject/" + id, data, "PATCH");
  if (result.status === 404 && !p.revoked)
    result = await api("loyaltyObject", {
      ...data,
      id,
      classId,
      accountId: p.id,
      barcode: { type: "QR_CODE", value: "offclassic:card:" + p.id },
    });
  if (!result.ok) throw Error();
  if (p.revoked) return;
  return (
    "https://pay.google.com/gp/v/save/" +
    (await jwt({
      iss,
      iat,
      exp,
      aud: "google",
      typ: "savetowallet",
      origins: [new URL(env.STUDIO_ORIGIN).host],
      payload: { loyaltyObjects: [{ id }] },
    }))
  );
}

// Called by a trusted worker after commit, never inside a ledger transaction.
export async function syncPass(card: string, provider: string) {
  const pass = await passFor(card);
  if (!pass) throw Error("Unknown card");
  if (provider === "apple") {
    if (!env.APPLE_PASS_ID || !env.APPLE_CERT || !env.APPLE_KEY)
      throw Error("Apple disabled");
    const devices = await query<{ token: string }>(
      'SELECT DISTINCT token FROM "PassDevice" WHERE card=$1',
      [card],
    );
    if (devices.length) {
      const { connect } = await import("node:http2");
      const client = connect("https://api.push.apple.com", {
        cert: await readFile(env.APPLE_CERT),
        key: await readFile(env.APPLE_KEY),
        passphrase: env.APPLE_KEY_PASSWORD,
      });
      client.setTimeout(15000, () => client.destroy());
      client.on("error", () => client.destroy());
      try {
        for (const { token } of devices)
          await new Promise<void>((resolve, reject) => {
            const req = client.request({
              ":method": "POST",
              ":path": "/3/device/" + token,
              "apns-topic": env.APPLE_PASS_ID!,
              "apns-push-type": "background",
              "apns-priority": "5",
            });
            req.setTimeout(8000, () => req.destroy(Error("APNs timeout")));
            req
              .on("aborted", () => reject(Error("APNs aborted")))
              .on("error", reject)
              .on("response", (h) => {
                req.resume();
                if (h[":status"] === 200) resolve();
                else reject(Error("APNs rejected update"));
              });
            req.end("{}");
          });
      } finally {
        client.close();
      }
    }
  }
  if (provider === "google") await google(pass);
}
