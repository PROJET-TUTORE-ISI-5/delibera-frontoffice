import "server-only";

import { lireApi } from "@/lib/api/serveur";
import { config } from "@/lib/config";

import {
  anneesFictives,
  classesFictives,
  cyclesFictifs,
  ecsFictifs,
  filieresFictives,
  maquettesFictives,
  niveauxFictifs,
  semestresFictifs,
  sessionsFictives,
  specialitesFictives,
  uesFictives,
} from "./fictif";
import type {
  AnneeVue,
  Catalogue,
  ClasseVue,
  Cycle,
  ElementCatalogueVue,
  FiliereVue,
  MaquetteVue,
  Niveau,
  PageApi,
  SemestreVue,
  SessionVue,
  SpecialiteVue,
} from "./types";

/**
 * Lectures du référentiel (M3), côté serveur. À appeler sous <Suspense>. Lecture ouverte à tout
 * utilisateur de l'école : GET /cycles, /niveaux (lot A) ; /annees-academiques (et leurs semestres
 * et sessions), /filieres, /specialites, /classes, /ues, /ecs, /maquettes (lot B).
 */

/**
 * Une école compte au plus quelques dizaines de cycles et de niveaux : une seule page suffit, le
 * tri et l'affichage se font à l'écran.
 */
const TOUT = { size: 500 };

export async function lireCycles(): Promise<Cycle[]> {
  if (config.sessionFictive) return structuredClone(cyclesFictifs());
  const page = await lireApi<PageApi<Cycle>>("/cycles", { parametres: { ...TOUT, sort: "code" } });
  return page.content;
}

/** Tous les niveaux de l'école : le choix du niveau suivant peut viser un autre cycle (L3 → M1). */
export async function lireNiveaux(): Promise<Niveau[]> {
  if (config.sessionFictive) return structuredClone(niveauxFictifs());
  const page = await lireApi<PageApi<Niveau>>("/niveaux", {
    parametres: { ...TOUT, sort: "numero" },
  });
  return page.content;
}

/*
 * Lot B (SPEC.md § 4.2). Le tri demandé à l'API ne porte que sur des propriétés sûres des entités
 * (une propriété inconnue fait échouer la requête) ; classes, UE et EC sont triés à l'écran.
 */

/** Années de l'école, la plus récente d'abord. */
export async function lireAnnees(): Promise<AnneeVue[]> {
  if (config.sessionFictive) return structuredClone(anneesFictives());
  const page = await lireApi<PageApi<AnneeVue>>("/annees-academiques", {
    parametres: { ...TOUT, sort: "dateDebut,desc" },
  });
  return page.content;
}

/** Semestres d'une année (liste non paginée). */
export async function lireSemestres(anneeId: number): Promise<SemestreVue[]> {
  if (config.sessionFictive) return structuredClone(semestresFictifs(anneeId));
  return lireApi<SemestreVue[]>(`/annees-academiques/${anneeId}/semestres`);
}

/** Sessions d'évaluation d'une année (liste non paginée). */
export async function lireSessions(anneeId: number): Promise<SessionVue[]> {
  if (config.sessionFictive) return structuredClone(sessionsFictives(anneeId));
  return lireApi<SessionVue[]>(`/annees-academiques/${anneeId}/sessions-evaluation`);
}

/** Filières de l'école, avec leur cycle et leurs niveaux couverts. */
export async function lireFilieres(): Promise<FiliereVue[]> {
  if (config.sessionFictive) return structuredClone(filieresFictives());
  const page = await lireApi<PageApi<FiliereVue>>("/filieres", {
    parametres: { ...TOUT, sort: "code" },
  });
  return page.content;
}

/** Spécialités de l'école, avec leur filière. */
export async function lireSpecialites(): Promise<SpecialiteVue[]> {
  if (config.sessionFictive) return structuredClone(specialitesFictives());
  const page = await lireApi<PageApi<SpecialiteVue>>("/specialites", {
    parametres: { ...TOUT, sort: "code" },
  });
  return page.content;
}

/** Classes d'une année, éventuellement d'un seul niveau (GET /classes?anneeId=&niveauId=). */
export async function lireClasses(anneeId: number, niveauId?: number): Promise<ClasseVue[]> {
  if (config.sessionFictive) return structuredClone(classesFictives(anneeId, niveauId));
  const page = await lireApi<PageApi<ClasseVue>>("/classes", {
    parametres: { ...TOUT, anneeId, niveauId },
  });
  return page.content;
}

/** Catalogue des UE ou des EC de l'école. */
export async function lireCatalogue(catalogue: Catalogue): Promise<ElementCatalogueVue[]> {
  if (config.sessionFictive) {
    return structuredClone(catalogue === "ues" ? uesFictives() : ecsFictifs());
  }
  const page = await lireApi<PageApi<ElementCatalogueVue>>(`/${catalogue}`, { parametres: TOUT });
  return page.content;
}

/**
 * Maquette d'une année, éventuellement d'un seul niveau (GET /maquettes?anneeId=&niveauId=) : liste
 * complète, enseignements et types d'évaluation compris, par semestre puis par UE.
 */
export async function lireMaquettes(anneeId: number, niveauId?: number): Promise<MaquetteVue[]> {
  if (config.sessionFictive) return structuredClone(maquettesFictives(anneeId, niveauId));
  return lireApi<MaquetteVue[]>("/maquettes", { parametres: { anneeId, niveauId } });
}
