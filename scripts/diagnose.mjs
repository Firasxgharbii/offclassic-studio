// Offline only. Never log values, file paths or exception messages.
import { X509Certificate, createPrivateKey } from "node:crypto";
import { readFileSync, statSync, accessSync, constants } from "node:fs";
import { isAbsolute, join } from "node:path";
import { pathToFileURL } from "node:url";
export function diagnose(env) {
  const results = [];
  function check(service, code, fn) {
    let ok = false;
    try {
      ok = !!fn();
    } catch {}
    results.push({ service, code, ok });
  }
  function key(file, passphrase) {
    if (
      !file ||
      !isAbsolute(file) ||
      !statSync(file).isFile() ||
      statSync(file).mode & 0o007
    )
      throw Error();
    return createPrivateKey({ key: readFileSync(file), passphrase });
  }
  function cert(file) {
    if (!file || !isAbsolute(file)) throw Error();
    const x = new X509Certificate(readFileSync(file));
    if (
      Date.parse(x.validFrom) > Date.now() ||
      Date.parse(x.validTo) <= Date.now()
    )
      throw Error();
    return x;
  }
  check("common", "HTTPS_ORIGIN", () => {
    const u = new URL(env.STUDIO_ORIGIN);
    return u.protocol === "https:" && u.origin === env.STUDIO_ORIGIN;
  });
  check(
    "apple",
    "IDENTIFIERS",
    () =>
      /^pass\.[a-z0-9.-]+$/i.test(env.APPLE_PASS_ID || "") &&
      /^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID || ""),
  );
  check("apple", "TOKEN_SECRET", () => env.APPLE_PASS_SECRET?.length >= 32);
  check("apple", "CERT_IDENTITY_AND_VALIDITY", () => {
    const x = cert(env.APPLE_CERT);
    const subject = x.subject.split("\n");
    return (
      subject.includes("UID=" + env.APPLE_PASS_ID) &&
      subject.includes("OU=" + env.APPLE_TEAM_ID)
    );
  });
  check("apple", "ISSUER_SIGNATURE", () => {
    const ca = cert(env.APPLE_WWDR);
    return ca.ca && cert(env.APPLE_CERT).verify(ca.publicKey);
  });
  check("apple", "PRIVATE_KEY_PAIR", () =>
    cert(env.APPLE_CERT).checkPrivateKey(
      key(env.APPLE_KEY, env.APPLE_KEY_PASSWORD),
    ),
  );
  for (const binary of ["openssl", "zip"])
    check("apple", binary.toUpperCase(), () =>
      env.PATH?.split(":").some((p) => {
        try {
          accessSync(join(p, binary), constants.X_OK);
          return true;
        } catch {
          return false;
        }
      }),
    );
  check("google", "ISSUER", () => /^\d+$/.test(env.GOOGLE_ISSUER_ID || ""));
  check("google", "SERVICE_ACCOUNT", () =>
    /^[^@\s]+@[^@\s]+\.gserviceaccount\.com$/.test(
      env.GOOGLE_SERVICE_EMAIL || "",
    ),
  );
  check("google", "RSA_KEY", () => {
    const k = key(env.GOOGLE_KEY_FILE);
    return (
      k.asymmetricKeyType === "rsa" &&
      k.asymmetricKeyDetails.modulusLength >= 2048
    );
  });
  check("stripe", "SANDBOX_KEY", () =>
    /^sk_test_\S{12,}$/.test(env.STRIPE_SECRET_KEY || ""),
  );
  check("stripe", "WEBHOOK_SIGNATURE_KEY", () =>
    /^whsec_\S{12,}$/.test(env.STRIPE_TEST_WEBHOOK || ""),
  );
  if (env.STRIPE_TEST_MONTHLY || env.STRIPE_TEST_ANNUAL)
    check("stripe", "LEGACY_PRICES", () =>
      [env.STRIPE_TEST_MONTHLY, env.STRIPE_TEST_ANNUAL].every((v) =>
        /^price_\w+$/.test(v),
      ),
    );
  check(
    "stripe",
    "TRIAL_RANGE",
    () =>
      /^\d+$/.test(env.STRIPE_TRIAL_DAYS || "0") &&
      Number(env.STRIPE_TRIAL_DAYS || 0) <= 730,
  );
  return results;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const service = process.argv[2];
  if (service && !["apple", "google", "stripe"].includes(service)) {
    console.error("apple | google | stripe");
    process.exitCode = 2;
  } else {
    const checks = diagnose(process.env).filter(
      (x) => !service || x.service === service || x.service === "common",
    );
    console.log(
      JSON.stringify(
        { offline: true, providerVerified: false, checks },
        null,
        2,
      ),
    );
    if (checks.some((x) => !x.ok)) process.exitCode = 1;
  }
}
