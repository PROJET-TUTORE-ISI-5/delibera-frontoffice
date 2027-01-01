import Link from "next/link";
import { useTranslations } from "next-intl";
import { redirect, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { lireTexte } from "@/i18n/serveur";
import { config } from "@/lib/config";
import { adresseCourante } from "@/lib/session/serveur";
import { cibleDepuisAdresseGenerale } from "@/modules/securite/adresse-generale";
import { AppShell, Topbar } from "@/components/ui/app-shell";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Separator } from "@/components/ui/separator";
import { Sidebar, SidebarContent, SidebarFooter } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { hrefsVisibles } from "@/lib/navigation";
import { aUneDesPermissions, estDansUnJury } from "@/lib/permissions";
import { ROUTES } from "@/lib/routes";
import { entreesSelecteur } from "@/modules/deliberation/navigation";
import { lireDeliberations } from "@/modules/deliberation/serveur";
import { urlLogo } from "@/modules/ecoles/logo";
import { lireEcoleCourante } from "@/modules/ecoles/serveur";
import type { DeliberationVue } from "@/modules/deliberation/types";
import { lireMoi } from "@/modules/securite/serveur";
import { libelleRole } from "@/modules/securite/types";

import { BoutonNotifications } from "./bouton-notifications";
import { ClocheNotifications } from "./cloche-notifications";
import { DialogueSessionExpiree } from "./dialogue-session-expiree";
import { MenuUtilisateur } from "./menu-utilisateur";
import { NavigationLaterale } from "./navigation-laterale";
import { RechercheGlobale } from "./recherche-globale";
import { FournisseurModeMenu } from "./element-menu";
import { SelecteurDeliberation } from "./selecteur-deliberation";
import { TiroirMenu } from "./tiroir-menu";
import { SelecteurEcole } from "./selecteur-ecole";

/**
 * Coquille de l'espace connecté (charte §6.3) : barre supérieure bleue avec le logo, l'école et
 * l'utilisateur ; menu latéral filtré par permissions ; contenu au centre.
 * Maquette Figma (composant Topbar maître, équipe « Delibera Plateform ») : l'école se regroupe
 * avec le logo à gauche (sigle, plus lisible qu'un nom complet centré, nom complet au survol),
 * séparée du logo par un filet vertical ; la cloche de notifications et l'utilisateur se regroupent
 * à droite, séparés eux aussi par un filet (décision 0015) ; la cloche est branchée sur M10
 * (décision 0016).
 * Tablette (revue « Adaptation tablette » de la maquette) : de 1 024 à 1 279 px, barre réduite à
 * ses icônes (64 px) ; sous 1 024 px, menu dans un tiroir ouvert par le bouton « Menu ».
 * Les parties qui lisent la session sont rendues sous <Suspense> (Cache Components) : la coquille
 * s'affiche tout de suite, l'école, l'utilisateur et le menu arrivent ensuite.
 */
export function CoquilleEspace({ children }: { children: React.ReactNode }) {
  const t = useTranslations();
  return (
    <AppShell
      topbar={
        <Topbar
          className="gap-5 px-5 shadow-(--shadow-row) sm:px-7"
          start={
            <>
              <TiroirMenu>
                <Suspense fallback={<SqueletteMenu />}>
                  <Menu />
                </Suspense>
              </TiroirMenu>
              <Link href={ROUTES.accueil} aria-label={t("navigation.accueil")}>
                <BrandLogo name="Delibera" inverse />
              </Link>
              <Separator orientation="vertical" className="h-6 bg-white/15" />
              <Suspense fallback={null}>
                <BadgeEcole />
              </Suspense>
            </>
          }
          end={
            <>
              <Suspense fallback={null}>
                <Recherche />
              </Suspense>
              <Suspense fallback={<BoutonNotifications disabled />}>
                <Cloche />
              </Suspense>
              <Separator orientation="vertical" className="h-6 bg-white/15" />
              <Suspense fallback={<Skeleton className="h-9 w-40 bg-white/20" />}>
                <Utilisateur />
              </Suspense>
            </>
          }
        />
      }
      sidebar={
        <Sidebar
          data-barre="reductible"
          className="hidden lg:flex lg:max-xl:w-16"
          aria-label={t("navigation.menuPrincipal")}
        >
          <SidebarContent className="barre-reduite:px-0">
            <FournisseurModeMenu mode="barre">
              <Suspense fallback={<SqueletteMenu />}>
                <Menu />
              </Suspense>
            </FournisseurModeMenu>
          </SidebarContent>
          <SidebarFooter className="barre-reduite:hidden">
            <p className="px-2 text-xs text-fg-tertiary">
              {t("commun.version", { version: process.env.NEXT_PUBLIC_DELIBERA_VERSION ?? "dev" })}
            </p>
          </SidebarFooter>
        </Sidebar>
      }
    >
      <Suspense fallback={null}>
        <GardeMotDePasse />
      </Suspense>
      <Suspense fallback={null}>
        <GardeAdresse />
      </Suspense>
      {children}
    </AppShell>
  );
}

