import { CoquilleEtudiant } from "@/modules/portail/etudiant/composants/coquille-etudiant";
import { lireMoiEtudiant } from "@/modules/portail/etudiant/serveur";

/** Espace étudiant (décision 0048 de l'API) : sa session, ses résultats publiés. */
export default async function EspaceEtudiantLayout({
  children,
}: LayoutProps<"/[locale]/etudiant">) {
  const moi = await lireMoiEtudiant();
  return <CoquilleEtudiant moi={moi}>{children}</CoquilleEtudiant>;
}
