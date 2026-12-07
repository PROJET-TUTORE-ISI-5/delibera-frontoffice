"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";

import { enregistrerNiveau } from "../actions";
import { optionsNiveauSuivant, SANS_SUIVANT } from "../libelles";
import { schemaNiveau, type ValeursNiveau } from "../schemas";
import type { Cycle, Niveau } from "../types";

type Sortie = z.output<typeof schemaNiveau>;

function valeursInitiales(niveau: Niveau | undefined, cycleId: number | undefined): ValeursNiveau {
  if (!niveau) {
    return {
      code: "",
      numero: "",
      libelle: "",
      diplomant: false,
      cycleId: cycleId === undefined ? "" : String(cycleId),
      niveauSuivantId: SANS_SUIVANT,
    };
  }
  return {
    code: niveau.code,
    numero: String(niveau.numero),
    libelle: niveau.libelle,
    diplomant: niveau.diplomant,
    cycleId: String(niveau.cycleId),
    niveauSuivantId:
      niveau.niveauSuivantId === null ? SANS_SUIVANT : String(niveau.niveauSuivantId),
  };
}

/**
 * CU01 – « Nouveau niveau » et « Modifier le niveau ». Le niveau suivant peut appartenir à un autre
 * cycle (L3 → M1) ; « diplômant » ne dépend pas du niveau suivant. L'API refuse un niveau déjà
 * précédé et une chaîne qui boucle : l'erreur s'affiche sous le choix du niveau suivant.
 */
export function DialogueNiveau({
  niveau,
  cycleId,
  cycles,
  niveaux,
  onFermer,
  onEnregistre,
}: {
  /** Absent pour une création. */
  niveau?: Niveau;
  /** Cycle proposé pour une création (cycle ouvert à l'écran). */
  cycleId?: number;
  cycles: readonly Cycle[];
  /** Tous les niveaux de l'école, pour le choix du niveau suivant. */
  niveaux: readonly Niveau[];
  onFermer: () => void;
  onEnregistre: (cycleId: number) => void;
}) {
  const [enCours, demarrer] = useTransition();
  const formulaire = useForm<ValeursNiveau, unknown, Sortie>({
    resolver: zodResolver(schemaNiveau),
    defaultValues: valeursInitiales(niveau, cycleId),
  });
  const options = useMemo(() => optionsNiveauSuivant(niveaux, niveau?.id), [niveaux, niveau?.id]);
  const creation = !niveau;

  function envoyer(valeurs: Sortie) {
    demarrer(async () => {
      const resultat = await enregistrerNiveau(niveau?.id ?? null, valeurs);
      if (!resultat.ok) {
        for (const [champ, message] of Object.entries(resultat.erreurs ?? {})) {
          formulaire.setError(champ as keyof ValeursNiveau, { message });
        }
        formulaire.setError("root", { message: resultat.message });
        return;
      }
      toast.success(
        creation
          ? `Niveau « ${valeurs.libelle} » créé`
          : `Niveau « ${valeurs.libelle} » enregistré`,
      );
      onEnregistre(Number(valeurs.cycleId));
    });
  }

  const erreurGenerale = formulaire.formState.errors.root?.message;

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && !enCours && onFermer()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{creation ? "Nouveau niveau" : "Modifier le niveau"}</DialogTitle>
          <DialogDescription>
            Un niveau appartient à un cycle et peut mener à un niveau suivant, éventuellement d’un
            autre cycle.
          </DialogDescription>
        </DialogHeader>

        <Form {...formulaire}>
          <form
            onSubmit={formulaire.handleSubmit(envoyer)}
            className="flex flex-col gap-4"
            noValidate
          >
            {erreurGenerale ? (
              <Alert variant="danger" role="alert">
                <AlertDescription>{erreurGenerale}</AlertDescription>
              </Alert>
            ) : null}

            <FormField
              control={formulaire.control}
              name="cycleId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Cycle</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Choisir le cycle" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {cycles.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.libelle} ({c.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid gap-3 sm:grid-cols-[1fr_0.6fr]">
              <FormField
                control={formulaire.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Code</FormLabel>
                    <FormControl>
                      <Input autoComplete="off" autoFocus maxLength={20} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={formulaire.control}
                name="numero"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Numéro</FormLabel>
                    <FormControl>
                      <Input inputMode="numeric" autoComplete="off" maxLength={3} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={formulaire.control}
              name="libelle"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required>Libellé</FormLabel>
                  <FormControl>
                    <Input autoComplete="off" maxLength={150} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={formulaire.control}
              name="niveauSuivantId"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel>Niveau suivant</FormLabel>
                  <FormControl>
                    <Combobox
                      options={options}
                      value={field.value}
                      onValueChange={field.onChange}
                      searchPlaceholder="Rechercher un niveau…"
                      aria-invalid={fieldState.invalid}
                    />
                  </FormControl>
                  <FormDescription>
                    Il peut appartenir à un autre cycle (L3 → M1). Sans niveau suivant, le niveau
                    termine le parcours.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={formulaire.control}
              name="diplomant"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-3 rounded-(--radius-row) border border-border-subtle p-3">
                  <div className="flex flex-col gap-0.5">
                    <FormLabel>Niveau diplômant</FormLabel>
                    <FormDescription>
                      Indépendant du niveau suivant : L3 délivre un diplôme et mène au M1.
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button type="button" variant="secondary" onClick={onFermer} disabled={enCours}>
                Annuler
              </Button>
              <Button type="submit" variant="primary" loading={enCours}>
                {creation ? "Créer le niveau" : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
