import { Building2 } from "lucide-react";
import Link from "next/link";
import { redirect, unstable_rethrow } from "next/navigation";
import { Suspense } from "react";

import { AppShell, Topbar } from "@/components/ui/app-shell";
import { BrandLogo } from "@/components/ui/brand-logo";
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

import { DialogueSessionExpiree } from "./dialogue-session-expiree";
import { MenuUtilisateur } from "./menu-utilisateur";
import { NavigationLaterale } from "./navigation-laterale";
import { FournisseurModeMenu } from "./element-menu";
import { SelecteurDeliberation } from "./selecteur-deliberation";
import { TiroirMenu } from "./tiroir-menu";

/**
 * Coquille de l'espace connecté (charte §6.3) : barre supérieure bleue avec le logo, le nom de
 * l'école et l'utilisateur ; menu latéral filtré par permissions ; contenu au centre.
 * Tablette (revue « Adaptation tablette » de la maquette) : de 1 024 à 1 279 px, barre réduite à
 * ses icônes (64 px) ; sous 1 024 px, menu dans un tiroir ouvert par le bouton « Menu ».
 * Les parties qui lisent la session sont rendues sous <Suspense> (Cache Components) : la coquille
 * s'affiche tout de suite, l'utilisateur et le menu arrivent ensuite.
 */
export function CoquilleEspace({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      topbar={
        <Topbar
          start={
            <>
              <TiroirMenu>
                <Suspense fallback={<SqueletteMenu />}>
                  <Menu />
                </Suspense>
              </TiroirMenu>
              <Link href={ROUTES.accueil} aria-label="Delibera, accueil">
                <BrandLogo name="Delibera" inverse />
              </Link>
            </>
          }
          center={
            <Suspense fallback={null}>
              <NomEcole />
            </Suspense>
          }
          end={
            <Suspense fallback={<Skeleton className="h-9 w-40 bg-white/20" />}>
              <Utilisateur />
            </Suspense>
          }
        />
      }
      sidebar={
        <Sidebar
          data-barre="reductible"
          className="hidden lg:flex lg:max-xl:w-16"
          aria-label="Menu principal"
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
              Version {process.env.NEXT_PUBLIC_DELIBERA_VERSION}
            </p>
          </SidebarFooter>
        </Sidebar>
      }
    >
      <Suspense fallback={null}>
        <GardeMotDePasse />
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

async function NomEcole() {
  const moi = await lireMoi();
  const logo = moi.ecole ? await logoEcole() : undefined;
  return (
    <span className="flex items-center gap-2 truncate text-sm font-medium text-white/90">
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- image servie par le relais, avec la session
        <img src={logo} alt="" className="size-6 shrink-0 rounded-sm bg-white object-contain" />
      ) : (
        <Building2 className="size-4" aria-hidden />
      )}
      {moi.ecole?.nom ?? "Plateforme Delibera"}
    </span>
  );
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
  const moi = await lireMoi();
  return (
    <>
      <MenuUtilisateur nom={`${moi.prenom} ${moi.nom}`} role={libelleRole(moi)} email={moi.email} />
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
