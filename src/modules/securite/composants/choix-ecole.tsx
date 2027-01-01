import { useTranslations } from "next-intl";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { EcoleAccessible } from "../types";
import { EnTeteEcran } from "./elements";

/**
 * Liste des écoles du compte, chacune avec un lien vers son adresse (décision 0053 de l'API). Une
 * école sans adresse s'ouvre ici, dans l'espace de la session.
 */
export function ChoixEcole({
  ecoles,
  basePath,
}: {
  ecoles: Array<EcoleAccessible & { active?: boolean }>;
  basePath: string;
}) {
  const t = useTranslations("adresseEcole");
  return (
    <div className="flex flex-col gap-4">
      <EnTeteEcran titre={t("titre")}>
        <p>{t("introduction")}</p>
      </EnTeteEcran>
      <ul className="flex flex-col gap-2">
        {ecoles.map((ecole) => (
          <li
            key={ecole.id}
            className="flex items-center justify-between gap-3 rounded-(--radius-row) border border-border-subtle p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-fg-primary">{ecole.nom}</p>
              <p className="flex items-center gap-2 text-sm text-fg-tertiary">
                {ecole.code}
                {ecole.active ? <Badge variant="neutral">{t("active")}</Badge> : null}
              </p>
            </div>
            {ecole.adresse ? (
              <a
                href={`${ecole.adresse}${basePath}/`}
                className={cn(buttonVariants({ variant: "primary", size: "sm" }), "shrink-0")}
              >
                {t("ouvrir")}
              </a>
            ) : ecole.active ? (
              <Link
                href={ROUTES.deliberations}
                className={cn(buttonVariants({ variant: "secondary", size: "sm" }), "shrink-0")}
              >
                {t("sansAdresse")}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
