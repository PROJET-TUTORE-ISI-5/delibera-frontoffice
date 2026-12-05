"use client";

import { Plus, ShieldCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { Confirmation } from "../../utilisateurs/composants/confirmation";
import { dupliquerRole, enregistrerRole, supprimerRole } from "../actions";
import { resumeRole, trierRoles } from "../libelles";
import type { PermissionResponse, ResultatRole, RoleResponse } from "../types";
import { EditeurRole } from "./editeur-role";

type Selection = number | "nouveau";

/**
 * CU16 – écran « Rôles et permissions » (maquette « Utilisateurs – rôles et permissions ») : liste
 * des rôles de l'école à gauche, éditeur du rôle choisi à droite. Le rôle ouvert est dans l'adresse
 * (?role=4, ?role=nouveau) : il se partage et survit au rechargement.
 */
export function EcranRoles({
  roles,
  permissions,
  roleInitial,
  codeEcole,
  fuseau,
}: {
  roles: RoleResponse[];
  permissions: PermissionResponse[];
  /** Valeur de ?role= lue par la page. */
  roleInitial?: string;
  codeEcole?: string;
  fuseau: string;
}) {
  const router = useRouter();
  const chemin = usePathname();
  const tries = useMemo(() => trierRoles(roles), [roles]);
  const [demandee, setDemandee] = useState<Selection | undefined>(() =>
    roleInitial === "nouveau" ? "nouveau" : roleInitial ? Number(roleInitial) : undefined,
  );
  const [version, setVersion] = useState(0);
  const [erreurs, setErreurs] = useState<Record<string, string>>();
  const [aSupprimer, setASupprimer] = useState<RoleResponse | null>(null);
  const [enCours, demarrer] = useTransition();

  // Un rôle supprimé ou un identifiant inconnu : on retombe sur le premier rôle.
  const selection: Selection =
    demandee === "nouveau" || tries.some((r) => r.id === demandee)
      ? (demandee as Selection)
      : (tries[0]?.id ?? "nouveau");
  const role = selection === "nouveau" ? undefined : tries.find((r) => r.id === selection);

  function choisir(s: Selection) {
    setDemandee(s);
    setErreurs(undefined);
    router.replace(`${chemin}?role=${s}`, { scroll: false });
  }

  function executer(
    action: () => Promise<ResultatRole>,
    succes: (id?: number) => { titre: string; description?: string },
    apres?: (id?: number) => void,
  ) {
    demarrer(async () => {
      const resultat = await action();
      if (resultat.ok) {
        const { titre, description } = succes(resultat.id);
        toast.success(titre, { description });
        setErreurs(undefined);
        apres?.(resultat.id);
      } else {
        setErreurs(resultat.erreurs);
        toast.error(resultat.message);
      }
    });
  }

  function enregistrer(valeurs: { libelle: string; permissions: string[] }) {
    const id = role?.id ?? null;
    executer(
      () => enregistrerRole(id, valeurs),
      () => ({
        titre:
          id === null
            ? `Rôle « ${valeurs.libelle} » créé`
            : `Rôle « ${valeurs.libelle} » enregistré`,
        description:
          id === null
            ? "Vous pouvez maintenant l’attribuer depuis l’écran Utilisateurs."
            : "Les comptes qui le portent ont ces permissions dès leur prochaine action.",
      }),
      (cree) => (cree !== undefined ? choisir(cree) : undefined),
    );
  }

  function dupliquer() {
    if (!role) return;
    executer(
      () => dupliquerRole(role.id),
      () => ({
        titre: `Copie de « ${role.libelle} » créée`,
        description: "Renommez-la et ajustez ses permissions.",
      }),
      (copie) => (copie !== undefined ? choisir(copie) : undefined),
    );
  }

  function confirmerSuppression() {
    if (!aSupprimer) return;
    const { id, libelle } = aSupprimer;
    executer(
      () => supprimerRole(id),
      () => ({ titre: `Rôle « ${libelle} » supprimé` }),
      () => {
        setASupprimer(null);
        const suivant = tries.find((r) => r.id !== id);
        choisir(suivant?.id ?? "nouveau");
      },
    );
  }

  function annuler() {
    setErreurs(undefined);
    if (selection === "nouveau") choisir(tries[0]?.id ?? "nouveau");
    else setVersion((v) => v + 1);
  }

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
                <BreadcrumbPage>Rôles et permissions</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title="Rôles et permissions"
        description="Un rôle regroupe des permissions ; les rôles prédéfinis ne sont pas modifiables"
        actions={
          <Button variant="secondary" onClick={() => choisir("nouveau")} disabled={enCours}>
            <Plus />
            Nouveau rôle
          </Button>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <nav aria-label="Rôles de l’école">
            <ul className="flex flex-col gap-2">
              {tries.map((r) => (
                <li key={r.id}>
                  <CarteRole
                    libelle={r.libelle}
                    resume={resumeRole(r)}
                    active={r.id === selection}
                    onClick={() => choisir(r.id)}
                  />
                </li>
              ))}
              {selection === "nouveau" ? (
                <li>
                  <CarteRole libelle="Nouveau rôle" resume="Personnalisé · non enregistré" active />
                </li>
              ) : null}
            </ul>
          </nav>
          <p className="text-xs leading-4 text-fg-tertiary">
            Membre et président du jury ne sont pas des rôles : ils sont attribués pour une
            délibération dans la composition de son jury.
          </p>
        </div>

        <EditeurRole
          key={`${selection}:${version}`}
          role={role}
          permissions={permissions}
          fuseau={fuseau}
          enCours={enCours}
          erreurs={erreurs}
          onEnregistrer={enregistrer}
          onAnnuler={annuler}
          onDupliquer={dupliquer}
          onSupprimer={() => role && setASupprimer(role)}
        />
      </div>

      {aSupprimer ? (
        <Confirmation
          enCours={enCours}
          onAnnuler={() => setASupprimer(null)}
          onConfirmer={confirmerSuppression}
          titre={`Supprimer le rôle « ${aSupprimer.libelle} » ?`}
          description={
            aSupprimer.nombreComptes > 0
              ? `Ce rôle est encore attribué à ${aSupprimer.nombreComptes} compte${aSupprimer.nombreComptes > 1 ? "s" : ""} : la suppression sera refusée tant qu’il n’est pas retiré de ces comptes.`
              : "Le rôle disparaîtra de la liste des rôles attribuables. La suppression est inscrite au journal d’audit."
          }
          libelleAction="Supprimer le rôle"
        />
      ) : null}
    </>
  );
}

function CarteRole({
  libelle,
  resume,
  active,
  onClick,
}: {
  libelle: string;
  resume: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:shadow-(--shadow-focus) focus-visible:outline-none",
        active
          ? "border-brand-blue bg-brand-blue-soft"
          : "border-border-subtle bg-bg-surface shadow-(--shadow-card) hover:border-border-strong",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg border",
          active
            ? "border-brand-blue/30 bg-bg-surface text-brand-blue"
            : "border-border-subtle text-fg-tertiary",
        )}
      >
        <ShieldCheck className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium text-fg-primary">{libelle}</span>
        <span className="truncate text-xs text-fg-tertiary">{resume}</span>
      </span>
    </button>
  );
}
