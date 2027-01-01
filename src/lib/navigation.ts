import {
  Archive,
  BarChart3,
  Building2,
  FileUp,
  Gavel,
  KeyRound,
  GraduationCap,
  LayoutDashboard,
  ListChecks,
  ScrollText,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";

import type messages from "@/messages/fr.json";

import {
  aUneDesPermissions,
  estDansUnJury,
  type CodePermission,
  type Habilitations,
} from "./permissions";
import { ROUTES } from "./routes";

/** Clé du libellé dans le catalogue de messages (navigation.elements, décision 0019). */
export type CleElementNavigation = keyof typeof messages.navigation.elements;

/** Clé du libellé d'un groupe (navigation.groupes). */
export type CleGroupeNavigation = keyof typeof messages.navigation.groupes;

export type ElementNavigation = {
  cle: CleElementNavigation;
  href: string;
  icone: LucideIcon;
  /** Module du cahier de conception (tableau 5). */
  module: string;
  /** Visible si l'utilisateur a l'une de ces permissions. Absent : visible par tous. */
  permissions?: readonly CodePermission[];
  /** Visible aussi pour un membre d'un jury, même sans rôle qui porte la permission. */
  jury?: boolean;
  /**
   * Réservée aux comptes d'une école : l'administrateur de la plateforme (compte sans école) a le
   * tableau de bord de la console à la place.
   */
  ecoleSeulement?: boolean;
  /**
   * Ouverte aussi à l'administrateur de la plateforme. L'API ne lui montre aucune donnée d'une
   * école (BNF13, ControleAccesServiceImpl) : seulement la gestion des écoles et le journal de la
   * plateforme. Toute autre entrée lui est cachée, même si son rôle en porte la permission.
   */
  plateforme?: boolean;
};

/** Ce que le menu lit de l'utilisateur : ses habilitations et son école (absente : plateforme). */
export type UtilisateurNavigation = Habilitations & { ecole?: unknown };

export type GroupeNavigation = {
  cle: CleGroupeNavigation;
  elements: readonly ElementNavigation[];
};

/**
 * Menu latéral. Une entrée par espace du client web ; l'ordre suit le déroulé d'une année :
 * paramétrage, import, délibération, suivi. Ajouter une page = ajouter une entrée ici.
 */
export const NAVIGATION: readonly GroupeNavigation[] = [
  {
    cle: "deliberations",
    elements: [
      {
        cle: "tableauDeBord",
        href: ROUTES.accueil,
        icone: LayoutDashboard,
        module: "—",
        ecoleSeulement: true,
      },
      {
        cle: "deliberations",
        href: ROUTES.deliberations,
        icone: Gavel,
        module: "M7",
        permissions: ["DOSSIER_CONSULTER", "PREDELIB_LANCER", "JURY_CONSTITUER"],
        jury: true,
      },
      {
        cle: "importation",
        href: ROUTES.importation,
        icone: FileUp,
        module: "M5",
        permissions: ["DONNEES_IMPORTER", "RATTRAPAGE_SAISIR"],
      },
    ],
  },
  {
    cle: "parametrage",
    elements: [
      {
        cle: "referentiel",
        href: ROUTES.referentiel,
        icone: Settings2,
        module: "M3",
        permissions: ["REFERENTIEL_GERER"],
      },
      {
        cle: "regles",
        href: ROUTES.regles,
        icone: ListChecks,
        module: "M4",
        // Lecture aussi avec DOSSIER_CONSULTER (SPEC.md du module regles).
        permissions: ["REGLE_GERER", "DOSSIER_CONSULTER"],
      },
      {
        cle: "parametres",
        href: ROUTES.parametres,
        icone: SlidersHorizontal,
        module: "M4",
        permissions: ["PARAM_GERER"],
      },
    ],
  },
  {
    cle: "suivi",
    elements: [
      {
        cle: "statistiques",
        href: ROUTES.statistiques,
        icone: BarChart3,
        module: "M8",
        permissions: ["STATS_CONSULTER"],
      },
      {
        cle: "accesEtudiants",
        href: ROUTES.accesEtudiants,
        icone: GraduationCap,
        module: "M10",
        permissions: ["ETUDIANT_ACCES_GERER"],
      },
      {
        cle: "deliberationsPrecedentes",
        href: ROUTES.deliberationsPrecedentes,
        icone: Archive,
        module: "M7",
        permissions: ["DOSSIER_CONSULTER"],
        jury: true,
      },
      {
        cle: "audit",
        href: ROUTES.audit,
        icone: ScrollText,
        module: "M9",
        permissions: ["AUDIT_CONSULTER"],
        plateforme: true,
      },
    ],
  },
  {
    cle: "administration",
    elements: [
      {
        cle: "utilisateurs",
        href: ROUTES.utilisateurs,
        icone: Users,
        module: "M1",
        permissions: ["UTILISATEUR_GERER"],
      },
      {
        cle: "roles",
        href: ROUTES.roles,
        icone: KeyRound,
        module: "M1",
        permissions: ["ROLE_GERER"],
      },
      {
        cle: "jurys",
        href: ROUTES.jurys,
        icone: ShieldCheck,
        module: "M7",
        permissions: ["JURY_CONSTITUER"],
      },
    ],
  },
  {
    cle: "plateforme",
    elements: [
      {
        cle: "tableauDeBordPlateforme",
        href: ROUTES.plateforme,
        icone: LayoutDashboard,
        module: "M2",
        permissions: ["ECOLE_GERER"],
        plateforme: true,
      },
      {
        cle: "ecoles",
        href: ROUTES.ecoles,
        icone: Building2,
        module: "M2",
        permissions: ["ECOLE_GERER"],
        plateforme: true,
      },
    ],
  },
];

export function estVisible(element: ElementNavigation, h: UtilisateurNavigation): boolean {
  if (element.ecoleSeulement && !h.ecole) return false;
  if (!h.ecole && !element.plateforme) return false;
  if (!element.permissions) return true;
  return aUneDesPermissions(h, element.permissions) || (element.jury === true && estDansUnJury(h));
}

/** Adresses des entrées visibles : calculées côté serveur, transmises au menu (client). */
export function hrefsVisibles(h: UtilisateurNavigation): string[] {
  return NAVIGATION.flatMap((g) => g.elements.filter((e) => estVisible(e, h)).map((e) => e.href));
}

/** Entrée active pour une adresse : la plus longue qui la préfixe. */
export function elementActif(chemin: string, hrefs: readonly string[]): string | undefined {
  return [...hrefs]
    .filter((h) =>
      h === ROUTES.accueil ? chemin === h : chemin === h || chemin.startsWith(`${h}/`),
    )
    .sort((a, b) => b.length - a.length)[0];
}
