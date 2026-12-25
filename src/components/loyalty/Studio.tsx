"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import Members, { Camera } from "./Members";
import { Club, PortalView } from "./Club";
import dynamic from "next/dynamic";
import {
  LayoutDashboard,
  PenTool,
  PanelsTopLeft,
  Users,
  WalletCards,
  Stamp,
  Gift,
  ScanLine,
  Megaphone,
  ChartColumn,
  Store,
  Receipt,
  Settings,
  Plus,
  Menu,
} from "lucide-react";
import { names, templates, templateCategory, vars, type Design } from "@/lib/loyalty/model";
const Editor = dynamic(() => import("./Editor"), { ssr: false });
export type Workspace = {
  owner: string;
  role: string;
  teams: { owner: string; company: string; role: string }[];
  latest?: { document: Design };
  cards: { club?: boolean; id: string; label: string; points: number }[];
  versions: { id: string; created: string }[];
  metrics: { active: string; repeat: string; credited: string; debits: string; stamps: string; cashback: string };
  activity: { label: string; delta: number; created: string; unit: string }[];
  rewards?: { available: string; redeemed: string };
  stampBalance?: { balance: string };
  trend: { age: number; amount: string }[];
  stats: { total: string; balance: string };
};
const icons = [
  LayoutDashboard,
  PenTool,
  PanelsTopLeft,
  Users,
  WalletCards,
  Stamp,
  Gift,
  ScanLine,
  Megaphone,
  ChartColumn,
  Store,
  Receipt,
  Settings,
];
export function Preview({ doc }: { doc: Design }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 480"
      style={{ background: doc.gradient ? `linear-gradient(${doc.gradient.direction === "horizontal" ? "to right" : doc.gradient.direction === "vertical" ? "to bottom" : "to bottom right"}, ${doc.bg}, ${doc.gradient.end})` : doc.bg, width: "100%", borderRadius: "4% / 7%" }}
    >
      {doc.layers.map((l, i) => (
        <g
          key={i}
          fill={l.fill}
          opacity={l.opacity}
          transform={`translate(${l.x} ${l.y}) rotate(${l.angle})`}
        >
          {l.kind === "text" ? (
            <text
              textAnchor="middle"
              dominantBaseline="central"
              style={{
                fontFamily: "var(" + vars[l.font] + ")",
                fontSize: l.h,
                fontWeight: l.bold ? 800 : 400,
                whiteSpace: "pre",
              }}
            >
              {l.value}
            </text>
          ) : l.kind === "rect" ? (
            <rect x={-l.w / 2} y={-l.h / 2} width={l.w} height={l.h} />
          ) : l.kind === "image" ? (
            <image
              href={l.src}
              x={-l.w / 2}
              y={-l.h / 2}
              width={l.w}
              height={l.h}
              preserveAspectRatio="none"
            />
          ) : (
            <ellipse rx={l.w / 2} ry={l.h / 2} />
          )}
        </g>
      ))}
    </svg>
  );
}
export default function Studio({ en }: { en: boolean }) {
  const [club, setClub] = useState<string | null>();
  useEffect(() => {
    queueMicrotask(() =>
      setClub(new URLSearchParams(location.search).get("club")),
    );
  }, []);
  if (club) return <PortalView en={en} publicId={club} />;
  return <Dashboard en={en} />;
}
function Dashboard({ en }: { en: boolean }) {
  const t = (fr: string, english: string) => (en ? english : fr);
  const labels = t(
    "Vue d’ensemble|Design Studio|Modèles|Clients|Cartes numériques|Programmes de fidélité|Récompenses|Scanner QR|Campagnes|Statistiques|Établissements|Abonnements|Paramètres",
    "Overview|Design Studio|Templates|Customers|Digital cards|Loyalty programs|Rewards|QR scanner|Campaigns|Statistics|Locations|Subscriptions|Settings",
  ).split("|");
  const [days, period] = useState(30),
    [search, find] = useState(""),
    [category, filter] = useState(""),
    [only, limit] = useState(false),
    [stars, star] = useState<number[]>([]),
    [detail, focus] = useState(0),
    [draft, write] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [serial, reload] = useState(0);
  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker
        .register("/loyalty-worker.js", { scope: location.pathname })
        .catch(() => {});
  }, []);
  const [hidden, hide] = useState<string[]>([]);
  const [tab, go] = useState(0),
    [menu, toggle] = useState(false),
    [compact, setCompact] = useState(false),
    [doc, set] = useState(templates(en)[0]),
    [team, select] = useState(""),
    [space, load] = useState<Workspace>(),
    [status, msg] = useState("");
  useEffect(() => {
    const requested = new URLSearchParams(location.search).get("business");
    if (requested) queueMicrotask(() => select(requested));
  }, []);
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem("oc-stars") || "[]");
      if (Array.isArray(list)) queueMicrotask(() => star(list));
    } catch {}
    const controller = new AbortController();
    fetch("/api/studio?library", { signal: controller.signal })
      .then((r) => r.json())
      .then((v) => {
        if (Array.isArray(v.hidden)) hide(v.hidden);
      })
      .catch(() => {});
    fetch("/api/studio?loyalty=" + encodeURIComponent(team) + "&days=" + days, {
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (controller.signal.aborted) return;
        if (data.owner) load(data);
        else
          msg(
            en
              ? "Sign in to see your cards."
              : "Connectez-vous pour consulter vos cartes.",
          );
      })
      .catch(() => {
        if (!controller.signal.aborted)
          msg(
            en
              ? "Account service unavailable"
              : "Service de compte indisponible",
          );
      });
    return () => controller.abort();
  }, [team, en, days, serial, tab]);
  const account = (en ? "/en" : "") + "/account";
  function edit(d: Design) {
    set(d);
    go(1);
  }
  const categories = t(
    "Barbier|Café|Beauté|Restauration|Mode|VIP|Coiffure|Hôtels|Sport|Commerces",
    "Barber|Coffee|Beauty|Dining|Fashion|VIP|Hair|Hotels|Fitness|Retail",
  ).split("|");
  const cards = templates(en);
  const categoryFor = (i: number) =>
    i >= 30 ? t("Signature · Tous commerces", "Signature · All businesses") : categories[templateCategory(i)];
  const results = names
    .map((_, i) => i)
    .filter(
      (i) =>
        !hidden.includes(names[i]) &&
        (!only || stars.includes(i)) &&
        (!category || categoryFor(i) === category) &&
        (names[i] + " " + categoryFor(i))
          .toLowerCase()
          .includes(search.toLowerCase()),
    );
  const company = space?.teams.find((m) => m.owner === space.owner)?.company;
  const trend = Array<number>(Math.min(10, days)).fill(0);
  space?.trend.forEach((d) => {
    trend[trend.length - 1 - Math.floor((d.age * trend.length) / days)] +=
      Number(d.amount);
  });

  return (
    <div
      className={"shell " + (tab === 1 ? "wide " : "oc-business ") + (menu ? "opened " : "") + (compact ? "oc-compact" : "")}
    >
      <aside>
        <a href={en ? "/en" : "/"} className="brand">
          OffClassic<span>®</span>
          <small>{t("Business / Fidélité", "Business / Loyalty")}</small>
        </a>
        {labels.map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={i}
              data-tab={i}
              title={label}
              aria-label={label}
              aria-current={tab === i ? "page" : undefined}
              onClick={() => {
                toggle(false);
                go(i);
              }}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          );
        })}
      </aside>
      <main>
        <div className="bar">
          <button
            className="trigger"
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            <Menu size={18} /> Menu
          </button>
          {tab !== 1 && <button className="oc-collapse" aria-label={t("Réduire ou agrandir le menu", "Toggle sidebar")} aria-pressed={compact} onClick={() => setCompact(!compact)}><Menu size={18} /></button>}
          <strong>{labels[tab]}</strong>
          <span style={{ flex: 1 }} />
          {space && (
            <select
              aria-label={labels[10]}
              value={space.owner}
              onChange={(e) => {
                load(undefined);
                select(e.target.value);
                history.replaceState(null, "", location.pathname + "?business=" + encodeURIComponent(e.target.value));
                write("");
                msg("");
                set(cards[cards.length - 1]);
                go(0);
              }}
            >
              {space.teams.map((m) => (
                <option key={m.owner} value={m.owner}>
                  {m.company}
                </option>
              ))}
            </select>
          )}
          <a href={en ? "/loyalty-studio" : "/en/loyalty-studio"}>
            {en ? "FR" : "EN"}
          </a>
          <a href={account}>{t("Compte", "Account")} ↗</a>
        </div>
        {tab === 1 ? (
          <Editor
            en={en}
            doc={doc}
            set={set}
            space={space}
            saved={(document, id) =>
              space &&
              load((prev) =>
                prev?.owner === space.owner
                  ? {
                      ...prev,
                      latest: { document },
                      versions: [
                        { id, created: new Date().toISOString() },
                        ...prev.versions,
                      ].slice(0, 12),
                    }
                  : prev,
              )
            }
          />
        ) : (
          <section>
            {tab !== 0 && <h1>{labels[tab]}</h1>}
            {[0, 9].includes(tab) && (
              <>
                <div className="line">
                  <div>
                    <small>OffClassic / Business</small>
                    {tab === 0 && <><h1>{company ? t("Bonjour, ", "Hello, ") + company : labels[0]}</h1><p>{t("Pilotez votre programme de fidélité depuis votre espace professionnel.", "Manage your loyalty program from your business workspace.")}</p></>}
                  </div>
                  <select
                    aria-label={t("Période", "Period")}
                    value={days}
                    onChange={(e) => {
                      load(undefined);
                      period(+e.target.value);
                    }}
                  >
                    {[7, 30, 90].map((n) => (
                      <option key={n} value={n}>
                        {n} {t("derniers jours", "past days")}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="line">
                  <button className="dark" onClick={() => edit(cards[cards.length - 1])}>
                    <Plus size={16} />
                    {t("Créer une carte", "Create a card")}
                  </button>
                  <button onClick={() => go(7)}>
                    <ScanLine size={18} />
                    {labels[7]}
                  </button>
                  <button onClick={() => go(2)}>{labels[2]} ↗</button>
                </div>
                {!space && (
                  <p role="status">{status || t("Chargement…", "Loading…")}</p>
                )}
                <dl className="metrics">
                  {[
                    [
                      t("Cartes en circulation", "Cards in circulation"),
                      space?.stats.total,
                    ],
                    [
                      t("Cartes avec activité", "Cards with activity"),
                      space?.metrics.active,
                    ],
                    [
                      t("Points distribués", "Points issued"),
                      space?.metrics.credited,
                    ],
                    [
                      t("Débits enregistrés", "Debits recorded"),
                      space?.metrics.debits,
                    ],
                    [t("Tampons distribués", "Stamps issued"), space?.metrics.stamps],
                    [t("Tampons cumulés", "Accumulated stamps"), space?.stampBalance?.balance],
                    [t("Cashback distribué (¢)", "Cashback issued (¢)"), space?.metrics.cashback],
                    [t("Récompenses disponibles", "Available rewards"), space?.rewards?.available],
                    [t("Récompenses utilisées", "Redeemed rewards"), space?.rewards?.redeemed],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v ?? "—"}</dd>
                    </div>
                  ))}
                </dl>
                <div className="split">
                  <article>
                    <small>
                      {t("Émissions datées", "Dated issues")} / {days}{" "}
                      {t("jours", "days")}
                    </small>
                    <h2>
                      {t("Nouvelles cartes", "New cards")} ·{" "}
                      {space ? trend.reduce((a, b) => a + b, 0) : "—"}
                    </h2>
                    {trend.some(Boolean) ? (
                      <div className="plot">
                        {trend.map((n, i) => (
                          <span
                            key={i}
                            title={String(n)}
                            style={{
                              height: (100 * n) / Math.max(...trend) + "%",
                            }}
                          >
                            {n || ""}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p>
                        {t(
                          "Aucune émission datée à afficher.",
                          "No dated issues to display.",
                        )}
                      </p>
                    )}
                    <p>
                      {t(
                        "Part des cartes avec activité ayant au moins deux opérations",
                        "Share of active cards with at least two transactions",
                      )}{" "}
                      ·{" "}
                      {space && +space.metrics.active
                        ? Math.round(
                            (100 * +space.metrics.repeat) /
                              +space.metrics.active,
                          ) + "%"
                        : "—"}
                    </p>
                  </article>
                  <article className="black">
                    <small>
                      {t("Programme", "Program")} /{" "}
                      {space?.stampBalance?.balance ?? "—"} {t("tampons cumulés", "accumulated stamps")}
                    </small>
                    <h2>
                      {space && +space.stats.total
                        ? t("Solde historique (points / cashback)", "Legacy balance (points / cashback)")
                        : t("Premiers pas", "Getting started")}
                    </h2>
                    <button onClick={() => go(2)}>
                      01 &nbsp; {t("Choisir un modèle", "Choose a template")} ↗
                    </button>
                    <a href={account}>
                      02 &nbsp;{" "}
                      {t(
                        "Créer un membre dans le compte",
                        "Create a member in Account",
                      )}{" "}
                      ↗
                    </a>
                    <button onClick={() => go(7)}>
                      03 &nbsp; {labels[7]} ↗
                    </button>
                  </article>
                </div>
                <p>
                  {t(
                    "Les cartes ne permettent pas de compter les clients uniques. Inscriptions et installations Wallet indisponibles. Un débit peut être une correction.",
                    "Cards cannot identify unique customers. Sign-ups and Wallet installs are unavailable. A debit may be an adjustment.",
                  )}
                </p>
              </>
            )}
            {[0, 6, 9].includes(tab) && (
              <>
                <h2>{t("Activité récente", "Recent activity")}</h2>
                {space?.activity.length ? (
                  space.activity.map((a, i) => (
                    <div className="row" key={i}>
                      {a.label}
                      <time>
                        {new Date(a.created).toLocaleDateString(
                          en ? "en-CA" : "fr-CA",
                        )}
                      </time>
                      <b>
                        {a.delta > 0 ? "+" : ""}
                        {a.delta} {a.unit === "stamps" ? t("tampons", "stamps") : a.unit === "cashback" ? "¢" : "pts"}
                      </b>
                    </div>
                  ))
                ) : (
                  <p>
                    {t(
                      "Aucune opération à afficher.",
                      "No transactions to display.",
                    )}
                  </p>
                )}
              </>
            )}
            {tab === 2 && (
              <>
                <div className="line">
                  <input
                    type="search"
                    placeholder={t("Rechercher", "Search")}
                    value={search}
                    onChange={(e) => find(e.target.value)}
                  />
                  <select
                    aria-label="Collection"
                    value={category}
                    onChange={(e) => filter(e.target.value)}
                  >
                    <option value="">{t("Tout", "All")}</option>
                    {[...categories, t("Signature · Tous commerces", "Signature · All businesses")].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                  <button aria-pressed={only} onClick={() => limit(!only)}>
                    ★ {t("Favoris", "Favourites")}
                  </button>
                  <button onClick={() => edit(cards[cards.length - 1])}>
                    + {t("Page blanche", "Blank card")}
                  </button>
                </div>
                <p aria-live="polite">{results.length} / {names.length} {t("modèles", "templates")}</p>
                <div className="collection">
                  {results.length ? (
                    results.map((i) => (
                      <div key={i}>
                        <button
                          onClick={() => {
                            focus(i);
                            dialog.current?.showModal();
                          }}
                        >
                          <Preview doc={cards[i]} />
                          <span className="row">
                            {names[i]}
                            <small>{categoryFor(i)}</small>
                          </span>
                        </button>
                        <button
                          aria-pressed={stars.includes(i)}
                          aria-label={t("Favori", "Favourite") + " " + names[i]}
                          onClick={() => {
                            const list = stars.includes(i)
                              ? stars.filter((n) => n !== i)
                              : [...stars, i];
                            star(list);
                            try {
                              localStorage.setItem(
                                "oc-stars",
                                JSON.stringify(list),
                              );
                            } catch {
                              msg(
                                t(
                                  "Stockage indisponible",
                                  "Storage unavailable",
                                ),
                              );
                            }
                          }}
                        >
                          {stars.includes(i) ? "★" : "☆"}
                        </button>
                      </div>
                    ))
                  ) : (
                    <p>{t("Aucun modèle trouvé.", "No matching templates.")}</p>
                  )}
                </div>
                <dialog ref={dialog}>
                  <div className="line">
                    <h2>{names[detail]}</h2>
                    <button onClick={() => dialog.current?.close()}>
                      {t("Fermer", "Close")}
                    </button>
                  </div>
                  <Preview doc={cards[detail]} />
                  <button onClick={() => { dialog.current?.close(); edit(cards[detail]); }}>
                    {t("Dupliquer et modifier", "Duplicate and edit")} ↗
                  </button>
                </dialog>
              </>
            )}
            {tab === 4 && (
              <>
                <article>
                  <small>Web</small>
                  <div style={{ maxWidth: 480, margin: "18px auto" }}>
                    <Preview doc={doc} />
                  </div>
                </article>
                <div className="split">
                  {["Apple Wallet", "Google Wallet"].map((w, i) => (
                    <article
                      key={w}
                      className={i ? "" : "black"}
                      style={{ borderRadius: i ? 32 : 12 }}
                    >
                      <small>
                        {w} · {t("Aperçu non signé", "Unsigned preview")}
                      </small>
                      <div className="line">
                        {!!i && <WalletCards size={30} />}
                        <strong>
                          {company || t("Entreprise", "Business")}
                        </strong>
                      </div>
                      <h2 style={{ textAlign: i ? "right" : "left" }}>
                        {t("Solde", "Balance")} —
                      </h2>
                      <div className="row">
                        Bonus <span>—</span>
                      </div>
                      <div
                        style={{
                          display: "grid",
                          justifyItems: "center",
                          marginTop: 22,
                        }}
                      >
                        <ScanLine size={56} />
                        <small>
                          {t("Code après inscription", "Code after enrolment")}
                        </small>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
            {tab === 8 && (
              <>
                <label>
                  {t("Brouillon de campagne", "Campaign draft")}
                  <textarea
                    maxLength={500}
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
                <p>
                  {draft.length}/500 ·{" "}
                  {t(
                    "Brouillon temporaire. Consentement requis avant tout envoi.",
                    "Temporary draft. Consent required before sending.",
                  )}
                </p>
                {draft && (
                  <a
                    download="campaign.txt"
                    href={
                      "data:text/plain;charset=utf-8," +
                      encodeURIComponent(draft)
                    }
                  >
                    {t("Exporter", "Export")} ↓
                  </a>
                )}
              </>
            )}
            {tab === 12 && (
              <p>
                {company} · {space?.role ?? status}
              </p>
            )}
            {tab === 11 && (
              <p>
                {t(
                  "Consultez vos demandes et leurs statuts dans Abonnements du compte. Paiement désactivé.",
                  "View requests and status in Account subscriptions. Payments disabled.",
                )}
              </p>
            )}
            {tab === 10 &&
              space?.teams.map((m) => (
                <div className="row" key={m.owner}>
                  {m.company}
                  <span>{m.role}</span>
                </div>
              ))}
            {[3, 4, 6, 7].includes(tab) && (
              <>
                <h2>{labels[4]}</h2>
                {space ? (
                  <>
                    <p>
                      {space.stats.total} {t("cartes actives", "active cards")}{" "}
                      · {space.stampBalance?.balance ?? "—"} {t("tampons cumulés", "accumulated stamps")}
                    </p>
                    {tab === 7 && (
                      <Scanner
                        space={space}
                        en={en}
                        refresh={() => reload((v) => v + 1)}
                      />
                    )}
                    {[3, 4, 6].includes(tab) && (
                      <Members
                        space={space}
                        en={en}
                        refresh={() => {
                          load(undefined);
                          reload((v) => v + 1);
                        }}
                      />
                    )}
                  </>
                ) : (
                  <p role="status">{status || t("Chargement…", "Loading…")}</p>
                )}
              </>
            )}
            {tab === 4 && (
              <p>
                Apple Wallet / Google Wallet —{" "}
                {t(
                  "Aperçu graphique uniquement. Émission non configurée.",
                  "Visual preview only. Issuing is not configured.",
                )}
              </p>
            )}
            {tab === 5 && (
              <button className="dark" onClick={() => go(1)}>
                {t(
                  "Choisir le type dans Design Studio",
                  "Choose type in Design Studio",
                )}
              </button>
            )}
            {space && [5, 8, 10, 11, 12].includes(tab) && (
              <Club
                key={space.owner + "-" + tab}
                space={space}
                tab={tab}
                en={en}
              />
            )}
            {!space && [5, 8, 10, 11, 12].includes(tab) && <p>{status}</p>}
            {tab !== 2 && (
              <p>
                <a href={account}>
                  {t(
                    "Mon compte • Cartes, points et abonnements",
                    "My account • Cards, points and subscriptions",
                  )}{" "}
                  ↗
                </a>
              </p>
            )}
          </section>
        )}
        <div className="dock">
          {[0, 1, 7, 3].map((i) => {
            const Icon = icons[i];
            return (
              <button
                key={i}
                aria-label={labels[i]}
                aria-current={tab === i ? "page" : undefined}
                onClick={() => {
                  toggle(false);
                  go(i);
                  window.scrollTo(0, 0);
                }}
              >
                <Icon size={21} />
              </button>
            );
          })}
          <button aria-label="Navigation" onClick={() => toggle(!menu)}>
            <Menu />
          </button>
        </div>
      </main>
    </div>
  );
}
function Scanner({
  space,
  en,
  refresh,
}: {
  space: Workspace;
  en: boolean;
  refresh: () => void;
}) {
  const [scan, update] = useState({ code: "" });
  const set = useCallback((code: string) => update({ code }), []);
  const code = scan.code;
  const card = space.cards.find(
    (c) => c.id === code.trim().replace(/^offclassic:card:/, ""),
  );
  return (
    <>
      <Camera en={en} read={set} />
      <label className="scan-field">
        {en ? "QR or card ID" : "QR ou identifiant de carte"}
        <input
          form="scan-card"
          required
          name="card"
          autoComplete="off"
          aria-label="QR"
          maxLength={128}
          placeholder="offclassic:card:…"
          value={code}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p>
        {code
          ? card
            ? card.club
              ? card.label
              : card.label + " · " + card.points + " pts"
            : en
              ? "Outside the first 100 cards. Use lookup to check the full program."
              : "Hors des 100 premières cartes. Utilisez la vérification du programme."
          : en
            ? "Paste a QR value or use a USB scanner"
            : "Collez le contenu du QR ou utilisez un lecteur USB"}
      </p>
      <Club space={space} tab={7} scan={scan} refresh={refresh} en={en} />{" "}
    </>
  );
}
