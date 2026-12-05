import { ShieldCheck } from "lucide-react";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { formaterDateLongue } from "@/lib/format";
import { ROUTES } from "@/lib/routes";

import type { AffectationResume } from "../types";
import { Mention } from "./elements";

/** Périmètre d'une affectation, en clair (« Toute l'école », « Cycle Ingénieur · Ing 3 »). */
export function libellePerimetre(a: AffectationResume): string {
  if (a.typePerimetre === "ECOLE") return "Toute l’école";
  return a.perimetre ?? (a.typePerimetre === "CYCLE" ? "Un cycle" : "Un niveau");
}

/** Période d'une affectation (« du 1er septembre 2026 au 31 août 2027 »). */
export function libellePeriode(a: AffectationResume, fuseau?: string): string | undefined {
  if (!a.debut) return undefined;
  const debut = formaterDateLongue(a.debut, fuseau);
  return a.fin ? `du ${debut} au ${formaterDateLongue(a.fin, fuseau)}` : `depuis le ${debut}`;
}

/** Rôles attribués à la personne, avec périmètre et période, puis l'entrée dans l'espace. */
export function ListeAcces({
  affectations,
  fuseau,
}: {
  affectations: AffectationResume[];
  fuseau?: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      {affectations.length === 0 ? (
        <p className="rounded-(--radius-row) bg-bg-surface p-4 text-sm text-fg-secondary shadow-(--shadow-card)">
          Aucun rôle ne vous est encore attribué. Votre administrateur peut vous en affecter un ;
          les délibérations où vous siégez au jury restent accessibles.
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {affectations.map((a, i) => {
            const periode = libellePeriode(a, fuseau);
            return (
              <li
                key={`${a.role}-${i}`}
                className="flex items-start gap-3 rounded-(--radius-row) bg-bg-surface p-4 shadow-(--shadow-card)"
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-brand-blue" aria-hidden />
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-medium text-fg-primary">{a.role}</p>
                  <p className="text-sm text-fg-ink">{libellePerimetre(a)}</p>
                  {periode ? <p className="text-xs text-fg-tertiary">{periode}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Mention>
        Membre et président du jury ne sont pas des rôles : ils vous sont attribués pour une
        délibération, dans la composition de son jury.
      </Mention>
      <Link href={ROUTES.accueil} className={buttonVariants({ variant: "primary" })}>
        Accéder à Délibéra
      </Link>
    </div>
  );
}
