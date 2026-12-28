import { describe, expect, it } from "vitest";

import en from "./en.json";
import fr from "./fr.json";

type Arbre = { [cle: string]: string | Arbre };

/** Toutes les feuilles d'un catalogue : « navigation.elements.audit » -> texte. */
function feuilles(arbre: Arbre, prefixe = ""): Map<string, string> {
  const resultat = new Map<string, string>();
  for (const [cle, valeur] of Object.entries(arbre)) {
    const chemin = prefixe ? `${prefixe}.${cle}` : cle;
    if (typeof valeur === "string") resultat.set(chemin, valeur);
    else for (const [c, v] of feuilles(valeur, chemin)) resultat.set(c, v);
  }
  return resultat;
}

/** Variables d'un message ICU : « {nombre, plural, …} » et « {prenom} » -> nombre, prenom. */
function variables(message: string): string[] {
  return [...new Set([...message.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]!))].sort();
}

describe("catalogues de messages (décision 0019)", () => {
  const francais = feuilles(fr);
  const anglais = feuilles(en);

  it("l'anglais a exactement les clés du français", () => {
    expect([...anglais.keys()].sort()).toEqual([...francais.keys()].sort());
  });

  it("chaque traduction garde les variables du message français", () => {
    for (const [cle, texte] of francais) {
      expect(variables(anglais.get(cle) ?? ""), cle).toEqual(variables(texte));
    }
  });

  it("aucun message n'est vide", () => {
    for (const [cle, texte] of [...francais, ...anglais]) expect(texte.trim(), cle).not.toBe("");
  });
});
