"use client";
import { useEffect, useState, type FormEvent } from "react";
import { Item, products, url } from "@/catalog";
import { Line, cart, saveCart } from "./Shop";
import { send, notice } from "./api";

type Company = { id: string; company: string; email: string; phone?: string };
type Dashboard = {
  user?: Company & { role: string };
  subscriptions: { id: string; owner: string; plan: string; status: string }[];
  clients: Company[];
  quotes: {
    id: string;
    company: string;
    email: string;
    stage: string;
    owner: string | null;
    cents: number | null;
    revision: number;
    history:
      | { id: number; stage: string; created: string; cents: number | null }[]
      | null;
    details: string;
    items: Item[];
    created: string;
  }[];
  orders: {
    id: string;
    quote: string;
    stage: string;
    tracking: string;
    created: string;
  }[];
  invoices: {
    id: string;
    purchase: string;
    cents: number;
    deposit: boolean;
    created: string;
  }[];
  designs: { id: string; item: Item }[];
  cards: {
    club?: boolean;
    id: string;
    label: string;
    revoked: boolean;
    points: number;
  }[];
  entries: {
    id: string;
    card: string;
    delta: number;
    reason: string;
    created: string;
  }[];
  suppliers: Company[];
  stats?: { requests: string; orders: string; clients: string };
  catalog: {
    id: string;
    active: boolean;
    unit: number | null;
    supplier?: string;
  }[];
};
async function load() {
  const r = await fetch("/api/studio", { cache: "no-store" });
  if (!r.ok) throw Error();
  return r.json() as Promise<Dashboard>;
}
function Code({ id }: { id: string }) {
  const [source, set] = useState("");
  useEffect(() => {
    import("qrcode")
      .then((q) => q.toDataURL("offclassic:card:" + id, { width: 192 }))
      .then(set)
      .catch(() => set(""));
  }, [id]);
  return source ? (
    <svg width="192" height="192" role="img" aria-label="QR">
      <image width="192" height="192" href={source} />
    </svg>
  ) : null;
}
export default function Account({ en }: { en: boolean }) {
  const t = (fr: string, english: string) => (en ? english : fr);
  const [data, set] = useState<Dashboard>();
  const [register, toggle] = useState(false);
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const [tab, choose] = useState("profile");
  useEffect(() => {
    let active = true;
    load()
      .then((d) => {
        if (active) set(d);
      })
      .catch(() => {
        if (active)
          say(
            en
              ? "Account service unavailable."
              : "Service de compte indisponible.",
          );
      });
    return () => {
      active = false;
    };
  }, [en]);
  const user = data?.user;
  const admin = user?.role === "admin";
  const status: Record<string, string> = {
    new: t("Reçue", "Received"),
    contacted: t("Contacté", "Contacted"),
    priced: t("Chiffrée", "Priced"),
    draft: t("Demande reçue", "Request received"),
    reviewed: t("Étudiée", "Reviewed"),
    withdrawn: t("Retirée", "Withdrawn"),
    accepted: t("Acceptée", "Accepted"),
    declined: t("Refusée", "Declined"),
    closed: t("Fermée", "Closed"),
    confirmed: t("Confirmée", "Confirmed"),
    production: t("Production", "Production"),
    shipped: t("Expédiée", "Shipped"),
    delivered: t("Livrée", "Delivered"),
  };
  const tabs: Record<string, string> = {
    profile: t("Profil", "Profile"),
    quotes: t("Soumissions", "Quotes"),
    orders: t("Commandes", "Orders"),
    invoices: t("Factures", "Invoices"),
    designs: t("Designs", "Designs"),
    subscriptions: t("Abonnements", "Subscriptions"),
    cards: t("Fidélité", "Loyalty"),
  };
  if (admin)
    Object.assign(tabs, {
      clients: t("Clients", "Clients"),
      suppliers: t("Fournisseurs", "Suppliers"),
      products: t("Produits", "Products"),
    });
  const money = (cents: number) =>
    (cents / 100).toLocaleString(en ? "en-CA" : "fr-CA", {
      style: "currency",
      currency: "CAD",
    });
  const date = (value: string) =>
    new Date(value).toLocaleDateString(en ? "en-CA" : "fr-CA");
  const handle =
    (action: string, extra: object = {}) =>
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (busy) return;
      const form = e.currentTarget;
      const raw = new FormData(form);
      const fields: Record<string, unknown> = {};
      for (const [key, v] of raw) {
        fields[key] =
          key === "unit"
            ? v
              ? Number(v)
              : null
            : key === "delta" || key === "cents"
              ? Number(v)
              : key === "supplier"
                ? v || null
                : key === "deposit" || key === "active"
                  ? v === "true"
                  : v;
      }
      if (action === "points")
        fields.requestId = form.dataset.requestId ??= crypto.randomUUID();
      if (action === "decide") {
        fields.accept = fields.decision === "yes";
        delete fields.decision;
      }
      wait(true);
      say("");
      try {
        await send({ action, ...fields, ...extra });
        delete form.dataset.requestId;
        if (action === "logout") {
          sessionStorage.removeItem("studio-cart-v1");
          set(undefined);
          choose("profile");
          location.replace(url(en, "account"));
          return;
        }
        const next = await load();
        set(next);
        if (
          ["subscription", "supplier", "points", "invoice", "card"].includes(
            action,
          )
        )
          form.reset();
        say(t("Enregistré.", "Saved."));
      } catch (error) {
        say(notice(error, en));
      } finally {
        wait(false);
      }
    };
  const submit = (text = t("Enregistrer", "Save")) => (
    <button className="pill" disabled={busy}>
      {text}
    </button>
  );
  const company = (initial = "") => (
    <label>
      {t("Entreprise", "Company")}
      <input name="company" defaultValue={initial} maxLength={80} required />
    </label>
  );
  const email = (initial = "") => (
    <label>
      {t("Courriel", "Email")}
      <input type="email" name="email" defaultValue={initial} required />
    </label>
  );
  const supplier = (initial = "") => (
    <label>
      {tabs.suppliers}
      <select name="supplier" defaultValue={initial ?? ""}>
        <option value="">—</option>
        {data?.suppliers.map((s) => (
          <option key={s.id} value={s.id}>
            {s.company}
          </option>
        ))}
      </select>
    </label>
  );
  const steps = ["confirmed", "production", "shipped", "delivered"];
  const stage = (value: string, options: string[]) => (
    <label>
      {t("État", "Status")}
      <select name="stage" defaultValue={value}>
        {options.map((k) => (
          <option value={k} key={k}>
            {status[k]}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="wrap inner dashboard">
      <h1>
        {admin
          ? t("Administration", "Administration")
          : t("Espace client", "Client space")}
      </h1>
      <div role="status" className="feedback">
        {message}
      </div>
      {!data ? (
        !message && <p>{t("Chargement…", "Loading…")}</p>
      ) : !user ? (
        <div className="max-w-xl">
          <form onSubmit={handle(register ? "register" : "login")}>
            {register && company()}
            {email()}
            <label>
              {t(
                "Mot de passe · 12 caractères minimum",
                "Password · 12 characters minimum",
              )}
              <input
                type="password"
                name="password"
                autoComplete={register ? "new-password" : "current-password"}
                minLength={12}
                maxLength={128}
                required
              />
            </label>
            {submit(
              register
                ? t("Créer mon compte", "Create account")
                : t("Connexion", "Sign in"),
            )}
          </form>
          <button
            className="mt-6"
            onClick={() => {
              toggle(!register);
              say("");
            }}
          >
            {register
              ? t("J’ai déjà un compte", "I have an account")
              : t("Créer un compte professionnel", "Create a business account")}
          </button>
        </div>
      ) : (
        <>
          <div className="flex justify-between gap-5 flex-wrap items-center">
            <p>
              {user.company} · {user.email}
            </p>
            <a className="pill" href={(en ? "/en" : "") + "/loyalty-studio"}>
              Loyalty Studio ↗
            </a>
            <form onSubmit={handle("logout")}>
              <button>{t("Déconnexion", "Sign out")}</button>
            </form>
          </div>
          {data.stats && (
            <div className="metrics">
              {Object.entries(data.stats).map(([key, count]) => (
                <div key={key}>
                  <strong>{count}</strong>
                  {tabs[key === "requests" ? "quotes" : key]}
                </div>
              ))}
            </div>
          )}
          <nav className="flex flex-wrap gap-5 my-10">
            {Object.entries(tabs).map(([key, name]) => (
              <button
                key={key}
                aria-pressed={key === tab}
                onClick={() => {
                  choose(key);
                  say("");
                }}
              >
                {name}
              </button>
            ))}
          </nav>
          <h2>{tabs[tab]}</h2>
          {tab === "profile" && (
            <>
              <form onSubmit={handle("profile")}>
                {company(user.company)}
                <label>
                  {t("Téléphone", "Phone")}
                  <input
                    name="phone"
                    defaultValue={user.phone}
                    maxLength={30}
                  />
                </label>
                {submit()}
              </form>
              <small>ID · {user.id}</small>
            </>
          )}
          {tab === "quotes" &&
            data.quotes.map((q) => (
              <article key={q.id}>
                <h3>
                  {q.company} · <em>{status[q.stage]}</em>
                </h3>
                <small>
                  {date(q.created)} · {q.id}
                </small>
                <p>{q.email}</p>
                <p>{q.details}</p>
                {q.items.map((item, index) => (
                  <Line key={index} item={item} en={en} />
                ))}
                {q.cents && (
                  <div className="proposal">
                    <small>
                      {t(
                        "Offre en CAD avant taxes · version",
                        "CAD offer before tax · version",
                      )}{" "}
                      {q.revision}
                    </small>
                    <strong>{money(q.cents)}</strong>
                  </div>
                )}
                {q.history && (
                  <details className="timeline">
                    <summary>{t("Historique", "History")}</summary>
                    {q.history.map((h) => (
                      <p key={h.id}>
                        {date(h.created)} · {status[h.stage]}{" "}
                        {h.cents && money(h.cents)}
                      </p>
                    ))}
                  </details>
                )}
                {q.owner === user.id && q.stage === "priced" && q.cents && (
                  <form
                    onSubmit={handle("decide", {
                      id: q.id,
                      revision: q.revision,
                    })}
                  >
                    <label>
                      {t("Décision sans paiement", "Decision without payment")}
                      <select name="decision" required defaultValue="">
                        <option value="" disabled>
                          —
                        </option>
                        <option value="yes">{t("Accepter", "Accept")}</option>
                        <option value="no">{t("Refuser", "Decline")}</option>
                      </select>
                    </label>
                    {submit(t("Confirmer ma décision", "Confirm my decision"))}
                  </form>
                )}
                {admin && (
                  <>
                    {["new", "contacted"].includes(q.stage) && (
                      <form onSubmit={handle("lead", { id: q.id })}>
                        {stage(q.stage, ["new", "contacted", "closed"])}
                        {submit()}
                      </form>
                    )}
                    {!q.owner && (
                      <p>
                        {t(
                          "Demande invitée · suivi manuel par courriel.",
                          "Guest request · follow up manually by email.",
                        )}
                      </p>
                    )}
                    {q.owner &&
                      ["new", "contacted", "priced"].includes(q.stage) &&
                      !data.orders.some((o) => o.quote === q.id) && (
                        <form
                          key={q.revision}
                          onSubmit={handle("offer", {
                            id: q.id,
                            revision: q.revision,
                          })}
                        >
                          <label>
                            {t(
                              "Total avant taxes en cents CAD",
                              "Pre-tax total in CAD cents",
                            )}
                            <input
                              name="cents"
                              type="number"
                              required
                              min="1"
                              max="99999999"
                              defaultValue={q.cents ?? ""}
                            />
                          </label>
                          {submit(
                            t("Publier dans le compte", "Publish to account"),
                          )}
                        </form>
                      )}
                    {q.stage === "accepted" &&
                      !data.orders.some((o) => o.quote === q.id) && (
                        <form onSubmit={handle("order", { id: q.id })}>
                          {supplier()}
                          {submit(t("Créer la commande", "Create order"))}
                        </form>
                      )}
                  </>
                )}
              </article>
            ))}
          {tab === "orders" &&
            data.orders.map((o) => (
              <article key={o.id}>
                <h3>{status[o.stage]}</h3>
                <small>
                  {date(o.created)} · {o.id}
                </small>
                <p>
                  {tabs.quotes} · {o.quote}
                </p>
                <p>{o.tracking}</p>
                {admin && (
                  <>
                    <form onSubmit={handle("track", { id: o.id })}>
                      {stage(
                        o.stage,
                        steps.slice(
                          steps.indexOf(o.stage),
                          steps.indexOf(o.stage) + 2,
                        ),
                      )}
                      <label>
                        {t("Suivi", "Tracking")}
                        <input name="tracking" defaultValue={o.tracking} />
                      </label>
                      {submit()}
                    </form>
                    <form onSubmit={handle("invoice", { id: o.id })}>
                      <label>
                        {t("Montant en cents CAD", "Amount in CAD cents")}
                        <input
                          type="number"
                          name="cents"
                          min="1"
                          max="99999999"
                          required
                        />
                      </label>
                      <label>
                        Type
                        <select name="deposit">
                          <option value="true">
                            {t("Acompte", "Deposit")}
                          </option>
                          <option value="false">{t("Solde", "Balance")}</option>
                        </select>
                      </label>
                      {submit(t("Préparer un brouillon", "Prepare draft"))}
                    </form>
                  </>
                )}
              </article>
            ))}
          {tab === "invoices" &&
            data.invoices.map((i) => (
              <article key={i.id}>
                <h3>
                  {t("Brouillon", "Draft")} ·{" "}
                  {i.deposit ? t("Acompte", "Deposit") : t("Solde", "Balance")}
                </h3>
                <p>
                  {(i.cents / 100).toLocaleString(en ? "en-CA" : "fr-CA", {
                    style: "currency",
                    currency: "CAD",
                  })}
                </p>
                <small>
                  {date(i.created)} · {i.id}
                </small>
                <p>
                  {tabs.orders} · {i.purchase}
                </p>
              </article>
            ))}
          {tab === "designs" &&
            data.designs.map((d) => (
              <article key={d.id}>
                <Line item={d.item} en={en} />
                <button
                  onClick={() => {
                    try {
                      saveCart([...cart(), d.item]);
                      location.assign(url(en, "cart"));
                    } catch (error) {
                      say(notice(error, en));
                    }
                  }}
                >
                  {t("Ajouter au panier", "Add to cart")}
                </button>
              </article>
            ))}
          {tab === "subscriptions" && (
            <>
              <p>
                {t(
                  "Demande de service récurrent à étudier avec le studio. Aucun renouvellement automatique ni prélèvement.",
                  "Request a recurring service for studio review. No automatic renewal or charge.",
                )}
              </p>
              {!admin && (
                <form onSubmit={handle("subscription")}>
                  <label>
                    {t(
                      "Service et fréquence souhaités",
                      "Requested service and frequency",
                    )}
                    <input name="plan" maxLength={100} required />
                  </label>
                  {submit(t("Soumettre la demande", "Submit request"))}
                </form>
              )}
              {data.subscriptions.map((sub) => (
                <article key={sub.id}>
                  <h3>{sub.plan}</h3>
                  <p>{status[sub.status]}</p>
                  {admin && (
                    <small>
                      {data.clients.find((c) => c.id === sub.owner)?.email ??
                        sub.owner}
                    </small>
                  )}
                  {admin && sub.status === "draft" && (
                    <form onSubmit={handle("review", { id: sub.id })}>
                      {submit(t("Marquer comme étudiée", "Mark as reviewed"))}
                    </form>
                  )}
                  {sub.owner === user.id && sub.status !== "withdrawn" && (
                    <form onSubmit={handle("withdraw", { id: sub.id })}>
                      {submit(t("Retirer la demande", "Withdraw request"))}
                    </form>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === "cards" && (
            <>
              <p>
                {t(
                  "Créez une carte par membre de votre entreprise. Inscrivez une récompense avec un nombre de points négatif.",
                  "Create one card per member of your business. Record a reward using negative points.",
                )}
              </p>
              <form onSubmit={handle("card")}>
                <label>
                  {t("Identifiant du membre", "Member reference")}
                  <input name="label" maxLength={60} required />
                </label>
                {submit(t("Créer la carte", "Create card"))}
              </form>
              {data.cards.map((c) => (
                <article key={c.id}>
                  <h3>
                    {c.label} · {c.points} points
                  </h3>
                  {c.revoked ? (
                    <p>{t("Carte révoquée", "Revoked card")}</p>
                  ) : (
                    <>
                      <Code id={c.id} />
                      <small>{c.id}</small>
                      {c.club ? (
                        <a href={(en ? "/en" : "") + "/loyalty-studio"}>
                          Loyalty Studio ↗
                        </a>
                      ) : (
                        <form onSubmit={handle("points", { id: c.id })}>
                          <label>
                            Points ±
                            <input
                              name="delta"
                              type="number"
                              min="-10000"
                              max="10000"
                              required
                            />
                          </label>
                          <label>
                            {t("Motif ou récompense", "Reason or reward")}
                            <input name="reason" required maxLength={80} />
                          </label>
                          {submit()}
                        </form>
                      )}
                      <details className="timeline">
                        <summary>
                          {t("Révoquer la carte", "Revoke card")}
                        </summary>
                        <form onSubmit={handle("revoke", { id: c.id })}>
                          <p>
                            {t(
                              "Le solde sera bloqué définitivement.",
                              "The balance will be locked permanently.",
                            )}
                          </p>
                          {submit(
                            t("Confirmer la révocation", "Confirm revocation"),
                          )}
                        </form>
                      </details>
                    </>
                  )}
                  {data.entries
                    .filter((e) => e.card === c.id)
                    .map((e) => (
                      <p key={e.id}>
                        {date(e.created)} · {e.delta} · {e.reason}
                      </p>
                    ))}
                </article>
              ))}
            </>
          )}
          {admin &&
            tab === "clients" &&
            data.clients.map((c) => (
              <article key={c.id}>
                <p>
                  {c.email} · {c.phone}
                </p>
                <form onSubmit={handle("client", { id: c.id })}>
                  {company(c.company)}
                  {submit()}
                </form>
              </article>
            ))}
          {admin && tab === "suppliers" && (
            <>
              <form onSubmit={handle("supplier")}>
                {company()}
                {email()}
                {submit(t("Ajouter", "Add"))}
              </form>
              {data.suppliers.map((s) => (
                <article key={s.id}>
                  <form onSubmit={handle("supplier", { id: s.id })}>
                    {company(s.company)}
                    {email(s.email)}
                    {submit()}
                  </form>
                </article>
              ))}
            </>
          )}
          {admin &&
            tab === "products" &&
            products.map((p) => {
              const settings = data.catalog.find((r) => r.id === p.id);
              return (
                <article key={p.id}>
                  <h3>{p[en ? "en" : "fr"]}</h3>
                  <form onSubmit={handle("product", { id: p.id })}>
                    {supplier(settings?.supplier)}
                    <label>
                      {t(
                        "Prix unitaire indicatif en cents CAD · vide pour prix sur demande",
                        "Estimated unit price in CAD cents · leave blank for quote only",
                      )}
                      <input
                        type="number"
                        name="unit"
                        min="1"
                        max="99999999"
                        defaultValue={settings?.unit ?? ""}
                      />
                    </label>
                    <label>
                      {t("Disponibilité", "Availability")}
                      <select
                        name="active"
                        defaultValue={String(settings?.active ?? true)}
                      >
                        <option value="true">
                          {t("Disponible", "Available")}
                        </option>
                        <option value="false">{t("Suspendu", "Paused")}</option>
                      </select>
                    </label>
                    {submit()}
                  </form>
                </article>
              );
            })}
          {["quotes", "orders", "designs", "invoices", "clients"].includes(
            tab,
          ) &&
            !data[
              tab as "quotes" | "orders" | "designs" | "invoices" | "clients"
            ]?.length && (
              <p>{t("Aucun élément pour le moment.", "No records yet.")}</p>
            )}
        </>
      )}
    </section>
  );
}
