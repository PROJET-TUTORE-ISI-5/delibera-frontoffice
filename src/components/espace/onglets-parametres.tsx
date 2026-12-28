import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { aUneDesPermissions, type CodePermission } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { lireMoi } from "@/modules/securite/serveur";

export type OngletParametres = "regles" | "parametres" | "ecole";

const ONGLETS: {
  valeur: OngletParametres;
  href: string;
  permissions: readonly CodePermission[];
}[] = [
  {
    valeur: "regles",
    href: ROUTES.regles,
    permissions: ["REGLE_GERER", "DOSSIER_CONSULTER"],
  },
  {
    valeur: "parametres",
    href: ROUTES.parametres,
    permissions: ["PARAM_GERER"],
  },
  // M2 : l'administrateur d'école règle son école (SPEC.md du module ecoles).
  { valeur: "ecole", href: ROUTES.parametresEcole, permissions: ["PARAM_GERER"] },
];

/**
 * Onglets de « Règles et paramètres » (maquette « Paramètres de l'école ») : chaque onglet est une
 * page (M4 pour les règles et les paramètres, M2 pour l'école). Seuls les onglets permis par le
 * rôle s'affichent ; l'API refuse de toute façon le reste. À placer sous <Suspense>.
 */
export async function OngletsParametres({ actif }: { actif: OngletParametres }) {
  const [moi, t] = await Promise.all([lireMoi(), getTranslations("parametres.onglets")]);
  const visibles = ONGLETS.filter(
    (o) =>
      o.valeur === actif ||
      (aUneDesPermissions(moi, o.permissions) && (o.valeur !== "ecole" || moi.ecole)),
  );
  if (visibles.length < 2) return null;
  return (
    <Tabs value={actif}>
      <TabsList variant="underline" aria-label={t("liste")}>
        {visibles.map((o) => (
          <TabsTrigger key={o.valeur} value={o.valeur} asChild>
            <Link href={o.href}>{t(o.valeur)}</Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
