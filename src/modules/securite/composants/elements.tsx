import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** Teinte de la pastille d'icône au-dessus du titre (charte : la couleur double le sens du texte). */
export type TonPastille = "brand" | "succes" | "danger" | "avertissement" | "neutre";

const TONS: Record<TonPastille, string> = {
  brand: "bg-brand-blue-soft text-brand-blue",
  succes: "bg-status-success-soft text-status-success",
  danger: "bg-status-danger-soft text-status-danger",
  avertissement: "bg-status-warning-soft text-badge-orange",
  neutre: "bg-bg-inset text-fg-secondary",
};

/** En-tête d'un écran d'authentification : pastille d'icône facultative, titre, description. */
export function EnTeteEcran({
  titre,
  icone,
  ton = "brand",
  children,
}: {
  titre: string;
  icone?: ReactNode;
  ton?: TonPastille;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {icone ? (
        <span
          aria-hidden
          className={cn(
            "mb-3 flex size-10 items-center justify-center rounded-full [&_svg]:size-[18px]",
            TONS[ton],
          )}
        >
          {icone}
        </span>
      ) : null}
      <h1 className="text-2xl leading-8 font-semibold tracking-tight text-fg-primary">{titre}</h1>
      {children ? <div className="text-sm leading-5 text-fg-tertiary">{children}</div> : null}
    </div>
  );
}

/** Lien discret « ← Retour à la connexion » (ou autre destination). */
export function LienRetour({
  href = ROUTES.connexion,
  children,
}: {
  href?: string;
  children?: ReactNode;
}) {
  const t = useTranslations("securite.connexion");
  return (
    <Link href={href} className={cn(buttonVariants({ variant: "ghost" }), "self-center")}>
      <ArrowLeft aria-hidden />
      {children ?? t("retour")}
    </Link>
  );
}

/** Mention discrète sous un formulaire (« Les comptes sont créés par l'administrateur… »). */
export function Mention({ children }: { children: ReactNode }) {
  return <p className="text-center text-xs text-fg-tertiary">{children}</p>;
}
