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

/**
 * Variables d'un message ICU : « {nombre, plural, …} » et « {prenom} » -> nombre, prenom. Lecture
 * récursive : le texte d'une branche (« other {Pour} ») n'est pas une variable.
 */
function variables(message: string): string[] {
  const trouvees = new Set<string>();
  let i = 0;
  const espaces = () => {
    while (/\s/.test(message[i] ?? "")) i++;
  };
  const mot = () => {
    const debut = i;
    while (/[\w=#-]/.test(message[i] ?? "")) i++;
    return message.slice(debut, i);
  };
  // Texte jusqu'à l'accolade fermante qui le termine (ou la fin).
  const texte = (): void => {
    while (i < message.length && message[i] !== "}") {
      if (message[i] === "{") argument();
      else i++;
    }
  };
  const argument = (): void => {
    i++; // {
    espaces();
    trouvees.add(mot());
    espaces();
    if (message[i] === ",") {
      i++;
      espaces();
      const type = mot();
      espaces();
      if (message[i] === ",") i++;
      if (["plural", "select", "selectordinal"].includes(type)) {
        for (espaces(); i < message.length && message[i] !== "}"; espaces()) {
          mot(); // clé de la branche (other, one, =0, offset:…)
          espaces();
          if (message[i] !== "{") break;
          i++;
          texte();
          i++; // } de la branche
        }
      } else {
        while (i < message.length && message[i] !== "}") i++;
      }
    }
    i++; // } de l'argument
  };
  texte();
  return [...trouvees].sort();
}

describe("catalogues de messages (décision 0019)", () => {
  const francais = feuilles(fr);
  const anglais = feuilles(en);

  it("lit les variables sans prendre le texte d'une branche pour une variable", () => {
    expect(variables("{aPrenom, select, oui {{prenom}, pour} other {Pour}} la suite")).toEqual([
      "aPrenom",
      "prenom",
    ]);
    expect(variables("{n, plural, one {# note sur {total}} other {# notes}}")).toEqual([
      "n",
      "total",
    ]);
  });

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
