"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { email, itemFor, products, url } from "@/catalog";
import { Line, useCart } from "./Shop";
import { send, notice } from "./api";

export default function Quote({ en }: { en: boolean }) {
  const selected = useSearchParams().get("item");
  const { items, change } = useCart();
  const [message, say] = useState("");
  const [saved, set] = useState("");
  const [busy, wait] = useState(false);
  const [draft, prepare] = useState("");
  const lang = en ? "en" : "fr";
  const label = (p: (typeof products)[number]) =>
    p.department + " — " + p[lang];
  const initial = products.find((p) => p.id === selected);
  const useBasket = !initial && items.length > 0;
  if (saved)
    return (
      <div role="status">
        <p>
          {en ? "Request saved. Reference" : "Demande enregistrée. Référence"} ·{" "}
          {saved}
        </p>
        <a href={url(en, "catalogue")}>Catalogue ↗</a>
      </div>
    );
  return (
    <form
      className="grid gap-5 max-w-2xl"
      onChange={() => {
        prepare("");
        say("");
      }}
      onSubmit={async (e) => {
        e.preventDefault();
        const { product, company, details, contact, consent } =
          Object.fromEntries(new FormData(e.currentTarget));
        if (!useBasket && !product) {
          say(en ? "Choose a product." : "Choisissez un produit.");
          return;
        }
        const lines = useBasket
          ? items
          : [itemFor(products.find((p) => label(p) === product)!.id)];
        const body = [
          company,
          ...lines.map(
            (i) =>
              label(products.find((p) => p.id === i.id)!) +
              " " +
              i.size +
              " × " +
              i.qty,
          ),
          details,
        ].join("\n");
        if ((e.nativeEvent as SubmitEvent).submitter?.id === "mail") {
          prepare(
            "mailto:" +
              email +
              "?subject=" +
              encodeURIComponent(en ? "Quote" : "Soumission") +
              "&body=" +
              encodeURIComponent(body),
          );
          return;
        }
        wait(true);
        try {
          const result = await send({
            action: "quote",
            consent: consent === "on",
            company,
            email: contact,
            items: lines,
            details,
          });
          set(result.id!);
          if (useBasket) change([]);
        } catch (error) {
          say(notice(error, en));
        } finally {
          wait(false);
        }
      }}
    >
      {useBasket ? (
        <>
          {items.map((item, i) => (
            <Line key={i} item={item} en={en} />
          ))}
          <a href={url(en, "cart")}>
            {en ? "Edit cart" : "Modifier le panier"} ↗
          </a>
        </>
      ) : (
        <label>
          {en ? "Product or service" : "Produit ou service"}
          <select
            required
            name="product"
            defaultValue={initial ? label(initial) : ""}
          >
            <option value="">
              {en ? "Select an option" : "Choisir une option"}
            </option>
            {products.map((p) => (
              <option key={p.id}>{label(p)}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {en ? "Company" : "Entreprise"}
        <input
          name="company"
          required
          maxLength={80}
          autoComplete="organization"
        />
      </label>
      <label>
        {en ? "Email" : "Courriel"}
        <input
          name="contact"
          type="email"
          required
          maxLength={254}
          autoComplete="email"
        />
      </label>
      <label>
        {en
          ? "Project, quantities and timing"
          : "Projet, quantités et échéancier"}
        <textarea name="details" required maxLength={1000} rows={4} />
      </label>
      <p>
        {en
          ? "Saving records your contact details, project and any preview logos for review. Sign in before saving for account history. No email is sent."
          : "L’enregistrement conserve vos coordonnées, le projet et les logos d’aperçu pour étude. Connectez-vous avant l’enregistrement pour retrouver la demande dans votre compte. Aucun courriel envoyé."}
      </p>
      <label className="consent">
        <input type="checkbox" name="consent" required />
        {en
          ? "I agree to storage for the review of this request."
          : "J’accepte la conservation de ces données pour l’étude de ma demande."}
      </label>
      <button className="pill" disabled={busy}>
        {en ? "Save request" : "Enregistrer la demande"} →
      </button>
      <div role="status">{message}</div>
      <button id="mail" formNoValidate disabled={busy}>
        {en
          ? "Prepare email instead (text only)"
          : "Préparer plutôt un courriel (texte seul)"}
      </button>
      {draft && (
        <a href={draft}>{en ? "Open email app" : "Ouvrir la messagerie"} ↗</a>
      )}
    </form>
  );
}
