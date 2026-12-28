"use client";

import { Copy, Lock, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxTree, type CheckboxTreeNode } from "@/components/ui/checkbox-tree";
import { InputField } from "@/components/ui/input-field";
import type { TraducteurLibre } from "@/i18n/cles";
import { traduireMessage } from "@/i18n/cles";
import { cn } from "@/lib/utils";

import {
  compteurPermissions,
  grouperPermissions,
  permissionsProposees,
  PERMISSION_PLATEFORME,
  repartirEnColonnes,
  sousTitreRole,
  type GroupePermissions,
} from "../libelles";
import { schemaNouveauRole, schemaRole } from "../schemas";
import type { PermissionResponse, RoleResponse } from "../types";

/**
 * Éditeur d'un rôle (maquette « Utilisateurs – rôles et permissions ») : libellé et matrice des
 * permissions groupées par module, sur deux colonnes. Un rôle prédéfini s'affiche en lecture
 * seule, avec « Dupliquer » ; un rôle personnalisé s'enregistre ou se supprime. `role` absent :
 * nouveau rôle, qui demande aussi un code (fixé à la création, comme dans l'API).
 */
export function EditeurRole({
  role,
  permissions,
  enCours,
  erreurs,
  onEnregistrer,
  onAnnuler,
  onDupliquer,
  onSupprimer,
}: {
  role?: RoleResponse;
  permissions: PermissionResponse[];
  enCours: boolean;
  /** Erreurs par champ renvoyées par l'enregistrement (`code`, `libelle`). */
  erreurs?: Record<string, string>;
  /** `code` seulement pour un nouveau rôle. */
  onEnregistrer: (valeurs: { code?: string; libelle: string; permissions: string[] }) => void;
  onAnnuler: () => void;
  onDupliquer: () => void;
  onSupprimer: () => void;
}) {
  const t = useTranslations();
  const libre = t as unknown as TraducteurLibre;
  const lectureSeule = role?.predefini ?? false;
  const [code, setCode] = useState("");
  const [libelle, setLibelle] = useState(role?.libelle ?? "");
  const [accordees, setAccordees] = useState<string[]>(() =>
    permissionsProposees(role?.permissions ?? [], permissions),
  );
  const [erreursLocales, setErreursLocales] = useState<Record<string, string>>({});

  const groupes = useMemo(() => grouperPermissions(libre, permissions), [libre, permissions]);
  const colonnes = useMemo(() => repartirEnColonnes(groupes), [groupes]);
  const total = groupes.reduce((n, g) => n + g.permissions.length, 0);
  const nombreAccordees = permissionsProposees(accordees, permissions).length;
  const erreurCode = erreursLocales.code ?? erreurs?.code;
  const erreurLibelle = erreursLocales.libelle ?? erreurs?.libelle;

  function effacer(champ: string) {
    setErreursLocales(({ [champ]: _efface, ...reste }) => reste);
  }

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    // Le code n'est saisi qu'à la création : il ne change plus ensuite.
    const lecture = role
      ? schemaRole.safeParse({ libelle, permissions: accordees })
      : schemaNouveauRole.safeParse({ code, libelle, permissions: accordees });
    if (!lecture.success) {
      const locales: Record<string, string> = {};
      for (const i of lecture.error.issues) {
        locales[String(i.path[0])] ??= traduireMessage(libre, i.message);
      }
      setErreursLocales(locales);
      return;
    }
    setErreursLocales({});
    const valeurs = {
      libelle: lecture.data.libelle,
      permissions: permissionsProposees(lecture.data.permissions, permissions),
    };
    onEnregistrer(role ? valeurs : { ...valeurs, code: code.trim().toUpperCase() });
  }

  return (
    <form
      onSubmit={enregistrer}
      noValidate
      aria-labelledby="titre-role"
      className="flex min-w-0 flex-col gap-5 rounded-xl bg-bg-surface p-6 shadow-(--shadow-card)"
    >
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="titre-role" className="text-lg leading-7 font-semibold text-fg-primary">
            {role ? role.libelle : t("securite.roles.nouveau")}
          </h2>
          {role ? (
            <Badge
              variant={lectureSeule ? "neutral" : "violet"}
              layout={lectureSeule ? "icon" : "default"}
              icon={lectureSeule ? <Lock className="size-3" /> : undefined}
            >
              {lectureSeule ? t("securite.roles.predefini") : t("securite.roles.personnalise")}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-fg-tertiary">
          {role ? sousTitreRole(libre, role) : t("securite.roles.nouveauAide")}
        </p>
      </header>

      <fieldset disabled={lectureSeule || enCours} className="flex min-w-0 flex-col gap-5">
        <div className="grid max-w-2xl gap-4 sm:grid-cols-2">
          {role ? null : (
            <InputField
              label={t("securite.roles.code")}
              required
              value={code}
              maxLength={40}
              autoComplete="off"
              description={t("securite.roles.codeAide")}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                effacer("code");
              }}
              error={erreurCode}
            />
          )}
          <InputField
            label={t("securite.roles.libelle")}
            required
            value={libelle}
            maxLength={100}
            onChange={(e) => {
              setLibelle(e.target.value);
              effacer("libelle");
            }}
            error={erreurLibelle}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-sm font-medium text-fg-primary">
              {t("securite.roles.permissions")}
            </h3>
            <p className="text-xs text-fg-tertiary">
              {compteurPermissions(libre, nombreAccordees, total)}{" "}
              {t("securite.roles.reservee", { code: PERMISSION_PLATEFORME })}
            </p>
          </div>
          <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
            {colonnes.map((colonne, i) => (
              <CheckboxTree
                key={i}
                nodes={versNoeuds(colonne)}
                value={accordees}
                onValueChange={setAccordees}
                // Libellé et code sur deux lignes (maquette) : la ligne prend sa hauteur.
                className={cn(
                  "[&_[role=treeitem]>div]:h-auto [&_[role=treeitem]>div]:min-h-8 [&_[role=treeitem]>div]:py-1",
                  lectureSeule && "[&_label]:cursor-default",
                )}
              />
            ))}
          </div>
        </div>
      </fieldset>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border-divider pt-4">
        <div>
          {lectureSeule ? (
            <p className="text-xs text-fg-tertiary">{t("securite.roles.lectureSeule")}</p>
          ) : role ? (
            <Button type="button" variant="ghost-muted" onClick={onSupprimer} disabled={enCours}>
              <Trash2 />
              {t("securite.roles.supprimer")}
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role ? (
            <Button type="button" variant="secondary" onClick={onDupliquer} disabled={enCours}>
              <Copy />
              {t("securite.roles.dupliquer")}
            </Button>
          ) : null}
          {lectureSeule ? null : (
            <>
              <Button type="button" variant="secondary" onClick={onAnnuler} disabled={enCours}>
                {t("commun.annuler")}
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {t("securite.roles.enregistrer")}
              </Button>
            </>
          )}
        </div>
      </footer>
    </form>
  );
}

/** Un nœud par module ; chaque permission montre son libellé et son code. */
function versNoeuds(groupes: readonly GroupePermissions[]): CheckboxTreeNode[] {
  return groupes.map((g) => ({
    id: `module:${g.module}`,
    label: <span className="font-medium">{g.groupe}</span>,
    children: g.permissions.map((p) => ({
      id: p.code,
      label: (
        <span className="flex flex-col">
          <span className="truncate text-sm leading-4 text-fg-primary">{p.libelle}</span>
          <span className="truncate text-xs leading-4 text-fg-tertiary">{p.code}</span>
        </span>
      ),
    })),
  }));
}
