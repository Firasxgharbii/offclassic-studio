import Account from "@/components/Account";
import { Catalogue, Cart, Product } from "@/components/Shop";
import Reveal from "@/components/Reveal";
import Signature from "@/components/Signature";
import Menu from "@/components/Menu";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { departments, email, origin, pages, products, url } from "@/catalog";
import Quote from "@/components/Quote";

type Props = PageProps<"/[[...path]]">;
export function generateStaticParams() {
  return pages.flatMap((slug) =>
    [false, true].map((en) => ({
      path: url(en, slug).split("/").filter(Boolean),
    })),
  );
}

async function context(params: Props["params"]) {
  const { path = [] } = await params;
  const en = path[0] === "en";
  const slug = path.slice(en ? 1 : 0).join("/");
  if (!pages.includes(slug)) notFound();
  const department = departments.find((d) => d.slug === slug);
  const lang: "en" | "fr" = en ? "en" : "fr";
  const catalogue = "Catalogue";
  const quote = en ? "Request a quote" : "Demander une soumission";
  const product = products.find((p) => "product/" + p.id === slug);
  const title = product
    ? product[lang]
    : slug === "account"
      ? en
        ? "Account"
        : "Compte"
      : slug === "cart"
        ? en
          ? "Cart"
          : "Panier"
        : department
          ? "OffClassic " + department.name
          : slug === "quote"
            ? quote
            : slug
              ? catalogue
              : "OffClassic Studio";
  const description =
    department?.[lang][0] ??
    (en
      ? "Custom apparel, print, digital solutions and media production for businesses across Canada."
      : "Vêtements personnalisés, impression, solutions numériques et production média pour les entreprises au Canada.");
  return { en, slug, department, lang, catalogue, quote, title, description };
}

export async function generateMetadata({ params }: Props) {
  const { en, slug, title, description } = await context(params);
  return {
    robots: ["cart", "account"].includes(slug) ? { index: false } : undefined,
    metadataBase: new URL(origin),
    title: title + (slug ? " | OffClassic Studio" : " — Canada"),
    description,
    alternates: {
      canonical: url(en, slug),
      languages: { "fr-CA": url(false, slug), "en-CA": url(true, slug) },
    },
    openGraph: {
      title,
      description,
      locale: en ? "en_CA" : "fr_CA",
      images: ["/form.webp"],
    },
  };
}

