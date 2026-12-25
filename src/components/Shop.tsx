"use client";
import { useState, useEffect } from "react";
import {
  Item,
  products,
  departments,
  colors,
  sizes,
  itemFor,
  url,
} from "@/catalog";
import { send, notice } from "./api";

const storage = "studio-cart-v1";
export function cart(): Item[] {
  return JSON.parse(sessionStorage.getItem(storage) ?? "[]");
}
export function saveCart(items: Item[]) {
  if (items.length > 20) throw Error("400");
  sessionStorage.setItem(storage, JSON.stringify(items));
}
function useCatalog() {
  const [catalog, set] = useState<
    { id: string; active: boolean; unit: number | null }[]
  >([]);
  useEffect(() => {
    fetch("/api/studio?catalog")
      .then((r) => r.json())
      .then((data) => set(data.catalog ?? []))
      .catch(() => {});
  }, []);
  return catalog;
}
export function Preview({ item }: { item: Item }) {
  const p = products.find((p) => p.id === item.id)!;
  const hoodie = p.id === "wear0";
  const tote = p.id === "print5";
  const mug = p.id === "print6";
  const box = p.id === "print3";
  const width = item.scale * 0.75;
  const x = 50 + (item.x - 50) * 0.43;
  const y = 50 + (item.y - 50) * 0.58;
  return (
    <svg className="preview" viewBox="0 0 100 100" aria-hidden>
      <g
        stroke="#98948c"
        strokeWidth=".32"
        fill={item.color}
        strokeLinejoin="round"
      >
        {!p.physical ? (
          <path
            d={p.icon}
            transform="translate(20 20) scale(2.5)"
            stroke="#232323"
            strokeWidth=".7"
            fill="none"
          />
        ) : p.category === "wear" ? (
          <>
            {hoodie && <path d="M35 20Q36 4 50 4T65 20L50 32Z" />}
            <path
              d={
                hoodie
                  ? "M37 17L18 25 5 81 19 85 28 51 27 91H73L72 51 81 85 95 81 82 25 63 17Q50 29 37 17Z"
                  : "M39 12L19 20 5 42 20 51 27 40V90H73V40L80 51 95 42 81 20 61 12Q50 28 39 12Z"
              }
            />
            <path d="M27 86H73 M20 21L27 40M80 21L73 40" fill="none" />
            {hoodie ? (
              <path d="M45 22V36M55 22V36M37 66H63L69 80H31Z" fill="none" />
            ) : p.id === "wear2" ? (
              <path d="M39 12L35 27 46 23 50 30 54 23 65 27 61 12Q50 28 39 12Z" />
            ) : (
              <path d="M35 14Q50 35 65 14" fill="none" />
            )}
          </>
        ) : tote ? (
          <>
            <path
              d="M34 36V20a16 16 0 1 1 32 0V36"
              fill="none"
              strokeWidth="3"
            />
            <path d="M17 26H83L79 92H21Z" />
          </>
        ) : mug ? (
          <>
            <path
              d="M74 31Q99 29 92 51Q89 64 74 64"
              fill="none"
              strokeWidth="5"
            />
            <rect x="20" y="20" width="57" height="60" rx="6" />
          </>
        ) : box ? (
          <path d="M12 27L26 16H90V65L76 80H12ZM12 27H76V80M76 27L90 16" />
        ) : ["print1", "print2"].includes(p.id) ? (
          <rect x="21" y="9" width="58" height="82" />
        ) : (
          <rect
            x="7"
            y="23"
            width="86"
            height="54"
            rx={p.category === "loyalty" ? 5 : 1}
          />
        )}
      </g>
      {item.logo && (
        <image
          href={item.logo}
          x={x - width / 2}
          y={y - width / 2}
          width={width}
          height={width}
        />
      )}
    </svg>
  );
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function Catalogue({
  en,
  category = "",
}: {
  en: boolean;
  category?: string;
}) {
  const lang = en ? "en" : "fr";
  const [search, find] = useState("");
  const [filter, set] = useState(category);
  const inactive = useCatalog()
    .filter((p) => !p.active)
    .map((p) => p.id);
  const list = products.filter(
    (p) =>
      (!filter || p.category === filter) &&
      normalize(p[lang] + " " + p.department).includes(normalize(search)) &&
      !inactive.includes(p.id),
  );
  return (
    <>
      <div className="grid sm:grid-cols-2 gap-5 mb-6">
        <label>
          {en ? "Search" : "Recherche"}
          <input
            type="search"
            value={search}
            onChange={(e) => find(e.target.value)}
            placeholder={en ? "Name or department" : "Nom ou département"}
          />
        </label>
        {!category && (
          <label>
            {en ? "Category" : "Catégorie"}
            <select onChange={(e) => set(e.target.value)} value={filter}>
              <option value="">{en ? "All" : "Toutes"}</option>
              {departments.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div aria-live="polite" className="mb-6">
        {list.length} {en ? "results" : "résultats"}
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {list.map((p) => (
          <article className="listing" key={p.id}>
            <a href={url(en, "product/" + p.id)}>
              <Preview item={itemFor(p.id)} />
              <h3>
                {p[lang]} <span>↗</span>
              </h3>
            </a>
            <a href={url(en, p.category)}>OffClassic {p.department}</a>
          </article>
        ))}
      </div>
    </>
  );
}

async function readLogo(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 3000000
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const ratio = Math.min(1, 160 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

export function Product({ id, en }: { id: string; en: boolean }) {
  const p = products.find((p) => p.id === id)!;
  const [item, set] = useState(itemFor(id));
  const [message, say] = useState("");
  const [loading, busy] = useState(false);
  const settings = useCatalog().find((row) => row.id === id);
  const lang = en ? "en" : "fr";
  const update = (values: Partial<Item>) => {
    set((current) => ({ ...current, ...values }));
    say("");
  };
  return (
    <section className="paper">
      <div className="wrap product">
        <div>
          <Preview item={item} />
          <small>
            {en
              ? "Illustrative preview. Specifications subject to approval."
              : "Aperçu indicatif. Caractéristiques à valider."}
          </small>
        </div>
        <div className="grid gap-5 content-start min-w-0">
          <a href={url(en, p.category)}>← OffClassic {p.department}</a>
          <h1>{p[lang]}</h1>
          <p>{departments.find((d) => d.slug === p.category)![lang][0]}</p>
          {p.physical && (
            <>
              <label>
                {en ? "Colour" : "Couleur"}
                <select
                  value={item.color}
                  onChange={(e) => update({ color: e.target.value })}
                >
                  {colors.map((c, i) => (
                    <option value={c} key={c}>
                      {
                        (en
                          ? ["Black", "Ivory", "Navy", "Clay", "White"]
                          : ["Noir", "Ivoire", "Marine", "Argile", "Blanc"])[i]
                      }
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Logo · PNG, JPEG, WebP · 3 {en ? "MB" : "Mo"} max
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={loading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    e.target.value = "";
                    busy(true);
                    try {
                      update({ logo: await readLogo(file) });
                    } catch {
                      say(
                        en
                          ? "Invalid or oversized image."
                          : "Image invalide ou trop volumineuse.",
                      );
                    } finally {
                      busy(false);
                    }
                  }}
                />
              </label>
              {item.logo && (
                <>
                  {(["x", "y", "scale"] as const).map((key, i) => (
                    <label key={key}>
                      {
                        [
                          en ? "Horizontal" : "Horizontale",
                          en ? "Vertical" : "Verticale",
                          en ? "Scale" : "Échelle",
                        ][i]
                      }{" "}
                      · {item[key]}
                      <input
                        type="range"
                        min={[25, 30, 5][i]}
                        max={[75, 70, 40][i]}
                        value={item[key]}
                        onChange={(e) => update({ [key]: +e.target.value })}
                      />
                    </label>
                  ))}
                  <button onClick={() => update({ logo: "" })}>
                    {en ? "Remove logo" : "Retirer le logo"}
                  </button>
                </>
              )}
            </>
          )}
          {p.category === "wear" && (
            <label>
              {en ? "Size" : "Taille"}
              <select
                value={item.size}
                onChange={(e) => update({ size: e.target.value })}
              >
                {sizes.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            {en ? "Quantity" : "Quantité"}
            <input
              type="number"
              min="1"
              max="10000"
              value={item.qty || ""}
              onChange={(e) => update({ qty: +e.target.value })}
            />
          </label>
          <div className="proposal" aria-live="polite">
            {settings?.unit &&
            settings.active &&
            Number.isInteger(item.qty) &&
            item.qty > 0 &&
            item.qty <= 10000 ? (
              <>
                <small>
                  {en
                    ? "Estimate before tax and shipping"
                    : "Estimation avant taxes et livraison"}{" "}
                  · CAD
                </small>
                <strong>
                  {((settings.unit * item.qty) / 100).toLocaleString(
                    en ? "en-CA" : "fr-CA",
                    { style: "currency", currency: "CAD" },
                  )}
                </strong>
              </>
            ) : (
              <small>{en ? "Pricing on request" : "Prix sur demande"}</small>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="pill"
              disabled={
                settings?.active === false ||
                loading ||
                item.qty < 1 ||
                item.qty > 10000 ||
                !Number.isInteger(item.qty)
              }
              onClick={() => {
                try {
                  saveCart([...cart(), item]);
                  location.assign(url(en, "cart"));
                } catch {
                  say(
                    en
                      ? "Cart unavailable or full (20 items)."
                      : "Panier indisponible ou plein (20 articles).",
                  );
                }
              }}
            >
              {settings?.active === false
                ? en
                  ? "Unavailable"
                  : "Indisponible"
                : en
                  ? "Add to cart"
                  : "Ajouter au panier"}{" "}
              ↗
            </button>
            {p.physical && (
              <button
                disabled={loading}
                onClick={async () => {
                  try {
                    await send({ action: "design", item });
                    say(en ? "Design saved." : "Design enregistré.");
                  } catch (error) {
                    say(notice(error, en));
                  }
                }}
              >
                {en ? "Save to account" : "Enregistrer au compte"}
              </button>
            )}
          </div>
          <div role="status">{message}</div>
        </div>
      </div>
    </section>
  );
}

export function Line({ item, en }: { item: Item; en: boolean }) {
  const p = products.find((p) => p.id === item.id)!;
  return (
    <div className="line">
      <Preview item={item} />
      <a href={url(en, "product/" + item.id)}>
        {p[en ? "en" : "fr"]} · {item.size} × {item.qty}
      </a>
    </div>
  );
}
export function useCart() {
  const [items, set] = useState<Item[]>([]);
  useEffect(() => {
    Promise.resolve()
      .then(() => set(cart()))
      .catch(() => {});
  }, []);
  return {
    items,
    change: (next: Item[]) => {
      saveCart(next);
      set(next);
    },
  };
}
export function Cart({ en }: { en: boolean }) {
  const { items, change } = useCart();
  return (
    <section className="wrap inner">
      <h1>{en ? "Quote cart" : "Panier de soumission"}</h1>
      {!items.length && (
        <p>{en ? "Your cart is empty." : "Votre panier est vide."}</p>
      )}
      {items.map((item, i) => (
        <div key={i} className="cartline">
          <Line item={item} en={en} />
          <label>
            {en ? "Quantity" : "Quantité"}
            <input
              type="number"
              min="1"
              max="10000"
              value={item.qty}
              onChange={(e) => {
                const qty = +e.target.value;
                if (Number.isInteger(qty) && qty > 0 && qty <= 10000)
                  change(items.map((it, j) => (j === i ? { ...it, qty } : it)));
              }}
            />
          </label>
          <button onClick={() => change(items.filter((_, j) => i !== j))}>
            {en ? "Remove" : "Retirer"}
          </button>
        </div>
      ))}
      <div className="flex gap-6 items-center mt-8 flex-wrap">
        <a href={url(en, "catalogue")}>← Catalogue</a>
        {!!items.length && (
          <a className="pill" href={url(en, "quote")}>
            {en ? "Request a quote" : "Demander une soumission"} ↗
          </a>
        )}
      </div>
    </section>
  );
}
