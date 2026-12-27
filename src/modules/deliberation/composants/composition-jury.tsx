"use client";

import { CheckCircle2, Circle, Info, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { formaterDate } from "@/lib/format";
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
    `Compte n° ${id}`;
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
    { libelle: "Un seul président", ok: presidentId !== undefined },
    { libelle: "Au moins un membre", ok: membreIds.length > 0 },
    { libelle: "Tous les comptes désignés sont actifs", ok: tousActifs },
  ];

  function ajouter() {
    if (ajout === undefined) return;
    setMembreIds((l) => [...l, Number(ajout)]);
    setAjout(undefined);
    setErreur(undefined);
  }

  function enregistrer() {
    if (!controles.every((c) => c.ok)) {
      setErreur("La composition ne respecte pas les contrôles ci-contre.");
      return;
    }
    setErreur(undefined);
    demarrer(async () => {
      const resultat = await constituerJury(d.id, presidentId, membreIds);
      if (!resultat.ok) {
        setErreur(resultat.message);
        return;
      }
      toast.success("Jury enregistré", {
        description: "Les personnes ajoutées ou dont la qualité change reçoivent un courriel.",
      });
      router.push(cheminDeliberation(d.id));
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {figee ? (
        <Alert variant="neutral">
          <AlertDescription>
            Délibération clôturée : la composition du jury est figée.
          </AlertDescription>
        </Alert>
      ) : null}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-6">
          <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
            <div>
              <h2 className="text-base font-semibold text-fg-primary">Président du jury</h2>
              <p className="text-sm text-fg-tertiary">
                Exactement un président. Il valide et clôture la délibération, signe le PV et
                autorise les réouvertures.
              </p>
            </div>
            <Field>
              <FieldLabel htmlFor="president" required>
                Président
              </FieldLabel>
              <Combobox
                id="president"
                options={optionsPresident}
                value={presidentId === undefined ? undefined : String(presidentId)}
                onValueChange={(v) => {
                  setPresidentId(v ? Number(v) : undefined);
                  setErreur(undefined);
                }}
                placeholder="Choisir le président"
                searchPlaceholder="Nom ou adresse e-mail"
                disabled={figee}
              />
              {presidentInactif ? (
                <FieldDescription className="text-status-danger">
                  Le compte de {presidentInactif} est inactif : choisissez un autre président.
                </FieldDescription>
              ) : (
                <FieldDescription>Choisi parmi les comptes actifs de l’école.</FieldDescription>
              )}
            </Field>
          </section>

          <section className="flex flex-col gap-4 rounded-(--radius-card) bg-bg-surface p-6 shadow-(--shadow-card)">
            <div>
              <h2 className="text-base font-semibold text-fg-primary">
                Membres du jury ({membreIds.length})
              </h2>
              <p className="text-sm text-fg-tertiary">
                Au moins un membre. Les membres consultent les dossiers et statuent sur les cas
                critiques de cette délibération.
              </p>
            </div>
            {!figee ? (
              <div className="flex gap-2">
                <Combobox
                  className="flex-1"
                  options={optionsMembres}
                  value={ajout}
                  onValueChange={setAjout}
                  placeholder="Ajouter un membre : nom ou adresse e-mail"
                  searchPlaceholder="Nom ou adresse e-mail"
                />
                <Button variant="secondary" onClick={ajouter} disabled={ajout === undefined}>
                  <Plus />
                  Ajouter
                </Button>
              </div>
            ) : null}
            {membreIds.length === 0 ? (
              <p className="text-sm text-fg-tertiary">Aucun membre désigné.</p>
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
                          {c?.email ?? "compte inactif : à remplacer"}
                          {date ? ` · désigné(e) le ${formaterDate(date, fuseau)}` : " · nouveau"}
                        </span>
                      </span>
                      <Badge variant="neutral" size="sm">
                        Membre
                      </Badge>
                      <Badge variant={c ? "success-soft" : "danger-soft"} size="sm">
                        {c ? "Actif" : "Inactif"}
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
              <h2 className="text-base font-semibold text-fg-primary">Droits du jury</h2>
              <Badge variant="blue" size="sm">
                {d.niveauCode} · {d.anneeCode}
              </Badge>
            </div>
            <div className="flex flex-col gap-2 rounded-md bg-black/3 p-4 text-sm text-fg-secondary dark:bg-white/5">
              <p>
                Président : statuer, valider et clôturer la délibération, signer le PV, autoriser
                une réouverture.
              </p>
              <p>Membres : consulter les dossiers et statuer sur les cas critiques.</p>
              <p className="text-xs text-fg-tertiary">
                Ces droits ne valent que pour cette délibération.
              </p>
            </div>
            <div className="flex flex-col gap-1.5">
              <h3 className="text-sm font-semibold text-fg-primary">Contrôles</h3>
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
                    <span className="sr-only">{c.ok ? " : respecté" : " : à corriger"}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          {!figee ? (
            <div className="flex gap-3 rounded-(--radius-card) border border-border-subtle bg-bg-surface p-4 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-fg-tertiary" aria-hidden />
              <p>
                <span className="font-medium text-fg-primary">Avis de désignation par e-mail</span>
                <span className="block text-fg-secondary">
                  À l’enregistrement, chaque personne ajoutée, ou dont la qualité change, reçoit un
                  courriel.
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
          {figee ? "Retour" : "Annuler"}
        </Link>
        {!figee ? (
          <Button variant="primary" onClick={enregistrer} loading={enCours}>
            <CheckCircle2 />
            Enregistrer et notifier
          </Button>
        ) : null}
      </div>
    </div>
  );
}
