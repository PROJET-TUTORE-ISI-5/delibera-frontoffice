"use client";

import { useTranslations } from "next-intl";

import type { EntreeAudit } from "../types";

/**
 * Auteur d'une entrée. Cliquer le nom filtre le journal sur cet auteur : l'auditeur n'a pas accès à
 * la liste des comptes (UTILISATEUR_GERER), le filtre « Utilisateur » part donc du journal.
 */
export function Auteur({
  entree,
  onFiltrer,
}: {
  entree: EntreeAudit;
  onFiltrer: (utilisateurId: number) => void;
}) {
  const t = useTranslations("audit.ecrans");
  if (entree.utilisateurId === null) {
    return <span className="text-fg-tertiary">{entree.auteur ?? t("nonIdentifie")}</span>;
  }
  const id = entree.utilisateurId;
  const nom = entree.auteur ?? t("utilisateur2", { id });
  return (
    <button
      type="button"
      title={t("voirActions", { nom })}
      onClick={(e) => {
        e.stopPropagation();
        onFiltrer(id);
      }}
      className="cursor-pointer text-left text-fg-primary underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none"
    >
      {nom}
    </button>
  );
}
