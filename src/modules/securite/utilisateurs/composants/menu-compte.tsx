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
  UserX,
} from "lucide-react";
import Link from "next/link";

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

import { heureDans, peutDesactiver } from "../libelles";
import type { CompteResume } from "../types";

export type ActionCompte =
  | "fiche"
  | "modifier"
  | "lien"
  | "deverrouiller"
  | "reinitialiser-2fa"
  | "desactiver"
  | "reactiver";

/** Menu « … » d'une ligne : actions selon le statut du compte (maquettes « actions d’un compte »). */
export function MenuCompte({
  compte,
  moiId,
  fuseau,
  onAction,
}: {
  compte: CompteResume;
  moiId: number;
  fuseau: string;
  onAction: (action: ActionCompte) => void;
}) {
  const nom = `${compte.prenom} ${compte.nom}`;
  const finVerrou = heureDans(compte.verrouilleJusqua, fuseau);
  const desactive = compte.statut === "DESACTIVE";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost-muted" size="sm" aria-label={`Actions sur le compte de ${nom}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuLabel>
          {nom}
          {compte.statut === "VERROUILLE" && finVerrou ? ` · verrouillé jusqu’à ${finVerrou}` : ""}
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onAction("fiche")}>
          <Eye />
          Voir la fiche
        </DropdownMenuItem>
        {!desactive ? (
          <DropdownMenuItem onSelect={() => onAction("modifier")}>
            <Pencil />
            Modifier le compte
          </DropdownMenuItem>
        ) : null}
        {compte.statut === "EN_ATTENTE_ACTIVATION" ? (
          <DropdownMenuItem onSelect={() => onAction("lien")}>
            <Mail />
            Renvoyer le lien d’activation
          </DropdownMenuItem>
        ) : null}
        {compte.statut === "VERROUILLE" ? (
          <>
            <DropdownMenuItem onSelect={() => onAction("deverrouiller")}>
              <KeyRound />
              Déverrouiller le compte
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onAction("reinitialiser-2fa")}>
              <ShieldCheck />
              Réinitialiser la double authentification
            </DropdownMenuItem>
          </>
        ) : null}
        {desactive ? (
          <DropdownMenuItem onSelect={() => onAction("reactiver")}>
            <UserCheck />
            Réactiver le compte
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem asChild>
          <Link href={`${ROUTES.audit}?utilisateur=${compte.id}`}>
            <History />
            Voir le journal du compte
          </Link>
        </DropdownMenuItem>
        {peutDesactiver(compte, moiId) ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={() => onAction("desactiver")}>
              <UserX />
              Désactiver le compte
            </DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
