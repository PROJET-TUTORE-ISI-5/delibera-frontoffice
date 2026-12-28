import { CadreAuthentification } from "@/modules/securite/composants/cadre-authentification";

/** Pages sans session : connexion, code, mot de passe oublié, réinitialisation, activation. */
export default function PublicLayout({ children }: LayoutProps<"/[locale]">) {
  return <CadreAuthentification>{children}</CadreAuthentification>;
}
