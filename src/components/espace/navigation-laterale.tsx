"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";

import { SidebarGroup, SidebarMenu } from "@/components/ui/sidebar";
import { elementActif, NAVIGATION } from "@/lib/navigation";

import { CLASSE_GROUPE_MENU, ElementMenu } from "./element-menu";

/**
 * Menu latéral. Le serveur décide quelles entrées sont visibles (permissions de l'utilisateur) et
 * transmet leurs adresses ; ce composant les affiche et signale la page en cours. De 1 024 à
 * 1 279 px, la barre n'affiche que les icônes (noms en infobulle et pour les lecteurs d'écran).
 */
export function NavigationLaterale({ hrefs }: { hrefs: readonly string[] }) {
  const t = useTranslations("navigation");
  const chemin = usePathname();
  const actif = elementActif(chemin, hrefs);

  return NAVIGATION.map((groupe) => {
    const elements = groupe.elements.filter((e) => hrefs.includes(e.href));
    if (elements.length === 0) return null;
    return (
      <SidebarGroup
        key={groupe.cle}
        label={t(`groupes.${groupe.cle}`)}
        className={CLASSE_GROUPE_MENU}
      >
        <SidebarMenu aria-label={t(`groupes.${groupe.cle}`)}>
          {elements.map(({ href, cle, icone }) => (
            <ElementMenu
              key={href}
              href={href}
              libelle={t(`elements.${cle}`)}
              icone={icone}
              actif={href === actif}
            />
          ))}
        </SidebarMenu>
      </SidebarGroup>
    );
  });
}