/** Mot de passe à changer (première connexion) : aucune autre page tant que ce n'est pas fait. */
async function GardeMotDePasse() {
  const moi = await lireMoi();
  if (moi.doitChangerMotDePasse) redirect(ROUTES.changerMotDePasse);
  return null;
}

/**
 * Adresse générale (décision 0053 de l'API) : un compte d'école travaille à l'adresse de son école ;
 * seule la plateforme reste ici. Sans domaine configuré (accès par l'IP), rien ne change.
 */
async function GardeAdresse() {
  if (!config.domaine) return null;
  const adresse = await adresseCourante();
  if (adresse.codeEcole || adresse.hote !== config.domaine) return null;
  const cible = cibleDepuisAdresseGenerale(await lireMoi(), config.basePath);
  if (cible) redirect(cible);
  return null;
}

/** Recherche globale (Ctrl+K) : pages du menu de l'utilisateur ; données de l'école active. */
async function Recherche() {
  const moi = await lireMoi();
  return <RechercheGlobale hrefs={hrefsVisibles(moi)} ecole={Boolean(moi.ecole)} />;
}

/** Cloche branchée sur M10 pour un compte d'école ; un compte de la plateforme n'en a pas (0016). */
async function Cloche() {
  const moi = await lireMoi();
  return moi.ecole ? <ClocheNotifications compteId={moi.id} /> : <BoutonNotifications disabled />;
}

async function BadgeEcole() {
  const moi = await lireMoi();
  if (!moi.ecole) return null;
  const logo = await logoEcole();
  return <SelecteurEcole ecole={moi.ecole} logo={logo} autres={moi.autresEcoles} />;
}

/**
 * Adresse du logo de l'école (décision 0034 de l'API), rechargé à chaque rendu de la barre ;
 * sans logo ou sans réponse, l'icône le remplace.
 */
async function logoEcole(): Promise<string | undefined> {
  try {
    return (await lireEcoleCourante()).logo ? urlLogo(undefined, Date.now()) : undefined;
  } catch (erreur) {
    unstable_rethrow(erreur);
    return undefined;
  }
}

async function Utilisateur() {
  const [moi, texte] = await Promise.all([lireMoi(), lireTexte()]);
  return (
    <>
      <MenuUtilisateur
        nom={`${moi.prenom} ${moi.nom}`}
        role={texte(libelleRole(moi))}
        email={moi.email}
      />
      <DialogueSessionExpiree prenom={moi.prenom} nom={moi.nom} email={moi.email} />
    </>
  );
}

async function Menu() {
  const moi = await lireMoi();
  const deliberations =
    moi.ecole && (aUneDesPermissions(moi, ["DOSSIER_CONSULTER"]) || estDansUnJury(moi))
      ? await deliberationsDuMenu()
      : null;
  return (
    <>
      {deliberations ? (
        <SelecteurDeliberation
          entrees={entreesSelecteur(deliberations, moi.jurys)}
          droits={{
            documents: aUneDesPermissions(moi, ["PV_GENERER", "DOSSIER_CONSULTER"]),
            reclamations: aUneDesPermissions(moi, ["RECLAMATION_TRAITER", "REOUVERTURE_AUTORISER"]),
            jury: aUneDesPermissions(moi, ["JURY_CONSTITUER"]),
            rattrapage: aUneDesPermissions(moi, ["RATTRAPAGE_SAISIR", "DOSSIER_CONSULTER"]),
          }}
        />
      ) : null}
      <NavigationLaterale hrefs={hrefsVisibles(moi)} />
    </>
  );
}

/** Délibérations du sélecteur ; une erreur de l'API ne doit pas priver la page de son menu. */
async function deliberationsDuMenu(): Promise<DeliberationVue[]> {
  try {
    return await lireDeliberations();
  } catch (erreur) {
    // Une redirection (session expirée) doit suivre son cours.
    unstable_rethrow(erreur);
    return [];
  }
}

function SqueletteMenu() {
  return (
    <div className="flex flex-col gap-2 px-2" aria-hidden>
      {Array.from({ length: 6 }, (_, i) => (
        <Skeleton key={i} className="h-8 w-full" />
      ))}
    </div>
  );
}
