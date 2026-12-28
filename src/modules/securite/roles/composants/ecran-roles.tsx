"use client";

import { Plus, ShieldCheck } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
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
import type { TraducteurLibre } from "@/i18n/cles";
import { cn } from "@/lib/utils";

import { Confirmation } from "../../utilisateurs/composants/confirmation";
import { creerRole, modifierRole, supprimerRole } from "../actions";
import { resumeRole, trierRoles } from "../libelles";
import type { PermissionResponse, ResultatRole, RoleResponse } from "../types";
import { DialogueCopie } from "./dialogue-copie";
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
}: {
  roles: RoleResponse[];
  permissions: PermissionResponse[];
  /** Valeur de ?role= lue par la page. */
  roleInitial?: string;
  codeEcole?: string;
}) {
  const t = useTranslations();
  const libre = t as unknown as TraducteurLibre;
  const router = useRouter();
  const chemin = usePathname();
  const tries = useMemo(() => trierRoles(roles), [roles]);
  const [demandee, setDemandee] = useState<Selection | undefined>(() =>
    roleInitial === "nouveau" ? "nouveau" : roleInitial ? Number(roleInitial) : undefined,
  );
  const [version, setVersion] = useState(0);
  const [erreurs, setErreurs] = useState<Record<string, string>>();
  const [aSupprimer, setASupprimer] = useState<RoleResponse | null>(null);
  const [aCopier, setACopier] = useState<RoleResponse | null>(null);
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

  function enregistrer(valeurs: { code?: string; libelle: string; permissions: string[] }) {
    const { libelle, permissions: accordees } = valeurs;
    if (role) {
      executer(
        () => modifierRole(role.id, { libelle, permissions: accordees }),
        () => ({
          titre: t("securite.roles.enregistre", { libelle }),
          description: t("securite.roles.enregistreDetail"),
        }),
      );
      return;
    }
    executer(
      () => creerRole({ code: valeurs.code ?? "", libelle, permissions: accordees }),
      () => ({ titre: t("securite.roles.cree", { libelle }), description: t("securite.roles.creeDetail") }),
      (cree) => (cree !== undefined ? choisir(cree) : undefined),
    );
  }

  function confirmerSuppression() {
    if (!aSupprimer) return;
    const { id, libelle } = aSupprimer;
    executer(
      () => supprimerRole(id),
      () => ({ titre: t("securite.roles.supprime", { libelle }) }),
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
              <BreadcrumbItem>{t("securite.roles.administration")}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{t("securite.roles.titre")}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        }
        title={t("securite.roles.titre")}
        description={t("securite.roles.description")}
        actions={
          <Button variant="secondary" onClick={() => choisir("nouveau")} disabled={enCours}>
            <Plus />
            {t("securite.roles.nouveau")}
          </Button>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          <nav aria-label={t("securite.roles.listeRoles")}>
            <ul className="flex flex-col gap-2">
              {tries.map((r) => (
                <li key={r.id}>
                  <CarteRole
                    libelle={r.libelle}
                    resume={resumeRole(libre, r)}
                    active={r.id === selection}
                    onClick={() => choisir(r.id)}
                  />
                </li>
              ))}
              {selection === "nouveau" ? (
                <li>
                  <CarteRole
                    libelle={t("securite.roles.nouveau")}
                    resume={t("securite.roles.nouveauResume")}
                    active
                  />
                </li>
              ) : null}
            </ul>
          </nav>
          <p className="text-xs leading-4 text-fg-tertiary">
            {t("securite.roles.jury")}
          </p>
        </div>

        <EditeurRole
          key={`${selection}:${version}`}
          role={role}
          permissions={permissions}
          enCours={enCours}
          erreurs={erreurs}
          onEnregistrer={enregistrer}
          onAnnuler={annuler}
          onDupliquer={() => role && setACopier(role)}
          onSupprimer={() => role && setASupprimer(role)}
        />
      </div>

      {aSupprimer ? (
        <Confirmation
          enCours={enCours}
          onAnnuler={() => setASupprimer(null)}
          onConfirmer={confirmerSuppression}
          titre={t("securite.roles.supprimerTitre", { libelle: aSupprimer.libelle })}
          description={t("securite.roles.supprimerDetail")}
          libelleAction={t("securite.roles.supprimer")}
        />
      ) : null}

      {aCopier ? (
        <DialogueCopie
          role={aCopier}
          onFermer={() => setACopier(null)}
          onCopie={(copie) => {
            setACopier(null);
            choisir(copie);
          }}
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
