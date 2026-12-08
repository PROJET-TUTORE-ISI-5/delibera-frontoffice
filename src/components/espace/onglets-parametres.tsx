import Link from "next/link";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { aUneDesPermissions, type CodePermission } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { lireMoi } from "@/modules/securite/serveur";

export type OngletParametres = "regles" | "parametres" | "ecole";

const ONGLETS: {
  valeur: OngletParametres;
  libelle: string;
  href: string;
  permissions: readonly CodePermission[];
}[] = [
  {
    valeur: "regles",
    libelle: "Règles de passage",
    href: ROUTES.regles,
    permissions: ["REGLE_GERER", "DOSSIER_CONSULTER"],
  },
  {
    valeur: "parametres",
    libelle: "Paramètres de délibération",
    href: ROUTES.parametres,
    permissions: ["PARAM_GERER"],
  },
  // M2 : l'administrateur d'école règle son école (SPEC.md du module ecoles).
  { valeur: "ecole", libelle: "École", href: ROUTES.parametresEcole, permissions: ["PARAM_GERER"] },
];

/**
 * Onglets de « Règles et paramètres » (maquette « Paramètres de l'école ») : chaque onglet est une
 * page (M4 pour les règles et les paramètres, M2 pour l'école). Seuls les onglets permis par le
 * rôle s'affichent ; l'API refuse de toute façon le reste. À placer sous <Suspense>.
 */
export async function OngletsParametres({ actif }: { actif: OngletParametres }) {
  const moi = await lireMoi();
  const visibles = ONGLETS.filter(
    (o) =>
      o.valeur === actif ||
      (aUneDesPermissions(moi, o.permissions) && (o.valeur !== "ecole" || moi.ecole)),
  );
  if (visibles.length < 2) return null;
  return (
    <Tabs value={actif}>
      <TabsList variant="underline" aria-label="Règles et paramètres">
        {visibles.map((o) => (
          <TabsTrigger key={o.valeur} value={o.valeur} asChild>
            <Link href={o.href}>{o.libelle}</Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
