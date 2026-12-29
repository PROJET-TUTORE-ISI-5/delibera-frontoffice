"use client";

import { FileDown, KeyRound, UserRound } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/filter";
import { SelectMenu } from "@/components/ui/select-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useFormatage } from "@/i18n/formatage";

import { emettreCodeEtudiant, emettreCodesNiveau } from "../actions";
import type { AccesEtudiant, CodeAccesEmis, StatutAcces } from "../types";

type Option = { id: number; code: string; libelle?: string };

const TONS: Record<StatutAcces, "neutral" | "orange" | "red" | "green"> = {
  SANS_ACCES: "neutral",
  CODE_EN_ATTENTE: "orange",
  CODE_EXPIRE: "red",
  ACTIF: "green",
};

/** Télécharge un PDF reçu en base64 par la Server Action. */
function telecharger(nom: string, base64: string) {
  const octets = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([octets], { type: "application/pdf" }));
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nom;
  lien.click();
  URL.revokeObjectURL(url);
}

/**
 * Accès des étudiants au portail (décision 0048 de l'API) : état de chaque inscrit du niveau,
 * feuille PDF des codes à distribuer, nouveau code pour un étudiant (mot de passe oublié).
 */
export function EcranAccesEtudiants({
  annees,
  niveaux,
  anneeId,
  niveauId,
  acces,
  fuseau,
}: {
  annees: Option[];
  niveaux: Option[];
  anneeId: number | undefined;
  niveauId: number | undefined;
  acces: AccesEtudiant[] | null;
  fuseau: string;
}) {
  const t = useTranslations("portail.acces");
  const { formaterDate, formaterDateHeure } = useFormatage();
  const router = useRouter();
  const chemin = usePathname();
  const [navigation, naviguer] = useTransition();
  const [emission, emettre] = useTransition();
  const [message, setMessage] = useState<{ ton: "success" | "danger"; texte: string }>();
  const [code, setCode] = useState<CodeAccesEmis>();

  const filtrer = (a: number | undefined, n: number | undefined) =>
    naviguer(() => {
      const p = new URLSearchParams();
      if (a) p.set("anneeId", String(a));
      if (n) p.set("niveauId", String(n));
      router.replace(`${chemin}?${p}`, { scroll: false });
    });

  function feuille(tous: boolean) {
    if (!anneeId || !niveauId) return;
    setMessage(undefined);
    emettre(async () => {
      const r = await emettreCodesNiveau(anneeId, niveauId, tous);
      if (!r.ok) {
        setMessage({ ton: "danger", texte: r.message });
        return;
      }
      telecharger(r.valeur.nom, r.valeur.base64);
      setMessage({ ton: "success", texte: t("feuilleTelechargee") });
      router.refresh();
    });
  }

  function codeUnique(etudiantId: number) {
    setMessage(undefined);
    emettre(async () => {
      const r = await emettreCodeEtudiant(etudiantId);
      if (r.ok) {
        setCode(r.valeur);
        router.refresh();
      } else {
        setMessage({ ton: "danger", texte: r.message });
      }
    });
  }

  const options = (liste: Option[]) =>
    liste.map((o) => ({ value: String(o.id), label: o.code, description: o.libelle }));
  const compte = (s: StatutAcces) => acces?.filter((a) => a.statut === s).length ?? 0;

  return (
    <div className="flex flex-col gap-6" aria-busy={navigation}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FilterBar>
          <SelectMenu
            label={t("annee")}
            value={anneeId ? String(anneeId) : ""}
            onValueChange={(v) => filtrer(Number(v) || undefined, niveauId)}
            options={options(annees)}
          />
          <SelectMenu
            label={t("niveau")}
            value={niveauId ? String(niveauId) : ""}
            onValueChange={(v) => filtrer(anneeId, Number(v) || undefined)}
            options={options(niveaux)}
          />
        </FilterBar>
        {acces && acces.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" loading={emission} onClick={() => feuille(true)}>
              {t("tousLesCodes")}
            </Button>
            <Button variant="primary" loading={emission} onClick={() => feuille(false)}>
              <FileDown />
              {t("codesManquants")}
            </Button>
          </div>
        ) : null}
      </div>
      <Alert variant="info">
        <AlertDescription>{t("explication")}</AlertDescription>
      </Alert>
      {message ? (
        <Alert variant={message.ton}>
          <AlertDescription>{message.texte}</AlertDescription>
        </Alert>
      ) : null}
      {acces === null || acces.length === 0 ? (
        <EmptyState
          icon={<UserRound />}
          title={t("aucunInscrit")}
          description={t("aucunInscritDetail")}
        />
      ) : (
        <>
          <p className="text-sm text-fg-secondary">
            {t("resume", {
              actifs: compte("ACTIF"),
              attente: compte("CODE_EN_ATTENTE"),
              sans: compte("SANS_ACCES") + compte("CODE_EXPIRE"),
            })}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("matricule")}</TableHead>
                <TableHead>{t("etudiant")}</TableHead>
                <TableHead>{t("statut")}</TableHead>
                <TableHead>{t("detail")}</TableHead>
                <TableHead className="text-right">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {acces.map((a) => (
                <TableRow key={a.etudiantId}>
                  <TableCell className="tabular-nums">{a.matricule}</TableCell>
                  <TableCell>
                    {a.nom} {a.prenom}
                  </TableCell>
                  <TableCell>
                    <Badge variant={TONS[a.statut]}>{t(`statuts.${a.statut}`)}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-fg-secondary">
                    {a.codeExpireLe
                      ? t("expireLe", { date: formaterDate(a.codeExpireLe, fuseau) })
                      : a.derniereConnexion
                        ? t("derniereConnexion", {
                            date: formaterDateHeure(a.derniereConnexion, fuseau),
                          })
                        : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={emission}
                      onClick={() => codeUnique(a.etudiantId)}
                    >
                      <KeyRound />
                      {t("nouveauCode")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
      <Dialog open={!!code} onOpenChange={(o) => !o && setCode(undefined)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("codeDe", { nom: code ? `${code.prenom} ${code.nom}` : "" })}
            </DialogTitle>
            <DialogDescription>{t("codeUneFois")}</DialogDescription>
          </DialogHeader>
          {code ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-fg-secondary">{t("codeEcole")}</dt>
              <dd className="font-medium">{code.codeEcole ?? "—"}</dd>
              <dt className="text-fg-secondary">{t("matricule")}</dt>
              <dd className="font-medium">{code.matricule}</dd>
              <dt className="text-fg-secondary">{t("code")}</dt>
              <dd className="flex items-center gap-2 font-mono text-lg font-semibold tracking-wider">
                {code.code}
                <CopyButton value={code.code} />
              </dd>
              <dt className="text-fg-secondary">{t("valable")}</dt>
              <dd>{formaterDate(code.expireLe, fuseau)}</dd>
            </dl>
          ) : null}
          <DialogFooter>
            <Button variant="primary" onClick={() => setCode(undefined)}>
              {t("fermer")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
