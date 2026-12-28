import type { BadgeProps } from "@/components/ui/badge";
import type { TraducteurLibre } from "@/i18n/cles";
import { FUSEAU_PAR_DEFAUT, type Formatage } from "@/lib/format";
import type { Cycle, Niveau } from "@/modules/referentiel/types";

import type {
  Affectation,
  CompteResume,
  EtatDeliberation,
  PerimetreAttribuable,
  RoleAttribuable,
  StatutCompte,
  TypePerimetre,
} from "./types";

/**
 * Fonctions pures d'affichage de l'écran « Utilisateurs » (testées dans libelles.test.ts). Les
 * textes viennent du catalogue « securite.utilisateurs » (décision 0019) : `t` est le traducteur
 * racine, `f` la mise en forme de la langue.
 */

const cle = (suite: string) => `securite.utilisateurs.${suite}` as never;

/** Couleurs d'un statut de compte ; libellés : « statuts » et « compteurs » du catalogue. */
export const STATUT: Record<
  StatutCompte,
  {
    variant: NonNullable<BadgeProps["variant"]>;
    ton: "success" | "warning" | "danger" | "neutral";
  }
> = {
  ACTIF: { variant: "green", ton: "success" },
  EN_ATTENTE_ACTIVATION: { variant: "orange", ton: "warning" },
  VERROUILLE: { variant: "red", ton: "danger" },
  DESACTIVE: { variant: "neutral", ton: "neutral" },
  INVITATION_ENVOYEE: { variant: "blue", ton: "neutral" },
};

export function libelleStatut(t: TraducteurLibre, statut: StatutCompte): string {
  return t(cle(`statuts.${statut}`));
}

export function compteurStatut(t: TraducteurLibre, statut: StatutCompte): string {
  return t(cle(`compteurs.${statut}`));
}

export const TYPES_PERIMETRE: readonly TypePerimetre[] = ["ECOLE", "CYCLE", "NIVEAU"];

export function libelleTypePerimetre(t: TraducteurLibre, type: TypePerimetre): string {
  return t(cle(`typesPerimetre.${type}`));
}

export function libelleEtatDeliberation(t: TraducteurLibre, etat: EtatDeliberation): string {
  return t(cle(`etatsDeliberation.${etat}`));
}

/** Couleur du badge d'un rôle : violet pour l'administrateur, gris pour l'auditeur, bleu sinon. */
export function varianteRole(roleCode: string | undefined): NonNullable<BadgeProps["variant"]> {
  if (roleCode === "ADMIN_ECOLE") return "violet";
  if (roleCode === "AUDITEUR") return "neutral";
  return "blue";
}

/**
 * Code d'un rôle d'après son libellé : la liste des comptes ne donne que les libellés, la couleur du
 * badge dépend du code. Libellé inconnu : undefined (badge bleu).
 */
export function codeDuRole(
  libelle: string,
  roles: readonly Pick<RoleAttribuable, "code" | "libelle">[],
): string | undefined {
  return roles.find((r) => r.libelle === libelle)?.code;
}

/** « Toute l’école », ou le cycle ou niveau visé (« niveau · cycle », tel que l'API le nomme). */
export function libellePerimetre(
  t: TraducteurLibre,
  a: Pick<Affectation, "typePerimetre" | "perimetreLibelle">,
): string {
  if (a.typePerimetre === "ECOLE") return t(cle("perimetreEcole"));
  return (
    a.perimetreLibelle ?? t(cle(a.typePerimetre === "CYCLE" ? "cycleSupprime" : "niveauSupprime"))
  );
}

/** Période d'une affectation sur la fiche : « Depuis le 01/09/2025 » ou « Du … au … ». */
export function libellePeriode(
  t: TraducteurLibre,
  f: Formatage,
  a: Pick<Affectation, "dateDebut" | "dateFin">,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const debut = f.formaterDate(a.dateDebut, fuseau);
  return a.dateFin
    ? t(cle("periode"), { debut, fin: f.formaterDate(a.dateFin, fuseau) } as never)
    : t(cle("depuis"), { debut } as never);
}

