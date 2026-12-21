"use client";

import { useQuery } from "@tanstack/react-query";

import { api } from "@/lib/api/client";

import type { SituationVue } from "../types";

export const cleSituations = (deliberationId: number) =>
  ["deliberation", deliberationId, "situations"] as const;

/**
 * Situations en vigueur, vivantes pendant la séance : rechargées au retour sur l'onglet et après
 * chaque action (choix du 21/12/2026, pas de rafraîchissement périodique). Le serveur fournit la
 * première lecture. En session fictive, le relais n'atteint pas l'API : la lecture du serveur,
 * renouvelée par router.refresh(), fait foi.
 */
export function useSituations(
  deliberationId: number,
  initiales: SituationVue[],
  fictif: boolean,
): SituationVue[] {
  const requete = useQuery({
    queryKey: cleSituations(deliberationId),
    queryFn: () => api.get<SituationVue[]>(`/deliberations/${deliberationId}/situations`),
    initialData: initiales,
    enabled: !fictif,
  });
  return fictif ? initiales : requete.data;
}
