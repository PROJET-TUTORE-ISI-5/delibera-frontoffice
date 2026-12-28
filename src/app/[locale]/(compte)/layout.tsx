import { CadreAuthentification } from "@/modules/securite/composants/cadre-authentification";

/**
 * Pages du compte hors de la coquille : changement de mot de passe imposé, « Vos accès » à la fin
 * de la première connexion.
 */
export default function CompteLayout({ children }: LayoutProps<"/[locale]">) {
  return <CadreAuthentification>{children}</CadreAuthentification>;
}