function jourDans(date: Date, fuseau: string): string {
  return new Intl.DateTimeFormat("fr-CA", {
    timeZone: fuseau,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Dernière connexion relative à `maintenant` : « Aujourd’hui, 08:12 », « Hier, 17:30 »,
 * « 24/11/2026, 16:02 », ou « Jamais connecté ».
 */
export function libelleDerniereConnexion(
  t: TraducteurLibre,
  f: Formatage,
  iso: string | null | undefined,
  maintenant: Date,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  if (!iso) return t(cle("jamaisConnecte"));
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const heure = new Intl.DateTimeFormat("fr-FR", {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const jour = jourDans(date, fuseau);
  if (jour === jourDans(maintenant, fuseau)) return t(cle("aujourdhui"), { heure } as never);
  const hier = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);
  if (jour === jourDans(hier, fuseau)) return t(cle("hier"), { heure } as never);
  return t(cle("jourHeure"), { jour: f.formaterDate(iso, fuseau), heure } as never);
}

/** « 10:47 » dans le fuseau de l'école (fin d'un verrouillage). */
export function heureDans(
  iso: string | null | undefined,
  fuseau = FUSEAU_PAR_DEFAUT,
): string | undefined {
  if (!iso) return undefined;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Nombre de comptes par statut, pour les quatre indicateurs en tête de page. */
export function compterParStatut(comptes: readonly CompteResume[]): Record<StatutCompte, number> {
  const compte: Record<StatutCompte, number> = {
    ACTIF: 0,
    EN_ATTENTE_ACTIVATION: 0,
    VERROUILLE: 0,
    DESACTIVE: 0,
    INVITATION_ENVOYEE: 0,
  };
  for (const c of comptes) compte[c.statut] += 1;
  return compte;
}

/**
 * Filtres de la barre d'outils. Pas de filtre par périmètre : la liste de l'API ne donne que les
 * libellés des rôles valables aujourd'hui (SPEC.md du module, besoins envers l'API).
 */
export type FiltresComptes = {
  /** Libellé du rôle, ou "" pour tous. */
  role: string;
  statut: StatutCompte | "";
  recherche: string;
};

export const FILTRES_VIDES: FiltresComptes = { role: "", statut: "", recherche: "" };

const sansAccents = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filtres de la barre d'outils (rôle valable aujourd'hui, statut, nom ou adresse). */
export function filtrerComptes(
  comptes: readonly CompteResume[],
  filtres: FiltresComptes,
): CompteResume[] {
  const recherche = sansAccents(filtres.recherche.trim());
  return comptes.filter((c) => {
    if (filtres.statut && c.statut !== filtres.statut) return false;
    if (filtres.role && !c.roles.includes(filtres.role)) return false;
    if (recherche) {
      const texte = sansAccents(`${c.prenom} ${c.nom} ${c.nom} ${c.prenom} ${c.email}`);
      if (!texte.includes(recherche)) return false;
    }
    return true;
  });
}

/** Le compte connecté ne peut pas se désactiver lui-même. */
export function peutDesactiver(
  compte: Pick<CompteResume, "id" | "statut">,
  moiId: number,
): boolean {
  return (
    compte.id !== moiId && compte.statut !== "DESACTIVE" && compte.statut !== "INVITATION_ENVOYEE"
  );
}

/**
 * « Retirer de l'école » (décision 0044) : pour un compte aussi rattaché à une autre école, sauf
 * soi-même ; une invitation en attente se retire par « Retirer l'invitation ».
 */
export function peutRetirer(
  compte: Pick<CompteResume, "id" | "statut" | "partage">,
  moiId: number,
): boolean {
  return compte.id !== moiId && compte.partage === true && compte.statut !== "INVITATION_ENVOYEE";
}

/**
 * Périmètres proposés dans le formulaire, tirés du référentiel (M3) : cycles dans l'ordre reçu,
 * puis niveaux regroupés par cycle et rangés par numéro. Un niveau est nommé « niveau · cycle »,
 * comme le `perimetreLibelle` que l'API renvoie pour une affectation. Remplace la route
 * GET /referentiel/perimetres, que l'API n'expose pas (docs/integration-m3-referentiel.md, § 7).
 */
export function versPerimetres(
  cycles: readonly Cycle[],
  niveaux: readonly Niveau[],
): PerimetreAttribuable[] {
  const rangCycle = new Map(cycles.map((c, i) => [c.id, i]));
  const rang = (n: Niveau) => rangCycle.get(n.cycleId) ?? cycles.length;
  const niveauxRanges = [...niveaux].sort(
    (a, b) => rang(a) - rang(b) || a.numero - b.numero || a.code.localeCompare(b.code),
  );
  return [
    ...cycles.map((c): PerimetreAttribuable => ({ id: c.id, type: "CYCLE", libelle: c.libelle })),
    ...niveauxRanges.map((n): PerimetreAttribuable => ({
      id: n.id,
      type: "NIVEAU",
      libelle: `${n.libelle} · ${n.cycleLibelle}`,
    })),
  ];
}
