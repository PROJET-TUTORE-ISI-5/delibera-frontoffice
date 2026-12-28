"use client";

import { UserPlus } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
import type { TraducteurLibre } from "@/i18n/cles";
import { useFormatage } from "@/i18n/formatage";
import { initiales } from "@/modules/securite/types";

import {
  deverrouillerCompte,
  desactiverCompte,
  reactiverCompte,
  retirerDeLEcole,
  reinitialiserDoubleAuthentification,
  renvoyerLienActivation,
} from "../actions";
import {
  codeDuRole,
  compterParStatut,
  filtrerComptes,
  FILTRES_VIDES,
  compteurStatut,
  libelleDerniereConnexion,
  libelleStatut,
  STATUT,
  varianteRole,
  type FiltresComptes,
} from "../libelles";
import {
  INDICATEURS_COMPTE,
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
type Sensible = {
  type: "desactiver" | "reinitialiser-2fa" | "retirer";
  compte: CompteCible;
} | null;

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
  const t = useTranslations("securite.utilisateurs.ecran");
  const libre = useTranslations() as unknown as TraducteurLibre;
  const f = useFormatage();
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
      case "retirer":
        return setSensible({ type: action, compte });
      case "lien":
        return executer(
          () => renvoyerLienActivation(compte.id),
          compte.statut === "INVITATION_ENVOYEE"
            ? {
                titre: t("invitationRenvoyee", { email: compte.email }),
                description: t("invitationRenvoyeeDetail"),
              }
            : {
                titre: t("lienEnvoye", { email: compte.email }),
                description: t("lienEnvoyeDetail"),
              },
        );
      case "deverrouiller":
        return executer(() => deverrouillerCompte(compte.id), {
          titre: t("deverrouille", { nom }),
          description: t("deverrouilleDetail"),
        });
      case "reactiver":
        return executer(() => reactiverCompte(compte.id), {
          titre: t("reactive", { nom }),
          description: t("reactiveDetail"),
        });
    }
  }

  function confirmer() {
    if (!sensible) return;
    const { compte, type } = sensible;
    const nom = `${compte.prenom} ${compte.nom}`;
    const fermer = () => setSensible(null);
    if (type === "retirer") {
      const invitation = compte.statut === "INVITATION_ENVOYEE";
      executer(
        () => retirerDeLEcole(compte.id),
        invitation
          ? { titre: t("invitationRetiree", { nom }), description: t("invitationRetireeDetail") }
          : { titre: t("retire", { nom }), description: t("retireDetail") },
        () => {
          fermer();
          if (fiche?.id === compte.id) fermerFiche();
        },
      );
    } else if (type === "desactiver") {
      executer(
        () => desactiverCompte(compte.id),
        {
          titre: t("desactive", { nom }),
          description: t("desactiveDetail"),
        },
        fermer,
      );
    } else {
      executer(
        () => reinitialiserDoubleAuthentification(compte.id),
        {
          titre: t("reinitialise", { nom }),
          description: t("reinitialiseDetail"),
        },
        fermer,
      );
    }
  }

  const colonnes: DataGridColumn<CompteResume>[] = [
    {
      id: "utilisateur",
      header: t("colUtilisateur"),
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
      header: t("colRoles"),
      accessor: (c) => c.roles.join(" "),
      sortable: false,
      filterable: true,
      cell: (c) =>
        c.roles.length === 0 ? (
          <span className="text-xs text-fg-tertiary">{t("aucunRoleEnCours")}</span>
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
      header: t("colStatut"),
      accessor: (c) => libelleStatut(libre, c.statut),
      filterable: true,
      cell: (c) => (
        <Badge variant={STATUT[c.statut].variant} layout="dot">
          {libelleStatut(libre, c.statut)}
        </Badge>
      ),
    },
    {
      id: "connexion",
      header: t("colConnexion"),
      accessor: (c) => c.derniereConnexion ?? "",
      cell: (c) => (
        <span className="text-sm text-fg-secondary tabular-nums">
          {libelleDerniereConnexion(libre, f, c.derniereConnexion, maintenantDate, fuseau)}
        </span>
      ),
    },
    {
      id: "actions",
      header: <span className="sr-only">{t("colActions")}</span>,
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
  const nomSensible = sensible ? `${sensible.compte.prenom} ${sensible.compte.nom}` : "";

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
              <BreadcrumbItem>{libre("securite.roles.administration" as never)}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t("titre")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("titre")}
        description={t("description", { total })}
        actions={
          <Button variant="primary" onClick={() => setFormulaire({ type: "creation" })}>
            <UserPlus />
            {t("nouveau")}
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {INDICATEURS_COMPTE.map((s: StatutCompte) => (
          <StatCard
            key={s}
            value={compteurs[s]}
            label={compteurStatut(libre, s)}
            tone={STATUT[s].ton}
            active={filtres.statut === s}
            onClick={() => setFiltres((f) => ({ ...f, statut: f.statut === s ? "" : s }))}
          />
        ))}
      </div>

      <FilterBar>
        <SelectMenu
          label={t("filtreRole")}
          allLabel={t("tous")}
          value={filtres.role}
          onValueChange={(role) => setFiltres((f) => ({ ...f, role }))}
          options={options.roles.map((r) => ({ value: r.libelle, label: r.libelle }))}
        />
        <SelectMenu
          label={t("filtreStatut")}
          allLabel={t("tous")}
          value={filtres.statut}
          onValueChange={(statut) =>
            setFiltres((f) => ({ ...f, statut: statut as StatutCompte | "" }))
          }
          options={STATUTS_COMPTE.map((s) => ({ value: s, label: libelleStatut(libre, s) }))}
        />
        <FilterSearch
          className="ml-auto w-64"
          placeholder={t("recherche")}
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
        emptyTitle={t("vide")}
        emptyDescription={t("videDetail")}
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
              <SheetTitle className="sr-only">{t("ficheCompte")}</SheetTitle>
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
          {...(sensible.type === "retirer"
            ? sensible.compte.statut === "INVITATION_ENVOYEE"
              ? {
                  titre: t("retirerInvitationTitre", { nom: nomSensible }),
                  description: t("retirerInvitationDetail"),
                  libelleAction: libre("securite.utilisateurs.menu.retirerInvitation" as never),
                }
              : {
                  titre: t("retirerTitre", { nom: nomSensible }),
                  description: t("retirerDetail"),
                  libelleAction: libre("securite.utilisateurs.menu.retirer" as never),
                }
            : sensible.type === "desactiver"
              ? {
                  titre: t("desactiverTitre", { nom: nomSensible }),
                  description: t("desactiverDetail"),
                  libelleAction: libre("securite.utilisateurs.menu.desactiver" as never),
                }
              : {
                  titre: t("reinitialiserTitre", { nom: nomSensible }),
                  description: t("reinitialiserDetail"),
                  libelleAction: t("reinitialiser"),
                })}
        />
      ) : null}
    </>
  );
}
