import {fonts} from "@/fonts";
import "../globals.css";
export default async function Layout({children, params}: LayoutProps<"/[[...path]]">) {
  const en = (await params).path?.[0] === "en";
  return <html lang={en ? "en-CA" : "fr-CA"}><body className={fonts}>{children}</body></html>;
}
