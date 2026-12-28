"use client";

import {
  Eye,
  History,
  KeyRound,
  Mail,
  MoreHorizontal,
  Pencil,
  ShieldCheck,
  UserCheck,
  UserMinus,
  UserX,
} from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROUTES } from "@/lib/routes";

import { peutDesactiver, peutRetirer } from "../libelles";
import type { CompteResume } from "../types";

export type ActionCompte =
  | "fiche"
  | "modifier"
  | "lien"
  | "deverrouiller"
  | "reinitialiser-2fa"
  | "desactiver"
  | "reactiver"
  | "retirer";

/** Menu « … » d'une ligne : actions selon le statut du compte (maquettes « actions d’un compte »). */
export function MenuCompte({
  compte,
  moiId,
  onAction,
}: {
  compte: CompteResume;
  moiId: number;
  onAction: (action: ActionCompte) => void;
}) {
  const t = useTranslations("securite.utilisateurs.menu");
  const nom = `${compte.prenom} ${compte.nom}`;
  const desactive = compte.statut === "DESACTIVE";
  const invite = compte.statut === "INVITATION_ENVOYEE";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost-muted" size="sm" aria-label={t("actions", { nom })}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuLabel>
          {/* La fin du verrouillage est sur la fiche : la liste de l'API ne la donne pas. */}
          {compte.statut === "VERROUILLE" ? t("verrouille", { nom }) : nom}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onAction("fiche")}>
          <Eye />
          {t("fiche")}
        </DropdownMenuItem>
        {!desactive ? (
          <DropdownMenuItem onSelect={() => onAction("modifier")}>
            <Pencil />
            {t("modifier")}
          </DropdownMenuItem>
        ) : null}
        {compte.statut === "EN_ATTENTE_ACTIVATION" || invite ? (
          <DropdownMenuItem onSelect={() => onAction("lien")}>
            <Mail />
            {invite ? t("lienInvitation") : t("lien")}
          </DropdownMenuItem>
        ) : null}
        {compte.statut === "VERROUILLE" ? (
          <>
            <DropdownMenuItem onSelect={() => onAction("deverrouiller")}>
              <KeyRound />
              {t("deverrouiller")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction("reinitialiser-2fa")}>
              <ShieldCheck />
              {t("reinitialiser")}
            </DropdownMenuItem>
          </>
        ) : null}
        {desactive ? (
          <DropdownMenuItem onSelect={() => onAction("reactiver")}>
            <UserCheck />
            {t("reactiver")}
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link href={`${ROUTES.audit}?utilisateur=${compte.id}`}>
            <History />
            {t("journal")}
          </Link>
        </DropdownMenuItem>
        {peutDesactiver(compte, moiId) || peutRetirer(compte, moiId) || invite ? (
          <DropdownMenuSeparator />
        ) : null}
        {peutRetirer(compte, moiId) || invite ? (
          <DropdownMenuItem destructive onSelect={() => onAction("retirer")}>
            <UserMinus />
            {invite ? t("retirerInvitation") : t("retirer")}
          </DropdownMenuItem>
        ) : null}
        {peutDesactiver(compte, moiId) ? (
          <DropdownMenuItem destructive onSelect={() => onAction("desactiver")}>
            <UserX />
            {t("desactiver")}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
