"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Combobox } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";

import { parametrerEcole } from "../actions";
import { fuseauxHoraires } from "../libelles";
import { champsModifies, schemaReglagesEcole, type ValeursReglagesEcole } from "../schemas";
import type { EcoleCouranteReponse } from "../types";
import { ApercuLogo, ChampLogo } from "./champ-logo";

type Sortie = z.output<typeof schemaReglagesEcole>;

const CHAMPS: readonly (keyof Sortie)[] = ["nom", "sigle", "fuseauHoraire"];

/** Ligne d'un panneau de réglages : intitulé et aide à gauche, contrôle à droite. */
function Reglage({
  titre,
  aide,
  children,
}: {
  titre: string;
  aide: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-0.5 sm:max-w-sm">
        <h3 className="text-sm font-medium text-fg-primary">{titre}</h3>
        <div className="text-xs text-fg-tertiary">{aide}</div>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 sm:w-80">{children}</div>
    </section>
  );
}

/** Qui l'activation touche : nombreComptesActifs n'est fourni qu'avec PARAM_GERER. */
function comptesConcernes(nombre: number | null | undefined): string {
  const suite = "à leur prochaine connexion";
  if (nombre === null || nombre === undefined) {
    return `Tous les comptes actifs de l’école sans application devront en enregistrer une ${suite}.`;
  }
  if (nombre === 1) {
    return "Le seul compte actif de l’école devra utiliser une application d’authentification à sa prochaine connexion.";
  }
  return `Les ${nombre} comptes actifs de l’école devront utiliser une application d’authentification ${suite} ; ceux qui n’en ont pas l’enregistreront.`;
}

/**
 * CU13 (M2) – Onglet « École » des paramètres (maquette « Paramètres de l'école ») : identité,
 * fuseau horaire et double authentification de l'école de l'utilisateur, jamais d'une autre
 * (BNF12). Le code est fixé par la plateforme ; le logo se dépose à part, aussitôt choisi
 * (décision 0034 de l'API) ; les modèles de documents restent à venir.
 * Seuls les champs changés partent à l'API, pour un journal d'audit fidèle.
 */
