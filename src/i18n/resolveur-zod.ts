import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import type { FieldErrors, FieldValues, Resolver } from "react-hook-form";

import { traduireMessage, type TraducteurLibre } from "./cles";

/** Remplace, dans l'arbre d'erreurs de React Hook Form, chaque message par sa traduction. */
function traduireErreurs(erreurs: unknown, t: TraducteurLibre): unknown {
  if (Array.isArray(erreurs)) return erreurs.map((e) => traduireErreurs(e, t));
  if (!erreurs || typeof erreurs !== "object") return erreurs;
  return Object.fromEntries(
    Object.entries(erreurs).map(([cle, valeur]) => [
      cle,
      cle === "message" && typeof valeur === "string"
        ? traduireMessage(t, valeur)
        : cle === "ref"
          ? valeur
          : traduireErreurs(valeur, t),
    ]),
  );
}

/**
 * `zodResolver` dont les messages (clés du catalogue, cles.ts) sont traduits dans la langue de
 * l'interface (décision 0019). S'utilise à la place de `zodResolver(schema)`.
 */
export function useResolveurZod<Entree extends FieldValues, Contexte, Sortie extends FieldValues>(
  schema: Parameters<typeof zodResolver<Entree, Contexte, Sortie>>[0],
): Resolver<Entree, Contexte, Sortie> {
  const t = useTranslations() as unknown as TraducteurLibre;
  return useMemo(() => {
    const base = zodResolver(schema) as unknown as Resolver<Entree, Contexte, Sortie>;
    return async (valeurs, contexte, options) => {
      const resultat = await base(valeurs, contexte, options);
      return {
        ...resultat,
        errors: traduireErreurs(resultat.errors, t) as FieldErrors<Entree>,
      } as Awaited<ReturnType<Resolver<Entree, Contexte, Sortie>>>;
    };
  }, [schema, t]);
}
