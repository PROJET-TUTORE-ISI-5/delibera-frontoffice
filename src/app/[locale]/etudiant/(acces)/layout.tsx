import { CadreAuthentification } from "@/modules/securite/composants/cadre-authentification";

/** Connexion et activation de l'espace étudiant (décision 0048 de l'API). */
export default function AccesEtudiantLayout({ children }: LayoutProps<"/[locale]/etudiant">) {
  return <CadreAuthentification>{children}</CadreAuthentification>;
}