export function OngletEcole({ ecole }: { ecole: EcoleCouranteReponse }) {
  const [enCours, demarrer] = useTransition();
  const [reference, setReference] = useState<Sortie>({
    nom: ecole.nom,
    sigle: ecole.sigle,
    fuseauHoraire: ecole.fuseauHoraire,
    doubleAuthentification: ecole.doubleAuthentification,
  });
  const [confirmation, setConfirmation] = useState(false);
  const [logo, setLogo] = useState({ present: ecole.logo, version: 0 });
  const formulaire = useForm<ValeursReglagesEcole, unknown, Sortie>({
    resolver: useResolveurZod(schemaReglagesEcole),
    defaultValues: reference,
  });
  const [nom, sigle] = useWatch({ control: formulaire.control, name: ["nom", "sigle"] });
  const fuseaux = useMemo(() => {
    const tous = fuseauxHoraires();
    // Un fuseau enregistré que le navigateur ne connaît pas reste proposé.
    const liste = tous.includes(reference.fuseauHoraire)
      ? tous
      : [reference.fuseauHoraire, ...tous];
    return liste.map((f) => ({ value: f, label: f }));
  }, [reference.fuseauHoraire]);

  function envoyer(valeurs: Sortie) {
    const corps = champsModifies(reference, valeurs);
    if (Object.keys(corps).length === 0) return;
    demarrer(async () => {
      const resultat = await parametrerEcole(corps);
      if (!resultat.ok) {
        const surChamps = Object.entries(resultat.erreurs ?? {}).filter(([champ]) =>
          CHAMPS.includes(champ as keyof Sortie),
        );
        for (const [champ, message] of surChamps) {
          formulaire.setError(champ as keyof Sortie, { message }, { shouldFocus: true });
        }
        if (surChamps.length === 0) formulaire.setError("root", { message: resultat.message });
        return;
      }
      setReference(valeurs);
      formulaire.reset(valeurs);
      toast.success("Paramètres de l’école enregistrés", {
        description: "La modification est inscrite au journal d’audit.",
      });
    });
  }

  function exigerDoubleAuthentification() {
    formulaire.setValue("doubleAuthentification", true, { shouldDirty: true });
    setConfirmation(false);
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;
  const modifie = formulaire.formState.isDirty;
  const sigleApercu = sigle.trim() || reference.sigle;
  const nomApercu = nom.trim() || reference.nom;

  return (
    <>
      <Form {...formulaire}>
        <form
          onSubmit={formulaire.handleSubmit(envoyer)}
          className="flex flex-col gap-6"
          aria-label="Paramètres de l’école"
          noValidate
        >
          <Alert variant="info" role="note">
            <AlertTitle>Ces réglages s’appliquent à toute l’école {reference.sigle}</AlertTitle>
            <AlertDescription>
              Le code ({ecole.code}) est fixé par l’administrateur de la plateforme. Chaque
              modification est inscrite au journal d’audit.
            </AlertDescription>
          </Alert>

          {erreurGenerale ? (
            <Alert variant="danger">
              <AlertDescription>{erreurGenerale}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <Card>
              <CardHeader>
                <CardTitle>Identité</CardTitle>
                <CardDescription>
                  Le nom, le sigle et le logo figurent dans la barre supérieure, en tête des PV et
                  dans les e-mails.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <FormField
                  control={formulaire.control}
                  name="nom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Nom de l’école</FormLabel>
                      <FormControl>
                        <Input autoComplete="off" maxLength={150} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={formulaire.control}
                    name="sigle"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel required>Sigle</FormLabel>
                        <FormControl>
                          <Input autoComplete="off" maxLength={12} {...field} />
                        </FormControl>
                        <FormDescription>De 2 à 12 caractères.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Field disabled>
                    <FieldLabel htmlFor="ecole-code">Code</FieldLabel>
                    <Input id="ecole-code" value={ecole.code} disabled readOnly />
                    <FieldDescription>Fixé par l’administrateur de la plateforme.</FieldDescription>
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="ecole-logo">Logo</FieldLabel>
                  <ChampLogo
                    id="ecole-logo"
                    logo={ecole.logo}
                    sigle={reference.sigle}
                    onChange={(present, v) => setLogo({ present, version: v })}
                  />
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Aperçu</CardTitle>
                <CardDescription>Tel que vos utilisateurs le verront.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4" aria-hidden>
                <div className="flex items-center justify-between gap-3 rounded-(--radius-row) bg-brand-blue px-3 py-2">
                  <BrandLogo size="sm" inverse />
                  <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white">
                    {logo.present ? (
                      <ApercuLogo
                        logo
                        sigle={sigleApercu}
                        version={logo.version}
                        className="size-6 border-0"
                      />
                    ) : null}
                    <span className="truncate">{nomApercu}</span>
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 rounded-(--radius-row) border border-border-subtle p-4 text-center">
                  <ApercuLogo
                    logo={logo.present}
                    sigle={sigleApercu}
                    version={logo.version}
                    className="size-10"
                  />
                  <span className="text-sm font-semibold text-fg-primary">{nomApercu}</span>
                  <span className="text-xs text-fg-tertiary">Procès-verbal de délibération</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Réglages</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border-divider">
              <Reglage
                titre="Fuseau horaire"
                aide="Il s’applique aux horodatages, au journal d’audit et aux PV de l’école."
              >
                <FormField
                  control={formulaire.control}
                  name="fuseauHoraire"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel className="sr-only">Fuseau horaire</FormLabel>
                      <FormControl>
                        <Combobox
                          options={fuseaux}
                          value={field.value}
                          onValueChange={field.onChange}
                          searchPlaceholder="Rechercher un fuseau…"
                          aria-invalid={fieldState.invalid}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Reglage>
              <Reglage
                titre="Sécurité"
                aide="Un code est toujours demandé après le mot de passe : celui de l’application d’authentification, ou sinon un code reçu par e-mail. Activé, chaque compte doit utiliser une application."
              >
                <FormField
                  control={formulaire.control}
                  name="doubleAuthentification"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-3">
                      <FormLabel>Exiger une application d’authentification</FormLabel>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={(coche) => {
                            // L'activation concerne tous les comptes : elle se confirme.
                            if (coche && !reference.doubleAuthentification) setConfirmation(true);
                            else field.onChange(coche);
                          }}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </Reglage>
              <Reglage
                titre="Documents"
                aide="Modèles de PV et de relevés de l’école ; ils arrivent avec la gestion des documents (M8)."
              >
                <Button type="button" variant="secondary" disabled className="sm:self-end">
                  Voir les modèles
                </Button>
              </Reglage>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => formulaire.reset(reference)}
              disabled={!modifie || enCours}
            >
              Annuler
            </Button>
            <Button type="submit" variant="primary" loading={enCours} disabled={!modifie}>
              Enregistrer
            </Button>
          </div>
        </form>
      </Form>

      <AlertDialog open={confirmation} onOpenChange={setConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Exiger une application d’authentification ?</AlertDialogTitle>
            <AlertDialogDescription>
              {comptesConcernes(ecole.nombreComptesActifs)} Les sessions ouvertes ne sont pas
              fermées. Le réglage s’applique quand vous enregistrez.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction onClick={exigerDoubleAuthentification}>
              Exiger une application
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
