"use client";

import { useResolveurZod } from "@/i18n/resolveur-zod";
import { type ReactNode, useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { useTranslations } from "next-intl";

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
function comptesConcernes(
  t: ReturnType<typeof useTranslations<"ecoles.ecrans">>,
  nombre: number | null | undefined,
): string {
  const suite = t("leurProchaineConnexion");
  if (nombre === null || nombre === undefined) {
    return t("tousComptesActifsEcole", { suite });
  }
  if (nombre === 1) {
    return t("seulCompteActifEcole");
  }
  return t("comptesActifsEcoleDevront", { nombre, suite });
}

/**
 * CU13 (M2) – Onglet « École » des paramètres (maquette « Paramètres de l'école ») : identité,
 * fuseau horaire et double authentification de l'école de l'utilisateur, jamais d'une autre
 * (BNF12). Le code est fixé par la plateforme ; le logo se dépose à part, aussitôt choisi
 * (décision 0034 de l'API) ; les modèles de documents restent à venir.
 * Seuls les champs changés partent à l'API, pour un journal d'audit fidèle.
 */
export function OngletEcole({ ecole }: { ecole: EcoleCouranteReponse }) {
  const t = useTranslations("ecoles.ecrans");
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
      toast.success(t("parametresEcoleEnregistres"), {
        description: t("modificationInscriteJournalAudit"),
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
          aria-label={t("parametresEcole")}
          noValidate
        >
          <Alert variant="info" role="note">
            <AlertTitle>{t("cesReglagesAppliquentToute", { sigle: reference.sigle })}</AlertTitle>
            <AlertDescription>{t("codeFixePlateforme", { code: ecole.code })}</AlertDescription>
          </Alert>

          {erreurGenerale ? (
            <Alert variant="danger">
              <AlertDescription>{erreurGenerale}</AlertDescription>
            </Alert>
          ) : null}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
            <Card>
              <CardHeader>
                <CardTitle>{t("identite")}</CardTitle>
                <CardDescription>{t("nomSigleLogoFigurent")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <FormField
                  control={formulaire.control}
                  name="nom"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{t("nomEcole")}</FormLabel>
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
                        <FormLabel required>{t("sigle")}</FormLabel>
                        <FormControl>
                          <Input autoComplete="off" maxLength={12} {...field} />
                        </FormControl>
                        <FormDescription>{t("t212Caracteres")}</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Field disabled>
                    <FieldLabel htmlFor="ecole-code">{t("code")}</FieldLabel>
                    <Input id="ecole-code" value={ecole.code} disabled readOnly />
                    <FieldDescription>{t("fixeAdministrateurPlateforme")}</FieldDescription>
                  </Field>
                </div>
                <Field>
                  <FieldLabel htmlFor="ecole-logo">{t("logo")}</FieldLabel>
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
                <CardTitle>{t("apercu")}</CardTitle>
                <CardDescription>{t("telVosUtilisateursVerront")}</CardDescription>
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
                        taille={6}
                        className="border-0"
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
                    taille={10}
                  />
                  <span className="text-sm font-semibold text-fg-primary">{nomApercu}</span>
                  <span className="text-xs text-fg-tertiary">{t("procesVerbalDeliberation")}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("reglages")}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col divide-y divide-border-divider">
              <Reglage titre={t("fuseauHoraire")} aide={t("ilAppliqueHorodatagesJournal")}>
                <FormField
                  control={formulaire.control}
                  name="fuseauHoraire"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <FormLabel className="sr-only">{t("fuseauHoraire")}</FormLabel>
                      <FormControl>
                        <Combobox
                          options={fuseaux}
                          value={field.value}
                          onValueChange={field.onChange}
                          searchPlaceholder={t("rechercherFuseau")}
                          aria-invalid={fieldState.invalid}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </Reglage>
              <Reglage titre={t("securite")} aide={t("codeToujoursDemandeApres")}>
                <FormField
                  control={formulaire.control}
                  name="doubleAuthentification"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-3">
                      <FormLabel>{t("exigerApplicationAuthentification")}</FormLabel>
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
              <Reglage titre={t("documents")} aide={t("modelesPvRelevesEcole")}>
                <Button type="button" variant="secondary" disabled className="sm:self-end">
                  {t("voirModeles")}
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
              {t("annuler")}
            </Button>
            <Button type="submit" variant="primary" loading={enCours} disabled={!modifie}>
              {t("enregistrer")}
            </Button>
          </div>
        </form>
      </Form>

      <AlertDialog open={confirmation} onOpenChange={setConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("exigerApplicationAuthentification2")}</AlertDialogTitle>
            <AlertDialogDescription>
              {comptesConcernes(t, ecole.nombreComptesActifs)} {t("sessionsNonFermees")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("annuler")}</AlertDialogCancel>
            <AlertDialogAction onClick={exigerDoubleAuthentification}>
              {t("exigerApplication")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
