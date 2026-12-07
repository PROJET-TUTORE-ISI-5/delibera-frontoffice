import type { BadgeProps } from "@/components/ui/badge";
import { formaterDate, FUSEAU_PAR_DEFAUT } from "@/lib/format";
import type { Cycle, Niveau } from "@/modules/referentiel/types";

import type {
  Affectation,
  CompteResume,
  EtatDeliberation,
  PerimetreAttribuable,
  StatutCompte,
  TypePerimetre,
} from "./types";

/** Fonctions pures d'affichage de l'écran « Utilisateurs » (testées dans libelles.test.ts). */

export const STATUT: Record<
  StatutCompte,
  {
    libelle: string;
    variant: NonNullable<BadgeProps["variant"]>;
    ton: "success" | "warning" | "danger" | "neutral";
    compteur: string;
  }
> = {
  ACTIF: { libelle: "Actif", variant: "green", ton: "success", compteur: "Comptes actifs" },
  EN_ATTENTE_ACTIVATION: {
    libelle: "En attente d’activation",
    variant: "orange",
    ton: "warning",
    compteur: "En attente d’activation",
  },
  VERROUILLE: { libelle: "Verrouillé", variant: "red", ton: "danger", compteur: "Verrouillé" },
  DESACTIVE: { libelle: "Désactivé", variant: "neutral", ton: "neutral", compteur: "Désactivés" },
};

export const TYPES_PERIMETRE: Record<TypePerimetre, string> = {
  ECOLE: "École",
  CYCLE: "Cycle",
  NIVEAU: "Niveau",
};

export const ETAT_DELIBERATION: Record<EtatDeliberation, string> = {
  EN_PREPARATION: "En préparation",
  EN_COURS: "En cours",
  CLOTUREE: "Clôturée",
};

/** Couleur du badge d'un rôle : violet pour l'administrateur, gris pour l'auditeur, bleu sinon. */
export function varianteRole(roleCode: string): NonNullable<BadgeProps["variant"]> {
  if (roleCode === "ADMIN_ECOLE") return "violet";
  if (roleCode === "AUDITEUR") return "neutral";
  return "blue";
}

/** « Toute l’école », ou le cycle ou niveau visé. */
export function libellePerimetre(a: Pick<Affectation, "typePerimetre" | "perimetre">): string {
  if (a.typePerimetre === "ECOLE") return "Toute l’école";
  return a.perimetre ?? (a.typePerimetre === "CYCLE" ? "Un cycle" : "Un niveau");
}

/** Période d'une affectation sur la fiche : « Depuis le 01/09/2025 » ou « Du … au … ». */
export function libellePeriode(
  a: Pick<Affectation, "debut" | "fin">,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  const debut = formaterDate(a.debut, fuseau);
  return a.fin ? `Du ${debut} au ${formaterDate(a.fin, fuseau)}` : `Depuis le ${debut}`;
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
  iso: string | undefined,
  maintenant: Date,
  fuseau = FUSEAU_PAR_DEFAUT,
): string {
  if (!iso) return "Jamais connecté";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const heure = new Intl.DateTimeFormat("fr-FR", {
    timeZone: fuseau,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  const jour = jourDans(date, fuseau);
  if (jour === jourDans(maintenant, fuseau)) return `Aujourd’hui, ${heure}`;
  const hier = new Date(maintenant.getTime() - 24 * 60 * 60 * 1000);
  if (jour === jourDans(hier, fuseau)) return `Hier, ${heure}`;
  return `${formaterDate(iso, fuseau)}, ${heure}`;
}

/** « 10:47 » dans le fuseau de l'école (fin d'un verrouillage). */
export function heureDans(iso: string | undefined, fuseau = FUSEAU_PAR_DEFAUT): string | undefined {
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
  };
  for (const c of comptes) compte[c.statut] += 1;
  return compte;
}

export type FiltresComptes = {
  /** Identifiant du rôle, ou "" pour tous. */
  role: string;
  statut: StatutCompte | "";
  /** "" pour toute l'école, sinon `CYCLE:3` ou `NIVEAU:7`. */
  perimetre: string;
  recherche: string;
};

export const FILTRES_VIDES: FiltresComptes = { role: "", statut: "", perimetre: "", recherche: "" };

const sansAccents = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filtres de la barre d'outils (rôle, statut, périmètre, nom ou adresse). */
export function filtrerComptes(
  comptes: readonly CompteResume[],
  filtres: FiltresComptes,
): CompteResume[] {
  const recherche = sansAccents(filtres.recherche.trim());
  return comptes.filter((c) => {
    if (filtres.statut && c.statut !== filtres.statut) return false;
    if (filtres.role && !c.affectations.some((a) => String(a.roleId) === filtres.role))
      return false;
    if (filtres.perimetre) {
      const [type, id] = filtres.perimetre.split(":");
      if (!c.affectations.some((a) => a.typePerimetre === type && String(a.perimetreId) === id))
        return false;
    }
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
  return compte.id !== moiId && compte.statut !== "DESACTIVE";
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
