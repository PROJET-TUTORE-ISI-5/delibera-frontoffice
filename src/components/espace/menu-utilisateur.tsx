"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

import { NavUser } from "@/components/ui/nav-user";
import { ROUTES } from "@/lib/routes";
import { basculerTheme } from "@/lib/theme/use-theme";
import { retirerPushWeb } from "@/modules/push/actions";
import { retirerALaDeconnexion } from "@/modules/push/navigateur";
import { deconnecter } from "@/modules/securite/actions";

/**
 * Utilisateur connecté dans la barre supérieure : « Mon compte » (entrée « Mon profil » de NavUser),
 * « Changer de thème » (bascule clair / sombre, fiche 0018) et la déconnexion (CU00).
 */
export function MenuUtilisateur({
  nom,
  role,
  email,
}: {
  nom: string;
  role: string;
  email: string;
}) {
  const t = useTranslations("utilisateur");
  const router = useRouter();
  const [, demarrer] = useTransition();
  return (
    <NavUser
      name={nom}
      role={role}
      email={email}
      compact
      inverse
      labels={{ profile: t("monProfil"), theme: t("changerTheme"), logout: t("seDeconnecter") }}
      onProfile={() => router.push(ROUTES.monCompte)}
      onToggleTheme={basculerTheme}
      onLogout={() =>
        demarrer(async () => {
          // Session encore valable : la personne suivante ne reçoit pas ces notifications.
          await retirerALaDeconnexion(retirerPushWeb);
          await deconnecter();
        })
      }
    />
  );
}
