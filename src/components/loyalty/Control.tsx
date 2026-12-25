"use client";
import { useState, useEffect, useRef } from "react";
import { Building2, MapPin, Users, CreditCard, Receipt, AlertCircle, ClipboardList, Plug, Layers, LayoutTemplate, Settings, RefreshCw, ShieldCheck, Plus } from "lucide-react";
import { names, templates } from "@/lib/loyalty/model";
import { Preview } from "./Studio";
import { notice } from "../api";
const keys = [
  "businesses",
  "branches",
  "people",
  "cards",
  "contracts",
  "issues",
  "log",
  "queue",
  "tiers",
  "templates",
  "settings",
];
const navIcons = [Building2, MapPin, Users, CreditCard, Receipt, AlertCircle, ClipboardList, Plug, Layers, LayoutTemplate, Settings];
const metricIcons = [Building2, CreditCard, Plug, AlertCircle];
const quotas = ["clients", "cards", "branches", "staff", "campaigns"];
type Row = Record<string, string | number | boolean | null>;
type Plan = {
  id: string;
  config: {
    monthly: number;
    annual: number;
    currency: string;
    trial: number;
    limits: Record<string, number>;
  };
};
type Panel = {
  rows: Row[];
  metrics: Row;
  revenue: { currency: string; amount: string }[];
  plans: Plan[];
  diagnostics: Record<string, boolean>;
  settings: Record<string, boolean>;
  more: boolean;
};
async function request(data: object, signal?: AbortSignal) {
  const r = await fetch("/api/studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal,
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export default function Control({ en }: { en: boolean }) {
  const t = (a: string, b: string) => (en ? b : a);
  const labels = t(
    "Entreprises|Établissements|Utilisateurs|Cartes|Abonnements|Incidents|Journal|Intégrations|Forfaits|Modèles|Paramètres",
    "Businesses|Locations|Users|Cards|Subscriptions|Incidents|Audit log|Integrations|Plans|Templates|Settings",
  ).split("|");
  const [view, choose] = useState(0),
    [page, turn] = useState(0),
    [data, set] = useState<Panel>(),
    [revision, reload] = useState(0),
    [message, msg] = useState(""),
    [busy, wait] = useState(false),
    [plan, pick] = useState<Plan>(),
    [target, select] = useState<Row>();
  const dialog = useRef<HTMLDialogElement>(null);
  const businessDialog = useRef<HTMLDialogElement>(null);
  const [createError, setCreateError] = useState("");
  function openBusiness() {
    setCreateError("");
    businessDialog.current?.showModal();
  }
  const [navOpen, setNavOpen] = useState(true);
  useEffect(() => {
    const c = new AbortController();
    request(
      { control: "list", view: keys[view < 8 ? view : 0], page },
      c.signal,
    )
      .then((v) => {
        if (!c.signal.aborted) set(v);
      })
      .catch((e) => {
        if (!c.signal.aborted) msg(notice(e, en));
      });
    return () => c.abort();
  }, [view, page, en, revision]);
  function refresh(index = view, n = page) {
    set(undefined);
    choose(index);
    turn(n);
    reload((v) => v + 1);
    window.scrollTo(0, 0);
  }
  async function act(body: object) {
    if (
      busy ||
      !window.confirm(
        t(
          "Confirmer cette modification journalisée ?",
          "Confirm this audited change?",
        ),
      )
    )
      return;
    wait(true);
    try {
      await request(body);
      msg(t("Modification enregistrée.", "Change saved."));
      refresh();
    } catch (e) {
      msg(notice(e, en));
      window.scrollTo(0, 0);
    } finally {
      wait(false);
    }
  }
  const limits = t(
    "Clients|Cartes|Lieux|Employés|Campagnes par mois",
    "Clients|Cards|Locations|Staff|Campaigns per month",
  ).split("|");
  const fields: Record<string, string> = {
    id: "ID",
    company: t("Entreprise", "Business"),
    owner: t("Organisation", "Organization"),
    actor: t("Auteur", "Actor"),
    tier: t("Forfait", "Plan"),
    state: t("Statut", "Status"),
    until_at: t("Fin", "End"),
    cards: labels[3],
    suspended: t("Suspension", "Suspension"),
    name: t("Nom", "Name"),
    operations: t("Opérations", "Transactions"),
    email: t("Courriel", "Email"),
    role: t("Rôle", "Role"),
    sessions: "Sessions",
    points: "Points",
    revoked: t("Révocation", "Revocation"),
    issued: t("Émission", "Issued"),
    subscription: "Stripe",
    summary: t("Incident", "Incident"),
    closed: t("Fermé", "Closed"),
    created: "Date",
    action: "Action",
    branch: t("Lieu", "Site"),
    detail: t("Détails", "Details"),
    card: t("Carte", "Card"),
    provider: t("Service", "Provider"),
    attempt: t("Essais", "Attempts"),
    error: t("Erreur", "Error"),
    due: t("Prochain essai", "Next attempt"),
  };
  return (
    <main className={`console oc-control ${navOpen ? "" : "oc-collapsed"}`}>
      <div className="bar">
        <button className="oc-toggle" aria-label={t("Afficher ou masquer la navigation", "Toggle navigation")} aria-expanded={navOpen} onClick={() => setNavOpen(v => !v)}>☰</button>
        <b className="oc-brand">OffClassic<span>CONTROL / OS</span></b>
        <a className="oc-account-link" href={en ? "/en/account" : "/account"}><ShieldCheck size={16} /> {t("Mon compte", "My account")}</a>
        <a href={en ? "/en/loyalty-studio" : "/loyalty-studio"}>
          Loyalty Studio ↗
        </a>
        <a href={en ? "/loyalty-admin" : "/en/loyalty-admin"}>
          {en ? "FR" : "EN"}
        </a>
      </div>
      <dialog ref={businessDialog} className="oc-business-dialog" onClose={() => { businessDialog.current?.querySelector("form")?.reset(); setCreateError(""); }} onCancel={e => { if (busy) e.preventDefault(); }}>
        <form onSubmit={async e => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget);
          wait(true); setCreateError("");
          try {
            await request({control:"createBusiness",company:String(f.get("company")),email:String(f.get("email")),password:String(f.get("password"))});
            businessDialog.current?.close();
            msg(t("Entreprise créée.", "Business created.")); refresh(0,0);
          } catch (err) { setCreateError(notice(err,en)); } finally { wait(false); }
        }}>
          <small>OFFCLASSIC / ONBOARDING</small>
          <h2>{t("Nouvelle entreprise", "New business")}</h2>
          <p>{t("Créez un compte commerçant indépendant. Le programme et le forfait seront configurés ensuite.", "Create an independent merchant account. Configure its program and plan afterwards.")}</p>
          <label>{t("Entreprise", "Business")}<input name="company" required minLength={2} maxLength={80} placeholder="Salon Barbe Blanche"/></label>
          <label>{t("Courriel du propriétaire", "Owner email")}<input name="email" type="email" required maxLength={254} autoComplete="off"/></label>
          <label>{t("Mot de passe initial", "Initial password")}<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
          <p role="alert">{createError}</p>
          <div className="line"><button type="button" disabled={busy} onClick={() => businessDialog.current?.close()}>{t("Annuler", "Cancel")}</button><button className="oc-create" disabled={busy} type="submit">{busy ? t("Création…", "Creating…") : t("Créer le compte", "Create account")}</button></div>
        </form>
      </dialog>
      <div className="oc-layout">
        <nav className="oc-nav" aria-label={t("Administration", "Administration")}>
          <small>OFFCLASSIC / CONTROL</small>
          {labels.map((label, i) => (
            <button key={label} aria-current={view === i ? "page" : undefined} onClick={() => { msg(""); refresh(i, 0); }}>
              {(() => { const Icon = navIcons[i]; return <Icon size={17} aria-hidden="true" />; })()}<span>{label}</span>
            </button>
          ))}
        <div className="oc-nav-footer"><ShieldCheck size={18} /><span>{t("Espace sécurisé", "Secure workspace")}</span></div>
        </nav>
      <section className="oc-content">
        <small className="oc-kicker">{t("ESPACE ADMINISTRATION", "ADMINISTRATION WORKSPACE")}</small>
        <div className="line">
          <div className="oc-heading"><h1>{labels[view]}</h1><p>{t("Pilotez votre activité depuis un espace centralisé.", "Manage your operations from one workspace.")}</p></div>
          <select
            aria-label="Navigation"
            value={view}
            onChange={(e) => {
              msg("");
              refresh(+e.target.value, 0);
            }}
          >
            {labels.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
          {view === 0 && data && <button className="oc-create" onClick={openBusiness}><Plus size={17}/>{t("Nouvelle entreprise", "New business")}</button>}
          <button className="oc-refresh" onClick={() => refresh()}><RefreshCw size={16} />
            {t("Actualiser", "Refresh")}
          </button>
        </div>
        <p role="status">
          {message || (!data ? t("Chargement…", "Loading…") : "")}
        </p>
        {!data && message && (
          <a href={en ? "/en/account" : "/account"}>
            {t("Connexion", "Sign in")} ↗
          </a>
        )}
        {data && (
          <>
            <dl className="metrics" key={revision}>
              {["businesses", "cards", "failures", "incidents"].map((k, i) => (
                <div key={k}>
                  <dt>
                    {(() => { const Icon = metricIcons[i]; return <span className="oc-metric-icon"><Icon size={20} /></span>; })()}
                    {
                      [
                        labels[0],
                        labels[3],
                        t("Échecs Wallet", "Wallet failures"),
                        labels[5],
                      ][i]
                    }
                  </dt>
                  <dd>{data.metrics[k]}</dd>
                </div>
              ))}
            </dl>
            {view === 4 && (
              <article>
                <small>Stripe / Test</small>
                <p>
                  {t(
                    "Factures payées, en unités mineures. Aucun revenu réel traité ici.",
                    "Paid invoices in minor units. No live revenue processed here.",
                  )}
                </p>
                {data.revenue.length
                  ? data.revenue.map((r) => (
                      <b key={r.currency}>
                        {r.amount} {r.currency}{" "}
                      </b>
                    ))
                  : "—"}
              </article>
            )}
            {view === 5 && (
              <form
                className="line"
                onSubmit={(e) => {
                  e.preventDefault();
                  act({
                    control: "incident",
                    summary: new FormData(e.currentTarget).get("summary"),
                  });
                }}
              >
                <input
                  required
                  maxLength={300}
                  placeholder={t("Décrire l’incident", "Describe incident")}
                  name="summary"
                />
                <button className="dark">{t("Ouvrir", "Open")}</button>
              </form>
            )}
            {view === 7 && (
              <article>
                <small>
                  {t(
                    "Présence des paramètres uniquement",
                    "Configuration presence only",
                  )}
                </small>
                {Object.entries(data.diagnostics).map(([k, v]) => (
                  <div className="row" key={k}>
                    {k}
                    <b>
                      {v
                        ? t("À tester", "Needs testing")
                        : t("Incomplet", "Incomplete")}
                    </b>
                  </div>
                ))}
              </article>
            )}
            {view < 8 && (
              <>
                <div className="records">
                  {!data.rows.length && (
                    <div className="oc-empty"><span className="oc-empty-icon"><Building2 size={28} /></span><h2>{view === 0 ? t("Votre portefeuille commence ici", "Your portfolio starts here") : t("Aucun résultat", "No records")}</h2><p>{view === 0 ? t("Les entreprises enregistrées apparaîtront dans cet espace.", "Registered businesses will appear here.") : t("Aucune donnée disponible pour cette section.", "No data available for this section.")}</p>{view === 0 && <button className="oc-create" onClick={openBusiness}><Plus size={17}/>{t("Créer une entreprise", "Create a business")}</button>}</div>
                  )}
                  {data.rows.map((r, i) => (
                    <article key={i}>
                      <h2>
                        {String(
                          r.company ??
                            r.name ??
                            r.summary ??
                            r.action ??
                            r.provider ??
                            r.id,
                        )}
                      </h2>
                      {Object.entries(r)
                        .filter(([k]) => k !== "company" && k !== "summary")
                        .map(([k, v]) => (
                          <div key={k}>
                            <small>{fields[k] ?? k}</small>{" "}
                            {typeof v === "string" &&
                            ["issued", "created", "due", "until_at"].includes(k)
                              ? new Date(v).toLocaleString(
                                  en ? "en-CA" : "fr-CA",
                                )
                              : v === null
                                ? "—"
                                : typeof v === "object"
                                  ? JSON.stringify(v)
                                  : typeof v === "boolean"
                                    ? v
                                      ? t("Oui", "Yes")
                                      : t("Non", "No")
                                    : v}
                          </div>
                        ))}
                      {view === 0 && (
                        <div className="line">
                          <button className="oc-create" disabled={busy || Boolean(r.suspended)} onClick={async () => {
                            if (!window.confirm(t("Autoriser votre compte administrateur à gérer cette entreprise ? Cet accès est enregistré.", "Authorize your administrator account to manage this business? Access is recorded."))) return;
                            wait(true);
                            try {
                              await request({control:"manageBusiness",owner:r.id});
                              location.assign((en ? "/en" : "") + "/loyalty-studio?business=" + encodeURIComponent(String(r.id)));
                            } catch (err) { msg(notice(err,en)); } finally { wait(false); }
                          }}>{t("Gérer l’entreprise", "Manage business")} ↗</button>
                          <button
                            onClick={() =>
                              act({
                                op: "hold",
                                owner: r.id,
                                suspended: !r.suspended,
                              })
                            }
                          >
                            {r.suspended
                              ? t("Réactiver", "Resume")
                              : t("Suspendre", "Suspend")}
                          </button>
                          {data.plans.length > 0 && (
                            <button
                              onClick={() => {
                                select(r);
                                dialog.current?.showModal();
                              }}
                            >
                              {t("Attribuer un forfait", "Assign plan")}
                            </button>
                          )}
                        </div>
                      )}
                      {view === 1 && (
                        <button
                          onClick={() => {
                            select(r);
                            dialog.current?.showModal();
                          }}
                        >
                          {t("Renommer", "Rename")}
                        </button>
                      )}
                      {view === 2 && !!Number(r.sessions) && (
                        <button
                          onClick={() =>
                            act({ control: "sessions", owner: r.id })
                          }
                        >
                          {t("Fermer les sessions", "End sessions")}
                        </button>
                      )}
                      {view === 3 && !r.revoked && (
                        <button
                          onClick={() =>
                            act({
                              control: "revoke",
                              owner: r.owner,
                              card: r.id,
                            })
                          }
                        >
                          {t("Révoquer définitivement", "Permanently revoke")}
                        </button>
                      )}
                      {view === 5 && !r.closed && (
                        <button
                          onClick={() => act({ control: "resolve", id: r.id })}
                        >
                          {t("Résoudre", "Resolve")}
                        </button>
                      )}
                      {view === 7 && Number(r.attempt) >= 8 && (
                        <button
                          onClick={() =>
                            act({
                              control: "retry",
                              card: r.card,
                              provider: r.provider,
                            })
                          }
                        >
                          {t("Réessayer", "Retry")}
                        </button>
                      )}
                    </article>
                  ))}
                </div>
                <div className="line">
                  <button
                    disabled={page === 0}
                    onClick={() => refresh(view, page - 1)}
                  >
                    ← {t("Précédent", "Previous")}
                  </button>
                  {page + 1}
                  <button
                    disabled={!data.more}
                    onClick={() => refresh(view, page + 1)}
                  >
                    {t("Suivant", "Next")} →
                  </button>
                </div>
              </>
            )}
            {view === 8 && (
              <>
                <div className="line">
                  <button onClick={() => pick(undefined)}>
                    + {t("Nouveau forfait", "New plan")}
                  </button>
                  {data.plans.map((p) => (
                    <button key={p.id} onClick={() => pick(p)}>
                      {p.id}
                    </button>
                  ))}
                </div>
                <form
                  className="plan"
                  key={plan?.id ?? "new"}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = Object.fromEntries(new FormData(e.currentTarget));
                    act({
                      control: "tier",
                      tier: f.name,
                      config: {
                        monthly: +f.monthly,
                        annual: +f.annual,
                        currency: f.currency,
                        trial: +f.trial,
                        limits: Object.fromEntries(
                          quotas.map((k) => [k, +f[k]]),
                        ),
                      },
                    });
                  }}
                >
                  <label>
                    {t("Nom", "Name")}
                    <input
                      required
                      name="name"
                      readOnly={!!plan}
                      defaultValue={plan?.id}
                    />
                  </label>
                  <label>
                    {t("Devise ISO", "ISO currency")}
                    <input
                      required
                      name="currency"
                      pattern="[a-zA-Z]{3}"
                      defaultValue={plan?.config.currency}
                    />
                  </label>
                  {["monthly", "annual", "trial", ...quotas].map((k, i) => (
                    <label key={k}>
                      {
                        [
                          t(
                            "Mensuel en unités mineures",
                            "Monthly in minor units",
                          ),
                          t(
                            "Annuel en unités mineures",
                            "Annual in minor units",
                          ),
                          t("Jours d’essai", "Trial days"),
                          ...limits,
                        ][i]
                      }
                      <input
                        required
                        type="number"
                        name={k}
                        min="0"
                        max={k === "trial" ? 730 : 100000000}
                        defaultValue={
                          plan &&
                          (i < 3
                            ? plan.config[k as "monthly" | "annual" | "trial"]
                            : plan.config.limits[k])
                        }
                      />
                    </label>
                  ))}
                  <button className="dark" disabled={busy}>
                    {t("Enregistrer", "Save")}
                  </button>
                </form>
              </>
            )}
            {view === 9 && (
              <div className="collection">
                {templates(en)
                  .slice(0, names.length)
                  .map((doc, i) => (
                    <article key={names[i]}>
                      <Preview doc={doc} />
                      <button
                        onClick={() =>
                          act({
                            control: "template",
                            name: names[i],
                            value: !data.settings["hide:" + names[i]],
                          })
                        }
                      >
                        {names[i]} ·{" "}
                        {data.settings["hide:" + names[i]]
                          ? t("Afficher", "Show")
                          : t("Masquer", "Hide")}
                      </button>
                    </article>
                  ))}
              </div>
            )}
            {view === 10 &&
              ["requirePlan", "pauseCampaigns"].map((k, i) => (
                <button
                  key={k}
                  aria-pressed={!!data.settings[k]}
                  onClick={() =>
                    act({
                      control: "policy",
                      name: k,
                      value: !data.settings[k],
                    })
                  }
                >
                  {
                    [
                      t(
                        "Exiger un forfait pour les nouvelles ressources",
                        "Require plan for new resources",
                      ),
                      t("Suspendre les campagnes", "Pause campaigns"),
                    ][i]
                  }{" "}
                  · {data.settings[k] ? "ON" : "OFF"}
                </button>
              ))}
            <dialog ref={dialog}>
              <form
                key={String(target?.id)}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  dialog.current?.close();
                  act(
                    view === 0
                      ? {
                          control: "assign",
                          owner: target?.id,
                          tier: f.get("tier"),
                          trial: Number(f.get("trial")),
                        }
                      : {
                          control: "rename",
                          owner: target?.owner,
                          id: target?.id,
                          name: f.get("name"),
                        },
                  );
                }}
              >
                <h2>{target?.company}</h2>
                {view === 0 ? (
                  <>
                    <select name="tier" aria-label={labels[8]}>
                      {data.plans.map((p) => (
                        <option key={p.id}>{p.id}</option>
                      ))}
                    </select>
                    <label>
                      {t(
                        "Essai en jours, 0 pour accès manuel",
                        "Trial days, 0 for manual access",
                      )}
                      <input
                        name="trial"
                        type="number"
                        min={0}
                        max={730}
                        required
                      />
                    </label>
                  </>
                ) : (
                  <input
                    required
                    name="name"
                    defaultValue={String(target?.name ?? "")}
                    aria-label={fields.name}
                  />
                )}
                <div className="line">
                  <button type="button" onClick={() => dialog.current?.close()}>
                    {t("Annuler", "Cancel")}
                  </button>
                  <button className="dark" disabled={busy}>
                    {t("Enregistrer", "Save")}
                  </button>
                </div>
              </form>
            </dialog>
          </>
        )}
      </section>
      </div>
    </main>
  );
}
