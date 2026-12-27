import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anek-devanagari/standard.css";
import "@fontsource-variable/anek-bangla/standard.css";
import "@fontsource-variable/anek-telugu/standard.css";
import "@fontsource-variable/anek-tamil/standard.css";
import "@fontsource-variable/anek-kannada/standard.css";
import "./globals.css";

const title = "Likha Hai? Check a promise before you sign";
const description = "Say what the insurance agent promised. See the line in the policy that agrees, or says otherwise.";

export const metadata: Metadata = {
  metadataBase: new URL("https://likha-hai-delta.vercel.app"),
  title,
  description,
  openGraph: { title, description, siteName: "Likha Hai?", type: "website", url: "/", images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "The app shows ₹1 lakh said and ₹10 lakh written" }] },
  twitter: { card: "summary_large_image", title, description, images: ["/share.jpg"] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffe14d" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}
