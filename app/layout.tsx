import type { Metadata, Viewport } from "next";
import "@fontsource-variable/anek-devanagari/standard.css";
import "@fontsource-variable/anek-bangla/standard.css";
import "@fontsource-variable/anek-telugu/standard.css";
import "@fontsource-variable/anek-tamil/standard.css";
import "@fontsource-variable/anek-kannada/standard.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Likha Hai? Check a promise before you sign",
  description: "Say what the insurance agent promised. See the line in the policy that agrees, or says otherwise.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffe14d" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}
