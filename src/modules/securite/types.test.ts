import { describe, expect, it } from "vitest";

import { fabriquerMoi } from "@/test/fixtures/moi";
import { texte } from "@/test/langue";

import { initiales, libelleRole, moiDepuisApi, titulaireDe } from "./types";

describe("moiDepuisApi", () => {
  const reponse = {
    id: 12,
    prenom: "Awa",
    nom: "Exemple",
    email: "a.exemple@ecole.test",
    creeLe: "2026-09-01T08:00:00Z",
    ecole: { id: 3, nom: "École d'exemple", sigle: "EDE" },
    administrateurPlateforme: false,
    roles: [
      {
        code: "GESTIONNAIRE_ACADEMIQUE",
        libelle: "Gestionnaire académique",
        perimetre: { type: "NIVEAU", id: 30, libelle: "Niveau 3 · Cycle A" },
        dateDebut: "2026-09-01",
        dateFin: null,
      },
    ],
    permissions: ["DONNEES_IMPORTER", "STATS_CONSULTER"],
    jurys: [],
    motDePasseModifieLe: "2026-10-12T10:15:00Z",
    doubleAuthentification: { exigee: true, enregistreeLe: "2026-09-02T10:20:00Z" },
  };

  it("lit MonCompteReponse : école par son sigle, rôles en affectations, permissions", () => {
    const moi = moiDepuisApi(reponse, "Africa/Douala");
    expect(moi).toEqual({
      id: 12,
      prenom: "Awa",
      nom: "Exemple",
      email: "a.exemple@ecole.test",
      ecole: { id: 3, code: "EDE", nom: "École d'exemple", fuseauHoraire: "Africa/Douala" },
      permissions: ["DONNEES_IMPORTER", "STATS_CONSULTER"],
      affectations: [
        {
          role: "Gestionnaire académique",
          typePerimetre: "NIVEAU",
          perimetre: "Niveau 3 · Cycle A",
          debut: "2026-09-01",
          fin: undefined,
        },
      ],
      jurys: [],
      doitChangerMotDePasse: false,
      creeLe: "2026-09-01T08:00:00Z",
      motDePasseModifieLe: "2026-10-12T10:15:00Z",
      doubleAuthentification: { exigee: true, enregistreeLe: "2026-09-02T10:20:00Z" },
      autresEcoles: [],
    });
    expect(libelleRole(moi)).toBe("Gestionnaire académique");
  });

  it("lit les autres écoles du compte pour le sélecteur (décision 0044)", () => {
    // Étant donné un compte rattaché à deux autres écoles, dont une sans sigle
    const moi = moiDepuisApi(
      {
        ...reponse,
        autresEcoles: [
          { id: 7, nom: "École fictive M", sigle: "EFM" },
          { id: 8, nom: "École fictive N" },
          { nom: "Sans identifiant" },
        ],
      },
      "Africa/Douala",
    );
    // Alors chaque école valide est proposée, le nom tenant lieu de sigle s'il manque
    expect(moi.autresEcoles).toEqual([
      { id: 7, code: "EFM", nom: "École fictive M" },
      { id: 8, code: "École fictive N", nom: "École fictive N" },
    ]);
  });

  it("lit l'adresse de chaque école, en http(s) seulement (décision 0053)", () => {
    const moi = moiDepuisApi(
      {
        ...reponse,
        ecole: {
          id: 3,
          nom: "École fictive I",
          sigle: "EFI",
          adresse: "https://efi.delibera.space/",
        },
        autresEcoles: [
          { id: 7, nom: "École fictive M", sigle: "EFM", adresse: "https://efm.delibera.space" },
          { id: 8, nom: "École fictive N", sigle: "EFN", adresse: "javascript:alert(1)" },
          { id: 9, nom: "École fictive O", sigle: "EFO", adresse: null },
        ],
      },
      "Africa/Douala",
    );
    expect(moi.ecole?.adresse).toBe("https://efi.delibera.space");
    expect(moi.autresEcoles.map((e) => e.adresse)).toEqual([
      "https://efm.delibera.space",
      undefined,
      undefined,
    ]);
  });

  it("présente l'administrateur de la plateforme (école nulle, aucun rôle)", () => {
    const moi = moiDepuisApi({ ...reponse, ecole: null, roles: [] }, "Africa/Douala");
    expect(moi.ecole).toBeUndefined();
    expect(texte(libelleRole(moi))).toBe("Administrateur de la plateforme");
  });

  it("ne plante pas sur une réponse incomplète", () => {
    const moi = moiDepuisApi({ id: 1, prenom: "Awa", nom: "Exemple" }, "Africa/Douala");
    expect(moi.affectations).toEqual([]);
    expect(moi.permissions).toEqual([]);
    expect(moi.jurys).toEqual([]);
    expect(moi.doubleAuthentification).toEqual({ exigee: false, enregistreeLe: undefined });
  });
});

describe("libelleRole", () => {
  it("affiche le rôle de la première affectation", () => {
    expect(libelleRole(fabriquerMoi())).toBe("Gestionnaire académique");
  });

  it("présente un compte sans école comme administrateur de la plateforme", () => {
    expect(texte(libelleRole(fabriquerMoi({ ecole: undefined })))).toBe(
      "Administrateur de la plateforme",
    );
  });

  it("présente un membre de jury sans rôle comme membre du jury", () => {
    const moi = fabriquerMoi({
      affectations: [],
      jurys: [{ deliberationId: 3, qualite: "MEMBRE" }],
    });
    expect(texte(libelleRole(moi))).toBe("Membre du jury");
    expect(texte(libelleRole(moi), "en")).toBe("Jury member");
  });
});

describe("titulaireDe", () => {
  it("lit l'identité jointe à une réponse de l'API (IdentiteConnexion)", () => {
    expect(
      titulaireDe({
        prenom: "Awa",
        nom: "Fictive",
        email: "awa.fictive@exemple.cm",
        sigleEcole: "ECO",
        nomEcole: "École d'exemple",
      }),
    ).toEqual({
      prenom: "Awa",
      nom: "Fictive",
      email: "awa.fictive@exemple.cm",
      ecole: { code: "ECO", nom: "École d'exemple" },
    });
  });

  it("ignore une extension incomplète", () => {
    expect(titulaireDe({ prenom: "Awa" })).toBeUndefined();
    expect(titulaireDe(null)).toBeUndefined();
  });

  it("présente sans école l'administrateur de la plateforme", () => {
    expect(
      titulaireDe({ prenom: "Awa", nom: "Fictive", sigleEcole: "ECO" })?.ecole,
    ).toBeUndefined();
  });
});

describe("initiales", () => {
  it("prend la première lettre du prénom et du nom, en majuscules", () => {
    expect(initiales(" awa", "fictive ")).toBe("AF");
  });
});
