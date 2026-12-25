import { origin, publicRoutes, url } from "@/catalog";
export default function sitemap() {
  return publicRoutes.flatMap((slug) =>
    [false, true].map((en) => ({ url: origin + url(en, slug) })),
  );
}
