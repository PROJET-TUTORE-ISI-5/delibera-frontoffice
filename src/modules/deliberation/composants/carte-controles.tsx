"use client";

import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";

import type { Controle, ControlesDeliberation } from "../types";

/**
 * « Prêt à clôturer ? » (décision 0046 de l'API) : contrôles de la prochaine étape. Un bloquant
 * non satisfait empêche l'étape ; un avertissement la laisse passer.
 */
export function CarteControles({ controles: c }: { controles: ControlesDeliberation }) {
  const t = useTranslations("deliberation.controles");
  if (!c.etape) return null;
  return (
    <section
      aria-labelledby="titre-controles"
      className="flex flex-col gap-3 rounded-(--radius-card) border border-border-subtle bg-bg-surface px-5 py-4 text-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-controles" className="font-semibold text-fg-primary">
          {t(`titres.${c.etape}`)}
        </h2>
        <Badge variant={c.pret ? "green" : "red"}>{t(c.pret ? "pret" : "pasPret")}</Badge>
      </header>
      <ul className="flex flex-col gap-2">
        {c.controles.map((controle) => (
          <LigneControle key={controle.code} controle={controle} />
        ))}
      </ul>
    </section>
  );
}

function LigneControle({ controle }: { controle: Controle }) {
  const t = useTranslations("deliberation.controles");
  const Icone = controle.satisfait
    ? CircleCheck
    : controle.gravite === "BLOQUANT"
      ? CircleX
      : CircleAlert;
  const couleur = controle.satisfait
    ? "text-status-success"
    : controle.gravite === "BLOQUANT"
      ? "text-status-danger"
      : "text-status-warning";
  return (
    <li className="flex items-start gap-2">
      <Icone aria-hidden className={`mt-0.5 size-4 shrink-0 ${couleur}`} />
      <span className="flex flex-col">
        <span className={controle.satisfait ? "text-fg-secondary" : "font-medium text-fg-primary"}>
          {t(`libelles.${controle.code}`)}
          {!controle.satisfait && controle.nombre > 0 ? ` (${controle.nombre})` : ""}
        </span>
        {!controle.satisfait ? (
          <span className="text-xs text-fg-tertiary">
            {controle.gravite === "BLOQUANT"
              ? t(`aides.${controle.code}`)
              : `${t("avertissement")} · ${t(`aides.${controle.code}`)}`}
          </span>
        ) : null}
      </span>
    </li>
  );
}
