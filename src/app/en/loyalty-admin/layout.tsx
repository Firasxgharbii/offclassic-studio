import { fonts } from "@/fonts";
import "@/components/loyalty/studio.css";
export const metadata = {
  title: "OffClassic · Administration",
  robots: { index: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-CA">
      <body className={fonts}>{children}</body>
    </html>
  );
}
