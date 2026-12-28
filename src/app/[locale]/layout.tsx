import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import "@fontsource-variable/inter";
import "../globals.css";

import { Fournisseurs } from "@/components/fournisseurs";
import { Toaster } from "@/components/ui/toast";
import { estLangue, LANGUES } from "@/i18n/langues";
import { SCRIPT_THEME } from "@/lib/theme/theme";

/**
 * Layout racine, sous le segment [locale] que le proxy pose en interne (décision 0019) : l'URL
 * visible reste sans langue. Les deux langues sont connues à la construction.
 */
export function generateStaticParams() {
  return LANGUES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadonnees");
  return {
    title: { default: "Delibera", template: "%s · Delibera" },
    description: t("description"),
    robots: { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#1745e8",
};

export default async function RacineLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!estLangue(locale)) notFound();
  return (
    // suppressHydrationWarning : le script du thème pose la classe `dark` avant React (fiche 0018).
    <html lang={locale} className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full">
        <NextIntlClientProvider>
          <Fournisseurs>{children}</Fournisseurs>
          <Toaster />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
