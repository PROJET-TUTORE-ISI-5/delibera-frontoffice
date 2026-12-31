/** Date AAAA-MM-JJ de l'API, lue telle quelle (pas de décalage de fuseau). */
export const jour = (d: string | null) => (d ? `${d.slice(0, 10)}T00:00:00Z` : null);
