/** Conversions entre la saisie (DateField, objet Date local) et les dates ISO de l'API (aaaa-mm-jj). */

export function versIso(date: Date | undefined): string {
  if (!date) return "";
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const j = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${j}`;
}

export function depuisIso(iso: string | undefined): Date | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}
