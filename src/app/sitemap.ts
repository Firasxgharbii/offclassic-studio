import {origin, routes, url} from "@/catalog";
export default function sitemap() {
  return routes.flatMap(slug => [false,true].map(en => ({url: origin + url(en,slug)})));
}
