import { Building2 } from "lucide-react";

/**
 * Vignette de l'école dans la barre supérieure (maquette Figma, composant Topbar maître) :
 * logo de l'école à côté de son sigle, regroupés avec le logo Delibera plutôt que centrés dans la
 * barre. Le nom complet reste accessible : infobulle au survol et texte lu par les lecteurs
 * d'écran. Composant présentationnel pur (aucune lecture de session), pour rester testable sans
 * Server Component (AGENT.md §8.1).
 */
export function VignetteEcole({ code, nom, logo }: { code: string; nom: string; logo?: string }) {
  return (
    <span
      title={nom}
      className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium text-white/90"
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- image servie par le relais, avec la session
        <img
          src={logo}
          alt=""
          className="h-6 w-auto max-w-18 shrink-0 rounded-sm bg-white object-contain"
        />
      ) : (
        <Building2 className="size-4 shrink-0" aria-hidden />
      )}
      <span className="truncate" aria-hidden>
        {code}
      </span>
      <span className="sr-only">{nom}</span>
    </span>
  );
}
