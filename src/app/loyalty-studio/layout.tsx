import { fonts } from "@/fonts";
import "@/components/loyalty/studio.css";
export const metadata = {
  manifest: "/oc-fr.webmanifest",
  title: "OffClassic Loyalty Studio",
  robots: { index: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr-CA">
      <body className={fonts}>{children}</body>
    </html>
  );
}
