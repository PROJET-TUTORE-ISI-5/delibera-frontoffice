"use client";

import { UserPlus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { DataGrid, type DataGridColumn } from "@/components/ui/data-grid";
import { FilterBar, FilterSearch } from "@/components/ui/filter";
import { PageHeader } from "@/components/ui/page-header";
import { SelectMenu } from "@/components/ui/select-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { toast } from "@/components/ui/toast";
import { initiales } from "@/modules/securite/types";

import {
  deverrouillerCompte,
  desactiverCompte,
  reactiverCompte,
  reinitialiserDoubleAuthentification,
  renvoyerLienActivation,
} from "../actions";
import {
  codeDuRole,
  compterParStatut,
  filtrerComptes,
  FILTRES_VIDES,
  libelleDerniereConnexion,
  STATUT,
  varianteRole,
  type FiltresComptes,
} from "../libelles";
import {
  STATUTS_COMPTE,
  type CompteCible,
  type CompteDetail,
  type CompteResume,
  type OptionsAffectation,
  type ResultatAction,
  type StatutCompte,
} from "../types";
import { Confirmation } from "./confirmation";
import { DialogueCompte } from "./dialogue-compte";
import { FicheCompte } from "./fiche-compte";
import { MenuCompte, type ActionCompte } from "./menu-compte";

/**
 * Formulaire ouvert. La modification part de la fiche (GET /utilisateurs/{id}) : la liste de l'API
 * ne donne pas les affectations. Depuis la liste, « Modifier » ouvre donc la fiche, et le formulaire
 * s'affiche dès qu'elle est chargée.
 */
type Formulaire = { type: "creation" } | { type: "modification"; compteId: number } | null;
type Sensible = { type: "desactiver" | "reinitialiser-2fa"; compte: CompteCible } | null;

/**
 * CU12 – écran « Utilisateurs » (maquettes « Utilisateurs – comptes » et suivantes) : indicateurs
 * par statut, filtres, tableau des comptes, menu d'actions, fiche latérale, création et modification.
 * La fiche ouverte est dans l'adresse (?compte=12) : elle se partage et survit au rechargement.
 */
export function EcranUtilisateurs({
  comptes,
  options,
  fiche,
  moiId,
  codeEcole,
  fuseau,
  maintenant,
}: {
  comptes: CompteResume[];
  options: OptionsAffectation;
  fiche?: CompteDetail;
  moiId: number;
  codeEcole?: string;
  fuseau: string;
  /** Date-heure ISO de la requête : même « Aujourd’hui » côté serveur et navigateur. */
  maintenant: string;
}) {
  const router = useRouter();
  const chemin = usePathname();
  const [filtres, setFiltres] = useState<FiltresComptes>(FILTRES_VIDES);
  const [formulaire, setFormulaire] = useState<Formulaire>(null);
  const [sensible, setSensible] = useState<Sensible>(null);
  const [ficheDemandee, setFicheDemandee] = useState<number | null>(null);
  const [navigation, naviguer] = useTransition();
  const [enCours, demarrer] = useTransition();

  const maintenantDate = useMemo(() => new Date(maintenant), [maintenant]);
  const compteurs = useMemo(() => compterParStatut(comptes), [comptes]);
  const visibles = useMemo(() => filtrerComptes(comptes, filtres), [comptes, filtres]);
  const ficheOuverte = ficheDemandee !== null || fiche !== undefined;

  function ouvrirFiche(id: number) {
    setFicheDemandee(id);
    naviguer(() => router.replace(`${chemin}?compte=${id}`, { scroll: false }));
  }

  function fermerFiche() {
    setFicheDemandee(null);
    setFormulaire((f) => (f?.type === "modification" ? null : f));
    naviguer(() => router.replace(chemin, { scroll: false }));
  }

  function executer(
    action: () => Promise<ResultatAction>,
    succes: { titre: string; description: string },
    apres?: () => void,
  ) {
    demarrer(async () => {
      const resultat = await action();
      if (resultat.ok) {
        toast.success(succes.titre, { description: succes.description });
        apres?.();
      } else {
        toast.error(resultat.message);
      }
    });
  }

  function agir(compte: CompteResume, action: ActionCompte) {
    const nom = `${compte.prenom} ${compte.nom}`;
    switch (action) {
      case "fiche":
        return ouvrirFiche(compte.id);
      case "modifier":
        setFormulaire({ type: "modification", compteId: compte.id });
        if (fiche?.id !== compte.id) ouvrirFiche(compte.id);
        return;
      case "desactiver":
      case "reinitialiser-2fa":
        return setSensible({ type: action, compte });
      case "lien":
        return executer(() => renvoyerLienActivation(compte.id), {
          titre: `Nouveau lien envoyé à ${compte.email}`,
          description: "Il est valable 72 h. Le lien envoyé précédemment ne fonctionne plus.",
        });
      case "deverrouiller":
        return executer(() => deverrouillerCompte(compte.id), {
          titre: `Compte de ${nom} déverrouillé`,
          description:
            "La personne peut se reconnecter dès maintenant. L’action est inscrite au journal d’audit.",
        });
      case "reactiver":
        return executer(() => reactiverCompte(compte.id), {
          titre: `Compte de ${nom} réactivé`,
          description: "La personne peut de nouveau se connecter avec ses rôles.",
        });
    }
  }

  function confirmer() {
    if (!sensible) return;
    const { compte, type } = sensible;
    const nom = `${compte.prenom} ${compte.nom}`;
    const fermer = () => setSensible(null);
    if (type === "desactiver") {
      executer(
        () => desactiverCompte(compte.id),
        {
          titre: `Compte de ${nom} désactivé`,
          description: "Ses sessions ont été fermées. Vous pourrez réactiver le compte.",
        },
        fermer,
      );
    } else {
      executer(
        () => reinitialiserDoubleAuthentification(compte.id),
        {
          titre: `Double authentification de ${nom} réinitialisée`,
          description: "À sa prochaine connexion, un nouveau QR code lui sera demandé.",
        },
        fermer,
      );
    }
  }

  const colonnes: DataGridColumn<CompteResume>[] = [
    {
      id: "utilisateur",
      header: "Utilisateur",
      accessor: (c) => `${c.nom} ${c.prenom} ${c.email}`,
      filterable: true,
      cell: (c) => (
        <div className="flex items-center gap-2.5">
          <Avatar>
            <AvatarFallback>{initiales(c.prenom, c.nom)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-fg-primary">
              {c.prenom} {c.nom}
            </span>
            <span className="truncate text-xs text-fg-tertiary">{c.email}</span>
          </div>
        </div>
      ),
    },
    {
      id: "roles",
      // Rôles valables aujourd'hui ; les périmètres et les périodes sont sur la fiche.
      header: "Rôles",
      accessor: (c) => c.roles.join(" "),
      sortable: false,
      filterable: true,
      cell: (c) =>
        c.roles.length === 0 ? (
          <span className="text-xs text-fg-tertiary">Aucun rôle en cours</span>
        ) : (
          <ul className="flex flex-wrap gap-1">
            {c.roles.map((libelle) => (
              <li key={libelle}>
                <Badge variant={varianteRole(codeDuRole(libelle, options.roles))}>{libelle}</Badge>
              </li>
            ))}
          </ul>
        ),
    },
    {
      id: "statut",
      header: "Statut",
      accessor: (c) => STATUT[c.statut].libelle,
      filterable: true,
      cell: (c) => (
        <Badge variant={STATUT[c.statut].variant} layout="dot">
          {STATUT[c.statut].libelle}
        </Badge>
      ),
    },
    {
      id: "connexion",
      header: "Dernière connexion",
      accessor: (c) => c.derniereConnexion ?? "",
      cell: (c) => (
        <span className="text-sm text-fg-secondary tabular-nums">
          {libelleDerniereConnexion(c.derniereConnexion, maintenantDate, fuseau)}
        </span>
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      accessor: () => "",
      sortable: false,
      className: "w-12 text-right",
      cell: (c) => (
        <div onClick={(e) => e.stopPropagation()}>
          <MenuCompte compte={c} moiId={moiId} onAction={(a) => agir(c, a)} />
        </div>
      ),
    },
  ];

  const total = comptes.length;

  return (
    <>
      <PageHeader
        breadcrumb={
          <Breadcrumb>
            <BreadcrumbList>
              {codeEcole ? (
                <>
                  <BreadcrumbItem>{codeEcole}</BreadcrumbItem>
                  <BreadcrumbSeparator />
                </>
              ) : null}
              <BreadcrumbItem>Administration</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Utilisateurs</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Utilisateurs"
        description={`${total} compte${total > 1 ? "s" : ""} · chaque rôle s’applique à un périmètre (école, cycle ou niveau) et pour une période`}
        actions={
          <Button variant="primary" onClick={() => setFormulaire({ type: "creation" })}>
            <UserPlus />
            Nouvel utilisateur
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATUTS_COMPTE.map((s: StatutCompte) => (
          <StatCard
            key={s}
            value={compteurs[s]}
            label={STATUT[s].compteur}
            tone={STATUT[s].ton}
            active={filtres.statut === s}
            onClick={() => setFiltres((f) => ({ ...f, statut: f.statut === s ? "" : s }))}
          />
        ))}
      </div>

      <FilterBar>
        <SelectMenu
          label="Rôle"
          allLabel="Tous"
          value={filtres.role}
          onValueChange={(role) => setFiltres((f) => ({ ...f, role }))}
          options={options.roles.map((r) => ({ value: r.libelle, label: r.libelle }))}
        />
        <SelectMenu
          label="Statut"
          allLabel="Tous"
          value={filtres.statut}
          onValueChange={(statut) =>
            setFiltres((f) => ({ ...f, statut: statut as StatutCompte | "" }))
          }
          options={STATUTS_COMPTE.map((s) => ({ value: s, label: STATUT[s].libelle }))}
        />
        <FilterSearch
          className="ml-auto w-64"
          placeholder="Nom ou adresse e-mail…"
          value={filtres.recherche}
          onValueChange={(recherche) => setFiltres((f) => ({ ...f, recherche }))}
        />
      </FilterBar>

      <DataGrid
        data={visibles}
        columns={colonnes}
        getRowId={(c) => String(c.id)}
        selectable
        onRowClick={(c) => ouvrirFiche(c.id)}
        emptyTitle="Aucun compte"
        emptyDescription="Aucun compte ne correspond à ces filtres."
      />

      <Sheet open={ficheOuverte} onOpenChange={(ouvert) => !ouvert && fermerFiche()}>
        <SheetContent className="sm:max-w-lg" aria-describedby={undefined}>
          {fiche && (ficheDemandee === null || fiche.id === ficheDemandee) && !navigation ? (
            <FicheCompte
              compte={fiche}
              fuseau={fuseau}
              maintenant={maintenantDate}
              onFermer={fermerFiche}
              onModifier={() => setFormulaire({ type: "modification", compteId: fiche.id })}
              onReinitialiserDoubleAuthentification={() =>
                setSensible({ type: "reinitialiser-2fa", compte: fiche })
              }
            />
          ) : (
            <div className="flex flex-col gap-3 p-5">
              <SheetTitle className="sr-only">Fiche du compte</SheetTitle>
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="mt-4 h-40 w-full" />
            </div>
          )}
        </SheetContent>
      </Sheet>

      {formulaire?.type === "creation" ? (
        <DialogueCompte options={options} onFermer={() => setFormulaire(null)} />
      ) : null}
      {formulaire?.type === "modification" && fiche?.id === formulaire.compteId && !navigation ? (
        <DialogueCompte compte={fiche} options={options} onFermer={() => setFormulaire(null)} />
      ) : null}

      {sensible ? (
        <Confirmation
          enCours={enCours}
          onAnnuler={() => setSensible(null)}
          onConfirmer={confirmer}
          {...(sensible.type === "desactiver"
            ? {
                titre: `Désactiver le compte de ${sensible.compte.prenom} ${sensible.compte.nom} ?`,
                description:
                  "La personne ne pourra plus se connecter et ses sessions ouvertes seront fermées. Ses rôles sont conservés et ses actions restent dans le journal d’audit. Vous pourrez réactiver le compte.",
                libelleAction: "Désactiver le compte",
              }
            : {
                titre: `Réinitialiser la double authentification de ${sensible.compte.prenom} ${sensible.compte.nom} ?`,
                description:
                  "Vérifiez d’abord son identité, en personne ou par téléphone. Son application actuelle ne sera plus acceptée et ses sessions ouvertes seront fermées. À sa prochaine connexion, un nouveau QR code lui sera demandé.",
                libelleAction: "Réinitialiser",
              })}
        />
      ) : null}
    </>
  );
}