export default async function Page({ params }: Props) {
  const { en, slug, department, lang, catalogue, quote, title, description } =
    await context(params);
  const home = url(en),
    request = url(en, "quote"),
    heading = en ? "Our departments" : "Nos départements";
  const links = (
    <>
      <a href={home} aria-current={!slug ? "page" : undefined}>
        {en ? "Home" : "Accueil"}
      </a>
      <a href={home + "#departments"}>
        {en ? "Departments" : "Départements"} ↓
      </a>
      <a
        href={url(en, "catalogue")}
        aria-current={slug === "catalogue" ? "page" : undefined}
      >
        {catalogue}
      </a>
      <a href={url(en, "account")}>{en ? "Account" : "Compte"}</a>
      <a href={url(en, "cart")}>{en ? "Cart" : "Panier"}</a>
      <a href="#contact">Contact</a>
    </>
  );
  const action = (
    <a className="pill" href={request}>
      {quote} <span>↗</span>
    </a>
  );
  return (
    <>
      <a href="#main" className="skip">
        {en ? "Skip to content" : "Aller au contenu"}
      </a>
      <header>
        <div className="wrap flex items-center justify-between gap-5">
          <a
            aria-label="OffClassic Studio"
            className="logo flex items-center"
            href={home}
          >
            <Signature />
          </a>
          <nav className="hidden xl:flex gap-5">{links}</nav>
          <div className="flex items-center gap-6">
            <a href={url(!en, slug)} hrefLang={en ? "fr" : "en"}>
              {en ? "FR" : "EN"}
            </a>
            <div className="hidden sm:block">{action}</div>
            <Menu>
              {links}
              {action}
            </Menu>
          </div>
        </div>
      </header>
      <main id="main">
        <Reveal />
        {!slug && (
          <section className="hero wrap">
            <div className="relative z-1">
              <div className="tag">
                <i /> {en ? "Creative studio" : "Studio créatif"} B2B &nbsp; /
                &nbsp; Canada
              </div>
              <h1>
                <span>{en ? "Beyond the" : "Au-delà de"}</span>{" "}
                <em>{en ? "Ordinary." : "l’ordinaire."}</em>
              </h1>
              <p>{description}</p>
              <div className="flex flex-wrap gap-3 mt-8">
                <a className="pill" href="#departments">
                  {en ? "Explore departments" : "Explorer les départements"}{" "}
                  <span>↓</span>
                </a>
                <a className="pill outlineBtn" href={request}>
                  {quote} <span>↗</span>
                </a>
              </div>
            </div>
            <Image
              alt=""
              className="art"
              src="/form.webp"
              width={1500}
              height={1500}
              preload
              unoptimized
            />
          </section>
        )}
        {slug === "account" ? (
          <Account en={en} />
        ) : slug.startsWith("product/") ? (
          <Product id={slug.slice(8)} en={en} />
        ) : slug === "cart" ? (
          <Cart en={en} />
        ) : slug === "quote" ? (
          <section className="wrap inner">
            <h1>
              {en ? "Request a" : "Demander une"}{" "}
              <em>{en ? "quote" : "soumission"}</em>
            </h1>
            <Suspense>
              <Quote en={en} />
            </Suspense>
          </section>
        ) : (
          <section className="paper" id="departments">
            <div className="wrap">
              <div className="flex items-center justify-between gap-4 mb-10">
                {slug ? (
                  <h1>
                    {department ? (
                      <>
                        OffClassic <em>{department.name}</em>
                      </>
                    ) : (
                      title
                    )}
                  </h1>
                ) : (
                  <h2>
                    {heading.split(" ")[0]} <em>{heading.split(" ")[1]}</em>
                  </h2>
                )}
                {!slug && (
                  <a className="more" href={url(en, "catalogue")}>
                    {en ? "Full catalogue" : "Tout le catalogue"} ↗
                  </a>
                )}
              </div>
              {department && <p className="mb-10">{description}</p>}
              {slug ? (
                <Catalogue en={en} category={department?.slug} />
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {departments.map((d, index) => (
                    <article className="card" key={d.slug}>
                      <div className="flex justify-between items-center">
                        <svg
                          width="38"
                          height="38"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.45"
                          strokeLinejoin="round"
                          aria-hidden
                        >
                          <path d={d.icon} />
                        </svg>
                        <span className="font-mono text-sm">
                          / 0{index + 1}
                        </span>
                      </div>
                      <h3>
                        <a href={url(en, d.slug)}>
                          OffClassic <em>{d.name}</em> <span>↗</span>
                        </a>
                      </h3>
                      <p>{d[lang].slice(1).join(" · ")}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
        <p className="motto">
          {(en ? "The Art of Being Different." : "L’art d’être différent.")
            .split(" ")
            .map((word, index) => (
              <span key={word} style={{ animationDelay: index * 90 + "ms" }}>
                {word}{" "}
              </span>
            ))}
        </p>
      </main>
      <footer
        id="contact"
        className="wrap flex flex-wrap justify-between items-center gap-6 py-16"
      >
        <div>
          <a
            href={home}
            aria-label="OffClassic Studio"
            className="mb-6 block w-fit"
          >
            <Signature />
          </a>
          <a className="text-xl" href={"mailto:" + email}>
            {email}
          </a>
        </div>
        {slug === "quote" ? (
          <a href={home}>← {en ? "Home" : "Accueil"}</a>
        ) : (
          action
        )}
      </footer>
    </>
  );
}
