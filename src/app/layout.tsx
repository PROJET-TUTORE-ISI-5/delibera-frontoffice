import type { Metadata, Viewport } from "next";

import "@fontsource-variable/inter";
import "./globals.css";

import { Fournisseurs } from "@/components/fournisseurs";
import { Toaster } from "@/components/ui/toast";
import { SCRIPT_THEME } from "@/lib/theme/theme";

export const metadata: Metadata = {
  title: { default: "Delibera", template: "%s · Delibera" },
  description: "Plateforme de délibération des étudiants",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#1745e8",
};

export default function RacineLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning : le script du thème pose la classe `dark` avant React (fiche 0018).
    <html lang="fr" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full">
        <Fournisseurs>{children}</Fournisseurs>
        <Toaster />
      </body>
    </html>
  );
}
