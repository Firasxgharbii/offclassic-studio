"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Preview, type Workspace } from "./Studio";
import CercleExperience from "./CercleExperience";
import type { Design } from "@/lib/loyalty/model";
import { notice } from "../api";
type Rules = {
  unit: string;
  rate: number;
  threshold: number;
  days: number;
  reward: string;
  vip: number;
  birthday: string;
  referral: string;
};
type Benefits = { id: string; label: string; expires: string }[];
type Portal = {
  apple: boolean;
  google: boolean;
  company: string;
  rules: Rules;
  document: Design;
  member?: {
    id: string;
    label: string;
    points: number;
    stamps: number;
    lifetime: number;
    consent: boolean;
  };
  benefits: Benefits;
  events: {
    action: string;
    detail: { label?: string; delta?: number };
    created: string;
  }[];
  history: { delta: number; created: string }[];
};
type Desk = {
  plans: {
    id: string;
    config: {
      currency: string;
      monthly: number;
      annual: number;
      trial: number;
    };
  }[];
  contract?: { tier: string; state: string; until_at: string | null };
  billing: boolean;
  role: string;
  central: boolean;
  program?: { id: string; rules: Rules };
  branches: { name: string; id: string; operations: number }[];
  staff: { actor: string; company: string; role: string }[];
  events: {
    action: string;
    actor: string;
    branch: string;
    created: string;
    detail: { message?: string; count?: number };
  }[];
};
type Form = FormEvent<HTMLFormElement>;
async function api<T>(body: object): Promise<T> {
  const res = await fetch("/api/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}
function QR({ value }: { value: string }) {
  const [src, set] = useState("");
  useEffect(() => {
    let live = true;
    import("qrcode")
      .then((q) => q.toDataURL(value, { width: 500 }))
      .then((url) => {
        if (live) set(url);
      })
      .catch(() => {
        if (live) set("");
      });
    return () => {
      live = false;
    };
  }, [value]);
  return src ? (
    <svg role="img" aria-label="QR" width="240" viewBox="0 0 500 500">
      <image href={src} width="500" height="500" />
    </svg>
  ) : (
    <code>{value}</code>
  );
}
function unit(r: Rules, en: boolean, n = r.threshold) {
  if (n === 1 && r.unit !== "cashback")
    return r.unit === "points" ? "point" : en ? "stamp" : "tampon";
  return r.unit === "stamps"
    ? en
      ? "stamps"
      : "tampons"
    : r.unit === "cashback"
      ? en
        ? "credit (¢)"
        : "crédit (¢)"
      : "points";
}
export function PortalView({
  publicId,
  en,
}: {
  publicId: string;
  en: boolean;
}) {
  const [p, set] = useState<Portal>(),
    [error, msg] = useState(""),
    [busy, wait] = useState(false);
  const t = (a: string, b: string) => (en ? b : a);
  useEffect(() => {
    let live = true;
    api<Portal>({ op: "view", publicId })
      .then((v) => {
        if (live) set(v);
      })
      .catch(() => msg(en ? "Program unavailable" : "Programme indisponible"));
    return () => {
      live = false;
    };
  }, [en, publicId]);
  async function submit(data: object) {
    wait(true);
    msg("");
    try {
      await api({ ...data, publicId });
      set(await api({ op: "view", publicId }));
    } catch (err) {
      msg(notice(err, en));
    } finally {
      wait(false);
    }
  }
  if (!p)
    return (
      <section role="status">{error || t("Chargement…", "Loading…")}</section>
    );
  const m = p.member,
    r = p.rules;
  const cercle = /^(salon\s+)?barbe\s+blanche$/i.test(p.company.trim()) &&
    r.unit === "stamps" && r.threshold === 10 &&
    p.document.layers.some(l => l.kind === "text" && l.value === "Le Cercle");
  return (
    <main className="club public">
      <small>OffClassic / {t("Fidélité", "Loyalty")}</small>
      <h1>{p.company}</h1>
      {cercle ? (
        <>
          <CercleExperience front={p.document} stamps={m?.stamps ?? 0} en={en} />
          <a href="https://www.salonbarbeblanche.com/" target="_blank" rel="noopener noreferrer">
            {t("Réserver", "Book an appointment")}
          </a>
          {m && <button type="button" disabled={busy} onClick={async () => {
            wait(true);
            msg("");
            try { set(await api<Portal>({ op: "view", publicId })); }
            catch (err) { msg(notice(err, en)); }
            finally { wait(false); }
          }}>{t("Actualiser mes visites", "Refresh visits")}</button>}
        </>
      ) : <Preview doc={p.document} />}
      <p>
        {r.threshold} {unit(r, en)} · {r.reward} · {r.days} {t("jours", "days")}
        <br />
        VIP · {r.vip} {unit(r, en, r.vip)}{" "}
        {r.unit === "cashback" && " / " + r.rate + " %"}
      </p>
      {m ? (
        <>
          <div className="line">
            <h2>
              {m.label}
              {m.lifetime >= r.vip ? " · VIP" : ""}
            </h2>
            <strong>
              {r.unit === "stamps" ? m.stamps : m.points}{" "}
              {unit(r, en, r.unit === "stamps" ? m.stamps : m.points)}
            </strong>
          </div>
          <QR value={"offclassic:card:" + m.id} />
          <code>{m.id}</code>
          {p.apple && (
            <form method="post" action={"/api/studio/wallet/apple/" + publicId}>
              <button>Apple Wallet</button>
            </form>
          )}
          {p.google && (
            <form
              method="post"
              action={"/api/studio/wallet/google/" + publicId}
            >
              <button>Google Wallet</button>
            </form>
          )}
          <h2>{t("Avantages", "Benefits")}</h2>
          {!p.benefits.length && (
            <p>{t("Aucun avantage disponible.", "No benefits available.")}</p>
          )}
          {p.benefits.map((b) => (
            <div key={b.id} className="row">
              {b.label}
              <time>{b.expires.slice(0, 10)}</time>
            </div>
          ))}
          {r.referral && (
            <p>
              <a
                href={location.pathname + "?club=" + publicId + "&ref=" + m.id}
              >
                {t("Copier ce lien pour parrainer", "Copy this referral link")}{" "}
                · {r.referral}
              </a>
            </p>
          )}
          <button
            disabled={busy}
            onClick={() => submit({ op: "consent", consent: !m.consent })}
          >
            {m.consent
              ? t("Me désabonner des offres", "Unsubscribe from offers")
              : t(
                  "Recevoir les offres dans ma carte",
                  "Receive offers on my card",
                )}
          </button>
          <h2>{t("Historique", "History")}</h2>
          {p.events
            .filter(
              (e) =>
                e.action === "redeem" ||
                (e.detail.delta && r.unit === "stamps"),
            )
            .map((e, i) => (
              <div key={i} className="row">
                {e.created.slice(0, 10)}
                <b>{e.detail.label ?? "+" + e.detail.delta}</b>
              </div>
            ))}
          {p.history.map((e, i) => (
            <div key={i} className="row">
              {e.created.slice(0, 10)}
              <b>
                {e.delta > 0 ? "+" : ""}
                {e.delta}
              </b>
            </div>
          ))}
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            submit({
              op: "join",
              label: f.get("label"),
              consent: f.has("consent"),
              birthday: f.get("birthday") || "",
              referrer:
                new URLSearchParams(location.search).get("ref") || undefined,
            });
          }}
        >
          <label>
            {t("Prénom ou pseudonyme", "First name or alias")}
            <input name="label" required maxLength={60} />
          </label>
          {r.birthday && (
            <label>
              {t(
                "Anniversaire facultatif (MM-JJ)",
                "Optional birthday (MM-DD)",
              )}{" "}
              · {r.birthday}
              <input
                name="birthday"
                placeholder="04-23"
                pattern="[0-9]{2}-[0-9]{2}"
              />
            </label>
          )}
          <label>
            <input type="checkbox" name="consent" />
            {t(
              "Je souhaite recevoir les offres de ce commerce sur cette carte. Désabonnement en tout temps.",
              "Send me this business’s offers on this card. Unsubscribe anytime.",
            )}
          </label>
          <p>
            {t(
              "Accès sur ce navigateur pendant 180 jours grâce à un témoin privé. Évitez les appareils partagés. Retournez sur ce lien pour consulter la carte.",
              "A private cookie grants access on this browser for 180 days. Avoid shared devices. Revisit this link to view your card.",
            )}
          </p>
          <button disabled={busy} className="dark">
            {t("Obtenir ma carte", "Get my card")}
          </button>
        </form>
      )}
      <p role="status">{error}</p>
    </main>
  );
}
export function Club({
  space,
  en,
  tab,
  scan,
  refresh,
}: {
  space: Workspace;
  en: boolean;
  tab: number;
  scan?: { code: string };
  refresh?: () => void;
}) {
  const t = (a: string, b: string) => (en ? b : a);
  const owner = space.owner;
  const [tier, chooseTier] = useState("");
  const [desk, set] = useState<Desk>(),
    [error, msg] = useState(""),
    [token, invite] = useState(""),
    [busy, wait] = useState(false),
    [stamp, reload] = useState(0),
    [lookup, show] = useState<{
      card: { label: string; points: number; stamps: number };
      benefits: Benefits;
      scan?: { code: string };
      id: string;
    }>(),
    [accounts, list] = useState<
      { id: string; company: string; suspended: boolean; cards: number }[]
    >([]);
  useEffect(() => {
    let live = true;
    api<Desk>({ op: "desk", owner })
      .then((v) => {
        if (live) set(v);
      })
      .catch((e) => {
        if (live) msg(notice(e, en));
      });
    return () => {
      live = false;
    };
  }, [en, owner, stamp]);
  async function act(op: string, data: object = {}, confirm = false) {
    if (
      busy ||
      (confirm &&
        !window.confirm(
          t("Confirmer cette opération ?", "Confirm this operation?"),
        ))
    )
      return;
    wait(true);
    msg("");
    try {
      const result = await api<{
        accounts: typeof accounts;
        code: string;
        count?: number;
        card: NonNullable<typeof lookup>["card"];
        benefits: Benefits;
      }>({
        op,
        ...(["accept", "central"].includes(op) ? {} : { owner }),
        ...data,
      });
      if (op === "accept") {
        location.reload();
        return;
      }
      if (op === "central") list(result.accounts);
      else if (op === "lookup")
        show({ ...result, scan, id: String((data as { card: string }).card) });
      else {
        if (op === "hold") list([]);
        invite(result.code || "");
        show(undefined);
        reload((v) => v + 1);
        refresh?.();
        msg(
          t("Enregistré", "Saved") +
            (result.count !== undefined ? " · " + result.count : ""),
        );
      }
    } catch (err) {
      show(undefined);
      msg(notice(err, en));
    } finally {
      wait(false);
    }
  }
  if (!desk?.branches)
    return <p role="status">{error || t("Chargement…", "Loading…")}</p>;
  const lead = ["owner", "admin"].includes(desk.role),
    program = desk.program,
    r = program?.rules,
    url = location.origin + location.pathname + "?club=" + program?.id;
  function fields(e: Form) {
    e.preventDefault();
    return Object.fromEntries(new FormData(e.currentTarget));
  }
  return (
    <div className="club">
      {tab === 11 && desk.contract && (
        <p>
          {desk.contract.tier} · {desk.contract.state} ·{" "}
          {desk.contract.until_at?.slice(0, 10)}
        </p>
      )}
      {tab === 11 && desk.plans?.length > 0 && (
        <label>
          {t(
            "Forfait · mensuel / annuel en unités mineures · jours d’essai",
            "Plan · monthly / annual in minor units · trial days",
          )}
          <select value={tier} onChange={(e) => chooseTier(e.target.value)}>
            <option value="">—</option>
            {desk.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} · {p.config.currency} {p.config.monthly} /{" "}
                {p.config.annual} · {p.config.trial}
              </option>
            ))}
          </select>
        </label>
      )}
      {tab === 11 &&
        (desk.billing ? (
          <>
            <small>Stripe · Test</small>
            {["monthly", "annual", "portal"].map((mode, i) => (
              <button
                key={mode}
                disabled={
                  busy || (mode !== "portal" && desk.plans?.length > 0 && !tier)
                }
                onClick={async () => {
                  wait(true);
                  try {
                    const res = await fetch("/api/billing", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        mode,
                        tier: tier || undefined,
                        en,
                        request: crypto.randomUUID(),
                      }),
                    });
                    if (!res.ok) throw Error(String(res.status));
                    location.assign((await res.json()).url);
                  } catch (err) {
                    msg(notice(err, en));
                    wait(false);
                  }
                }}
              >
                {
                  [
                    t("Mensuel", "Monthly"),
                    t("Annuel", "Annual"),
                    t("Portail de test", "Test portal"),
                  ][i]
                }{" "}
                ↗
              </button>
            ))}
          </>
        ) : (
          <p>
            {t(
              "Stripe test non configuré ou accès propriétaire requis.",
              "Stripe test unavailable or owner access required.",
            )}
          </p>
        ))}
      {tab === 5 && (
        <>
          <p>
            {t(
              "Importez le logo et enregistrez la carte dans Design Studio. La publication utilise la dernière révision du compte. Le type de solde reste fixe après publication.",
              "Import your logo and save in Design Studio. Publishing uses the latest account revision. Balance type is fixed after publication.",
            )}
          </p>
          {program && (
            <article className="poster">
              <small>
                {space.teams.find((m) => m.owner === owner)?.company}
              </small>
              <h2>{t("Rejoignez le club", "Join the club")}</h2>
              <p>
                {r?.threshold} {unit(program.rules, en)} · {r?.reward}
              </p>
              <QR value={url} />
              <a href={url}>{url}</a>
              <button onClick={() => window.print()}>
                {t("Imprimer ou enregistrer en PDF", "Print or save PDF")}
              </button>
            </article>
          )}
          {lead && (
            <form
              onSubmit={(e) => {
                const f = fields(e);
                act(
                  "publish",
                  {
                    branch: f.branch,
                    rules: {
                      unit: f.unit,
                      reward: f.reward,
                      rate: Number(f.rate),
                      days: Number(f.days),
                      threshold: Number(f.threshold),
                      vip: Number(f.vip),
                      birthday: f.birthday,
                      referral: f.referral,
                    },
                  },
                  true,
                );
              }}
            >
              <label>
                {t("Établissement", "Location")}
                <input
                  required
                  name="branch"
                  defaultValue={desk.branches[0]?.name}
                />
              </label>
              <label>
                {t("Programme", "Program")}
                <select name="unit" defaultValue={r?.unit}>
                  <option value="points">Points</option>
                  <option value="stamps">{t("Tampons", "Stamps")}</option>
                  <option value="cashback">
                    {t("Crédit en cents", "Credit in cents")}
                  </option>
                </select>
              </label>
              {(
                [
                  [
                    "threshold",
                    t("Seuil récurrent", "Recurring threshold"),
                    10,
                    1000000,
                  ],
                  ["vip", "VIP", 100, 1000000],
                  ["days", t("Validité en jours", "Validity in days"), 30, 730],
                  ["rate", t("Remise (%)", "Cashback (%)"), 5, 100],
                ] as const
              ).map(([k, l, n, max]) => (
                <label key={k}>
                  {l}
                  <input
                    required
                    type="number"
                    name={k}
                    min={1}
                    max={max}
                    defaultValue={r?.[k] ?? n}
                  />
                </label>
              ))}
              {(["reward", "birthday", "referral"] as const).map((k, i) => (
                <label key={k}>
                  {
                    [
                      t("Récompense", "Reward"),
                      t("Anniversaire (facultatif)", "Birthday (optional)"),
                      t(
                        "Parrainage au premier achat (facultatif)",
                        "Referral on first purchase (optional)",
                      ),
                    ][i]
                  }
                  <input
                    name={k}
                    maxLength={80}
                    required={!i}
                    defaultValue={r?.[k]}
                  />
                </label>
              ))}
              <button disabled={busy || !space.latest} className="dark">
                {t("Publier le programme", "Publish program")}
              </button>
            </form>
          )}
        </>
      )}
      {tab === 10 && (
        <>
          {desk.branches.map((b) => (
            <div className="row" key={b.id}>
              {b.name}
              <b>
                {b.operations} {t("opérations", "transactions")}
              </b>
            </div>
          ))}
          {lead && (
            <form onSubmit={(e) => act("branch", fields(e))}>
              <label>
                {t("Nom du lieu", "Location name")}
                <input name="name" required />
              </label>
              <button disabled={busy}>+ {t("Ajouter", "Add")}</button>
            </form>
          )}
        </>
      )}
      {tab === 12 && (
        <>
          <form onSubmit={(e) => act("accept", fields(e), true)}>
            <label>
              {t("Code privé reçu", "Private invitation code")}
              <input name="code" required maxLength={64} />
            </label>
            <button>{t("Accepter", "Accept")}</button>
          </form>
          {desk.role === "owner" && (
            <form onSubmit={(e) => act("invite", fields(e), true)}>
              <select aria-label="Role" name="role">
                <option value="cashier">{t("Caissier", "Cashier")}</option>
                <option value="manager">{t("Gestionnaire", "Manager")}</option>
                <option value="admin">Admin</option>
              </select>
              <button>
                {t(
                  "Créer une invitation privée de 48 h",
                  "Create private 48-hour invitation",
                )}
              </button>
              {token && <code>{token}</code>}
            </form>
          )}
          {desk.staff.map((s) => (
            <div className="row" key={s.actor}>
              {s.company} · {s.role}
              {desk.role === "owner" && (
                <button onClick={() => act("remove", { actor: s.actor }, true)}>
                  {t("Retirer", "Remove")}
                </button>
              )}
            </div>
          ))}
          {desk.central && (
            <a href={en ? "/en/loyalty-admin" : "/loyalty-admin"}>
              Administration ↗
            </a>
          )}
          {accounts.map((a) => (
            <div className="row" key={a.id}>
              {a.company} · {a.cards}
              <button
                onClick={() =>
                  act("hold", { owner: a.id, suspended: !a.suspended }, true)
                }
              >
                {a.suspended
                  ? t("Réactiver", "Resume")
                  : t("Suspendre le club", "Suspend club")}
              </button>
            </div>
          ))}
        </>
      )}
      {tab === 7 && program && (
        <>
          <form
            id="scan-card"
            onSubmit={(e) => {
              e.preventDefault();
              show(undefined);
              act("lookup", {
                card: scan?.code.trim().replace(/^offclassic:card:/, ""),
              });
            }}
          >
            <button disabled={busy || !scan?.code.trim()}>
              {t("Vérifier la carte", "Look up card")}
            </button>
          </form>
          {lookup && lookup.scan === scan && (
            <form
              key={lookup.id}
              onSubmit={(e) => {
                const f = fields(e),
                  action = String(f.action);
                if (
                  !window.confirm(
                    lookup.card.label +
                      " · " +
                      (action === "redeem"
                        ? lookup.benefits.find((b) => b.id === f.benefit)?.label
                        : action === "spend"
                          ? "−" + f.amount
                          : "+" + f.amount),
                  )
                )
                  return;
                act(action, {
                  branch: f.branch,
                  request: crypto.randomUUID(),
                  card: lookup.id,
                  ...(action === "redeem"
                    ? { benefit: f.benefit }
                    : { amount: Number(f.amount) }),
                });
              }}
            >
              <h2>
                {lookup.card.label} ·{" "}
                {program.rules.unit === "stamps"
                  ? lookup.card.stamps
                  : lookup.card.points}{" "}
                {unit(
                  program.rules,
                  en,
                  program.rules.unit === "stamps"
                    ? lookup.card.stamps
                    : lookup.card.points,
                )}
              </h2>
              <select name="branch" required aria-label={t("Lieu", "Location")}>
                {desk.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <select name="action" aria-label="Action">
                <option value="earn">
                  {program.rules.unit === "cashback"
                    ? t("Achat en cents", "Purchase in cents")
                    : t("Ajouter", "Add")}
                </option>
                {program.rules.unit === "cashback" && (
                  <option value="spend">
                    {t("Dépenser le crédit", "Spend credit")}
                  </option>
                )}
                {lookup.benefits.length > 0 && (
                  <option value="redeem">
                    {t("Utiliser une récompense", "Redeem benefit")}
                  </option>
                )}
              </select>
              <input
                name="amount"
                type="number"
                min="1"
                max="100000"
                defaultValue="1"
                aria-label={t("Quantité", "Amount")}
              />
              {lookup.benefits.length > 0 && (
                <select aria-label={t("Récompense", "Benefit")} name="benefit">
                  {lookup.benefits.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label} · {b.expires.slice(0, 10)}
                    </option>
                  ))}
                </select>
              )}
              <button className="dark" disabled={busy}>
                {t("Valider", "Confirm")}
              </button>
            </form>
          )}
        </>
      )}
      {tab === 8 && program && lead && (
        <form
          onSubmit={(e) => {
            const f = fields(e);
            act(
              "campaign",
              { ...f, days: Number(f.days), request: crypto.randomUUID() },
              true,
            );
          }}
        >
          <p>
            {t(
              "Coupon sur les cartes consentantes uniquement. Aucun courriel.",
              "Coupon on opted-in cards only. No email.",
            )}
          </p>
          <label>
            {t("Offre", "Offer")}
            <input name="message" required maxLength={90} />
          </label>
          <select name="segment" aria-label="Segment">
            <option value="all">{t("Tous", "All")}</option>
            <option value="vip">VIP</option>
            <option value="inactive">
              {t("Inactifs 30 jours", "Inactive 30 days")}
            </option>
            <option value="birthday">
              {t("Anniversaire aujourd’hui", "Birthday today")}
            </option>
          </select>
          <label>
            {t("Jours", "Days")}
            <input
              required
              type="number"
              name="days"
              min="1"
              max="365"
              defaultValue="30"
            />
          </label>
          <button disabled={busy} className="dark">
            {t("Distribuer", "Distribute")}
          </button>
        </form>
      )}
      <p role="status">{error}</p>
      {[8, 10, 12].includes(tab) && lead && (
        <details>
          <summary>{t("Journal", "Activity log")}</summary>
          {desk.events
            .filter((e) => tab !== 8 || e.action === "campaign")
            .map((e, i) => (
              <div className="row" key={i}>
                {e.created.slice(0, 16)} · {e.action} · {e.detail.message}{" "}
                {e.detail.count} ·{" "}
                {desk.branches.find((b) => b.id === e.branch)?.name}
                <code>{e.actor}</code>
              </div>
            ))}
        </details>
      )}
    </div>
  );
}
