/** Version d'un procès-verbal (CU09, `ProcesVerbalVue` de l'API). */
export type ProcesVerbalVue = {
  id: number;
  deliberationId: number;
  numero: string;
  /** 1 au premier PV, puis + 1 à chaque génération. */
  version: number;
  /** Généré hors séance et avant la clôture : ne se signe pas. */
  projet: boolean;
  dateGeneration: string;
  generePar: string | null;
  taille: number;
  /** Empreinte SHA-256 du fichier PDF. */
  empreinteSha256: string;
  /** Empreinte SHA-256 des données du PV, imprimée en pied de page. */
  empreinteContenu: string;
  dateSignature: string | null;
  signePar: string | null;
};

/** Listes par décision de l'API (les admis après rattrapage sont dans ADMIS). */
export const LISTES = ["ADMIS", "SOUS_CONDITION", "AJOURNE", "BLOQUE_POUR_DETTE"] as const;
export type EtatListe = (typeof LISTES)[number];
