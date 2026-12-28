"use client";

import { CheckCircle2, Circle, Info, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useFormatage } from "@/i18n/formatage";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { constituerJury } from "../actions-cloture";
import { cheminDeliberation } from "../libelles";
import type { CompteDesignable, DeliberationVue } from "../types";

/**
 * Composition du jury (CU17, maquette « Jury · constituer le jury ») : exactement un président
 * et au moins un membre, comptes actifs de l'école, chacun une fois. L'API remplace la
 * composition et prévient par courriel les personnes ajoutées ou dont la qualité change.
 */
export function CompositionJury({
  deliberation: d,
  comptes,
  fuseau,
}: {
  deliberation: DeliberationVue;
  comptes: CompteDesignable[];
  fuseau: string;
}) {
  const { formaterDate } = useFormatage();
  const t = useTranslations("deliberation.ecrans");
  const router = useRouter();
  const figee = d.statut === "CLOTUREE";
  const [presidentId, setPresidentId] = useState<number | undefined>(
    d.jury.find((m) => m.qualite === "PRESIDENT")?.utilisateurId,
  );
  const [membreIds, setMembreIds] = useState<number[]>(
    d.jury.filter((m) => m.qualite === "MEMBRE").map((m) => m.utilisateurId),
  );
  const [ajout, setAjout] = useState<string>();
  const [erreur, setErreur] = useState<string>();
  const [enCours, demarrer] = useTransition();

  // `comptes` ne contient que les comptes actifs : une personne désignée absente de la liste a
  // un compte inactif (`compteActif`, décision 0030 de l'API).
  const compte = (id: number) => comptes.find((c) => c.id === id);
  const actif = (id: number) => compte(id) !== undefined;
  const nom = (id: number) =>
    compte(id)?.nomComplet ??
    d.jury.find((m) => m.utilisateurId === id)?.nomComplet ??
    t("compte", { id });
  const designation = (id: number) => d.jury.find((m) => m.utilisateurId === id)?.dateDesignation;
  const option = (c: CompteDesignable) => ({
    value: String(c.id),
    label: `${c.nomComplet} · ${c.email}`,
  });
  const optionsPresident = comptes.filter((c) => !membreIds.includes(c.id)).map(option);
  const optionsMembres = comptes
    .filter((c) => c.id !== presidentId && !membreIds.includes(c.id))
    .map(option);
  const tousActifs = [presidentId, ...membreIds]
    .filter((x): x is number => x !== undefined)
    .every(actif);
  const presidentInactif =
    presidentId !== undefined && !actif(presidentId) ? nom(presidentId) : null;
  const controles = [
    { libelle: t("seulPresident"), ok: presidentId !== undefined },
    { libelle: t("moinsMembre"), ok: membreIds.length > 0 },
    { libelle: t("tousComptesDesignesActifs"), ok: tousActifs },
  ];

  function ajouter() {
    if (ajout === undefined) return;
    setMembreIds((l) => [...l, Number(ajout)]);
    setAjout(undefined);
    setErreur(undefined);
  }

  function enregistrer() {
    if (!controles.every((c) => c.ok)) {
      setErreur(t("compositionRespecteControlesCi"));
      return;
    }
    setErreur(undefined);
    demarrer(async () => {
      const resultat = await constituerJury(d.id, presidentId, membreIds);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success(t("juryEnregistre"), {
        description: t("personnesAjouteesOuDont"),
      });
      router.push(cheminDeliberation(d.id));
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {figee ? (
        <Alert variant="neutral">
          <AlertDescription>{t("deliberationClotureeCompositionJury")}</AlertDescription>
        </Alert>
      ) : null}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
            <div>
              <h2 className="text-base font-semibold text-fg-primary">{t("presidentJury")}</h2>
              <p className="text-sm text-fg-tertiary">{t("exactementPresidentIlValide")}</p>
            </div>
            <Field>
              <FieldLabel htmlFor="president" required>
                {t("president")}
              </FieldLabel>
              <Combobox
                id="president"
                options={optionsPresident}
                value={presidentId === undefined ? undefined : String(presidentId)}
                onValueChange={(v) => {
                  setPresidentId(v ? Number(v) : undefined);
                  setErreur(undefined);
                }}
                placeholder={t("choisirPresident")}
                searchPlaceholder={t("nomOuAdresseE")}
                disabled={figee}
              />
              {presidentInactif ? (
                <FieldDescription className="text-status-danger">
                  {t("presidentInactif", { nom: presidentInactif })}
                </FieldDescription>
              ) : (
                <FieldDescription>{t("choisiParmiComptesActifs")}</FieldDescription>
              )}
            </Field>
          </section>

          <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
            <div>
              <h2 className="text-base font-semibold text-fg-primary">
                Membres du jury ({membreIds.length})
              </h2>
              <p className="text-sm text-fg-tertiary">{t("moinsMembreMembresConsultent")}</p>
            </div>
            {!figee ? (
              <div className="flex gap-2">
                <Combobox
                  className="flex-1"
                  options={optionsMembres}
                  value={ajout}
                  onValueChange={setAjout}
                  placeholder={t("ajouterMembreNomOu")}
                  searchPlaceholder={t("nomOuAdresseE")}
                />
                <Button variant="secondary" onClick={ajouter} disabled={ajout === undefined}>
                  <Plus />
                  {t("ajouter")}
                </Button>
              </div>
            ) : null}
            {membreIds.length === 0 ? (
              <p className="text-sm text-fg-tertiary">{t("aucunMembreDesigne")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-border-divider">
                {membreIds.map((m) => {
                  const c = compte(m);
                  const date = designation(m);
                  return (
                    <li key={m} className="flex items-center gap-3 py-3">
                      <span className="flex size-8 items-center justify-center rounded-full bg-brand-blue-soft text-xs font-medium text-brand-blue-deep">
                        {nom(m)
                          .split(" ")
                          .map((x) => x.charAt(0))
                          .join("")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                      <span className="flex-1 text-sm">
                        <span className="font-medium text-fg-primary">{nom(m)}</span>
                        <span className="block text-xs text-fg-tertiary">
                          {c?.email ?? t("compteInactifRemplacer")}
                          {date
                            ? t("designeE", { date: formaterDate(date, fuseau) })
                            : " · nouveau"}
                        </span>
                      </span>
                      <Badge variant="neutral" size="sm">
                        {t("membre")}
                      </Badge>
                      <Badge variant={c ? "success-soft" : "danger-soft"} size="sm">
                        {c ? t("actif") : t("inactif")}
                      </Badge>
                      {!figee ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Retirer ${nom(m)}`}
                          onClick={() => setMembreIds((l) => l.filter((x) => x !== m))}
                        >
                          <X />
                        </Button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-fg-primary">{t("droitsJury")}</h2>
              <Badge variant="blue" size="sm">
                {d.niveauCode} · {d.anneeCode}
              </Badge>
            </div>
            <div className="flex flex-col gap-2 rounded-md bg-black/3 p-4 text-sm text-fg-secondary dark:bg-white/5">
              <p>{t("presidentStatuerValiderCloturer")}</p>
              <p>{t("membresConsulterDossiersStatuer")}</p>
              <p className="text-xs text-fg-tertiary">{t("cesDroitsValentDeliberation")}</p>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold text-fg-primary">{t("controles")}</h3>
              <ul className="flex flex-col gap-1 text-sm">
                {controles.map((c) => (
                  <li
                    key={c.libelle}
                    className={cn(
                      "flex items-center gap-2",
                      c.ok ? "text-fg-secondary" : "text-status-danger",
                    )}
                  >
                    {c.ok ? (
                      <CheckCircle2 className="size-4 text-status-success" aria-hidden />
                    ) : (
                      <Circle className="size-4" aria-hidden />
                    )}
                    {c.libelle}
                    <span className="sr-only">{c.ok ? t("respecte") : t("corriger")}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          {!figee ? (
            <div className="flex gap-3 rounded-(--radius-card) border border-border-subtle bg-bg-surface p-4 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-fg-tertiary" aria-hidden />
              <p>
                <span className="font-medium text-fg-primary">{t("avisDesignationEMail")}</span>
                <span className="block text-fg-secondary">
                  {t("enregistrementChaquePersonneAjoutee")}
                </span>
              </p>
            </div>
          ) : null}
        </aside>
      </div>

      {erreur ? (
        <Alert variant="danger">
          <AlertDescription>{erreur}</AlertDescription>
        </Alert>
      ) : null}
      <div className="flex justify-end gap-3 border-t border-border-divider pt-4">
        <Link href={cheminDeliberation(d.id)} className={buttonVariants({ variant: "ghost" })}>
          {figee ? t("retour") : t("annuler")}
        </Link>
        {!figee ? (
          <Button variant="primary" onClick={enregistrer} loading={enCours}>
            <CheckCircle2 />
            {t("enregistrerNotifier")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
