import { Bell } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Bouton « Notifications » de la barre supérieure (maquette Figma, composant Topbar maître).
 * M10 (notifications) n'a pas encore de route d'API ni d'écran propre (AGENT.md §4) : ce bouton
 * reste pour l'instant purement visuel. `aNonLu` est une prop prête à être branchée sur l'API le
 * jour venu, sans retoucher ce composant ; voir docs/decisions pour la question ouverte.
 */
export function BoutonNotifications({ aNonLu = false }: { aNonLu?: boolean }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Notifications"
      className="relative text-white hover:bg-white/10 active:bg-white/15"
    >
      <Bell aria-hidden />
      {aNonLu ? (
        <span
          data-slot="badge-non-lu"
          aria-hidden
          className="absolute top-1.5 right-1.5 size-2 rounded-full bg-status-danger ring-2 ring-brand-blue-press"
        />
      ) : null}
    </Button>
  );
}
