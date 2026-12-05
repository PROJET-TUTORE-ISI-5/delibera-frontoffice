"use client";

import { Copy, Lock, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxTree, type CheckboxTreeNode } from "@/components/ui/checkbox-tree";
import { InputField } from "@/components/ui/input-field";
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
import { schemaRole } from "../schemas";
import type { PermissionResponse, RoleResponse } from "../types";

/**
 * Éditeur d'un rôle (maquette « Utilisateurs – rôles et permissions ») : libellé et matrice des
 * permissions groupées, sur deux colonnes. Un rôle prédéfini s'affiche en lecture seule, avec
 * « Dupliquer » ; un rôle personnalisé s'enregistre ou se supprime. `role` absent : nouveau rôle.
 */
export function EditeurRole({
  role,
  permissions,
  fuseau,
  enCours,
  erreurs,
  onEnregistrer,
  onAnnuler,
  onDupliquer,
  onSupprimer,
}: {
  role?: RoleResponse;
  permissions: PermissionResponse[];
  fuseau: string;
  enCours: boolean;
  /** Erreurs par champ renvoyées par l'enregistrement (`libelle`). */
  erreurs?: Record<string, string>;
  onEnregistrer: (valeurs: { libelle: string; permissions: string[] }) => void;
  onAnnuler: () => void;
  onDupliquer: () => void;
  onSupprimer: () => void;
}) {
  const lectureSeule = role?.predefini ?? false;
  const [libelle, setLibelle] = useState(role?.libelle ?? "");
  const [accordees, setAccordees] = useState<string[]>(() =>
    permissionsProposees(role?.permissions ?? [], permissions),
  );
  const [erreurLocale, setErreurLocale] = useState<string>();

  const groupes = useMemo(() => grouperPermissions(permissions), [permissions]);
  const colonnes = useMemo(() => repartirEnColonnes(groupes), [groupes]);
  const total = groupes.reduce((n, g) => n + g.permissions.length, 0);
  const nombreAccordees = permissionsProposees(accordees, permissions).length;
  const erreurLibelle = erreurLocale ?? erreurs?.libelle;

  function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    const lecture = schemaRole.safeParse({ libelle, permissions: accordees });
    if (!lecture.success) {
      setErreurLocale(lecture.error.issues.find((i) => i.path[0] === "libelle")?.message);
      return;
    }
    setErreurLocale(undefined);
    onEnregistrer({
      libelle: lecture.data.libelle,
      permissions: permissionsProposees(lecture.data.permissions, permissions),
    });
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
            {role ? role.libelle : "Nouveau rôle"}
          </h2>
          {role ? (
            <Badge
              variant={lectureSeule ? "neutral" : "violet"}
              layout={lectureSeule ? "icon" : "default"}
              icon={lectureSeule ? <Lock className="size-3" /> : undefined}
            >
              {lectureSeule ? "Prédéfini" : "Personnalisé"}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-fg-tertiary">
          {role
            ? sousTitreRole(role, fuseau)
            : "Choisissez un libellé et cochez les permissions que ce rôle accorde."}
        </p>
      </header>

      <fieldset disabled={lectureSeule || enCours} className="flex min-w-0 flex-col gap-5">
        <InputField
          label="Libellé du rôle"
          required
          className="max-w-sm"
          value={libelle}
          maxLength={80}
          onChange={(e) => {
            setLibelle(e.target.value);
            setErreurLocale(undefined);
          }}
          error={erreurLibelle}
        />

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h3 className="text-sm font-medium text-fg-primary">Permissions</h3>
            <p className="text-xs text-fg-tertiary">
              {compteurPermissions(nombreAccordees, total)} {PERMISSION_PLATEFORME} est réservée à
              l’administration de la plateforme.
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
            <p className="text-xs text-fg-tertiary">
              Rôle prédéfini, en lecture seule : dupliquez-le pour l’adapter.
            </p>
          ) : role ? (
            <Button type="button" variant="ghost-muted" onClick={onSupprimer} disabled={enCours}>
              <Trash2 />
              Supprimer le rôle
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role ? (
            <Button type="button" variant="secondary" onClick={onDupliquer} disabled={enCours}>
              <Copy />
              Dupliquer
            </Button>
          ) : null}
          {lectureSeule ? null : (
            <>
              <Button type="button" variant="secondary" onClick={onAnnuler} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                Enregistrer le rôle
              </Button>
            </>
          )}
        </div>
      </footer>
    </form>
  );
}

/** Un nœud par groupe ; chaque permission montre son libellé et son code. */
function versNoeuds(groupes: readonly GroupePermissions[]): CheckboxTreeNode[] {
  return groupes.map((g) => ({
    id: `groupe:${g.groupe}`,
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
