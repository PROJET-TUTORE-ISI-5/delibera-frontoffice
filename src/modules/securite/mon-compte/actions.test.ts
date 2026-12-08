import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Jeton d'accès lu par appelerApi, revalidation de Next.js : simulés.
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ name: "delibera_acces", value: "jeton-1" }) }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (chemin: string) => revalidatePath(chemin) }));

const {
  changerMonMotDePasse,
  confirmerChangementApplication,
  demarrerChangementApplication,
  fermerLesAutresSessions,
  fermerUneSession,
} = await import("./actions");

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function probleme(status: number, code: string, extensions: Record<string, unknown> = {}) {
  return Response.json(
    { status, code, detail: "Détail de l'API.", ...extensions },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

/** Appels faits à l'API, dans l'ordre : « VERBE /chemin », corps JSON et jeton. */
function appels() {
  return fetchApi.mock.calls.map(([url, init]) => ({
    requete: `${init?.method ?? "GET"} ${new URL(String(url)).pathname.replace("/api/v1", "")}`,
    corps: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
    jeton: (init?.headers as Record<string, string> | undefined)?.authorization,
  }));
}

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) donnees.set(cle, valeur);
  return donnees;
}

const SAISIE_VALIDE = {
  motDePasseActuel: "Ancien2026Mdp",
  motDePasse: "Nouveau2026Mdp",
  confirmation: "Nouveau2026Mdp",
};

beforeEach(() => {
  revalidatePath.mockReset();
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("changerMonMotDePasse (PUT /moi/mot-de-passe)", () => {
  it("envoie l'actuel et le nouveau avec le jeton de la session, puis relit « Mon compte »", async () => {
    // Étant donné une API qui accepte le changement (204)
    fetchApi.mockResolvedValue(new Response(null, { status: 204 }));
    // Quand on enregistre un formulaire complet
    const etat = await changerMonMotDePasse(formulaire(SAISIE_VALIDE));
    // Alors la route reçoit les deux mots de passe, et la page est relue
    expect(etat).toEqual({ succes: true });
    expect(appels()).toEqual([
      {
        requete: "PUT /moi/mot-de-passe",
        corps: { motDePasseActuel: "Ancien2026Mdp", nouveauMotDePasse: "Nouveau2026Mdp" },
        jeton: "Bearer jeton-1",
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/mon-compte");
  });

  it("refuse localement un formulaire incomplet, sans appeler l'API", async () => {
    const etat = await changerMonMotDePasse(
      formulaire({ ...SAISIE_VALIDE, motDePasseActuel: "", confirmation: "Autre2026Mdp" }),
    );
    expect(etat.erreurs).toEqual({
      motDePasseActuel: "Saisissez votre mot de passe actuel.",
      confirmation: "Les deux mots de passe ne correspondent pas.",
    });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("affiche MOT_DE_PASSE_ACTUEL_INCORRECT sous le champ « Mot de passe actuel »", async () => {
    fetchApi.mockResolvedValue(probleme(422, "MOT_DE_PASSE_ACTUEL_INCORRECT"));
    const etat = await changerMonMotDePasse(formulaire(SAISIE_VALIDE));
    expect(etat.erreurs?.motDePasseActuel).toMatch(/^Mot de passe actuel incorrect/);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("affiche les règles refusées (MOT_DE_PASSE_NON_CONFORME) sous le nouveau mot de passe", async () => {
    fetchApi.mockResolvedValue(
      probleme(422, "MOT_DE_PASSE_NON_CONFORME", { reglesNonRespectees: ["IDENTIQUE_ACTUEL"] }),
    );
    const etat = await changerMonMotDePasse(formulaire(SAISIE_VALIDE));
    expect(etat.erreurs).toEqual({
      motDePasse: "Mot de passe refusé : il est identique au mot de passe actuel.",
    });
  });

  it("annonce le verrouillage (423 COMPTE_VERROUILLE) avec l'heure de fin", async () => {
    fetchApi.mockResolvedValue(
      probleme(423, "COMPTE_VERROUILLE", { verrouilleJusqua: "2026-12-08T09:15:00" }),
    );
    const etat = await changerMonMotDePasse(formulaire(SAISIE_VALIDE));
    expect(etat.message).toBe(
      "Trop d’essais : votre compte est verrouillé jusqu’à 10:15. Réessayez ensuite.",
    );
  });
});

describe("sessions", () => {
  it("ferme une session : DELETE /moi/sessions/{id}, puis relit la liste", async () => {
    fetchApi.mockResolvedValue(new Response(null, { status: 204 }));
    const resultat = await fermerUneSession(48);
    expect(resultat).toEqual({ ok: true, message: "La session a été fermée." });
    expect(appels()).toEqual([
      { requete: "DELETE /moi/sessions/48", corps: undefined, jeton: "Bearer jeton-1" },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/mon-compte");
  });

  it("signale une session déjà fermée (404) et relit la liste", async () => {
    fetchApi.mockResolvedValue(probleme(404, "RESSOURCE_INTROUVABLE"));
    const resultat = await fermerUneSession(48);
    expect(resultat).toEqual({ ok: false, message: "Cette session était déjà fermée." });
    expect(revalidatePath).toHaveBeenCalledWith("/mon-compte");
  });

  it("n'appelle pas l'API pour un identifiant invalide", async () => {
    expect((await fermerUneSession(-1)).ok).toBe(false);
    expect((await fermerUneSession(1.5)).ok).toBe(false);
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("ferme les autres sessions : POST /moi/sessions/fermeture-des-autres, avec leur nombre", async () => {
    fetchApi.mockResolvedValue(Response.json({ sessionsFermees: 2 }));
    const resultat = await fermerLesAutresSessions();
    expect(resultat).toEqual({ ok: true, message: "2 autres sessions ont été fermées." });
    expect(appels()).toEqual([
      {
        requete: "POST /moi/sessions/fermeture-des-autres",
        corps: undefined,
        jeton: "Bearer jeton-1",
      },
    ]);
  });
});

describe("demarrerChangementApplication (POST /moi/application-authentification)", () => {
  const NOUVELLE = {
    secret: "KRSXG5CTMVRXEZLU",
    uri: "otpauth://totp/D%C3%A9lib%C3%A9ra%20(EF):awa.exemple%40ecole-fictive.cm?secret=KRSXG5CTMVRXEZLU&issuer=D%C3%A9lib%C3%A9ra%20(EF)",
  };

  it("envoie le code de l'application actuelle et dessine le QR code de la nouvelle", async () => {
    // Étant donné une API qui accepte le code actuel
    fetchApi.mockResolvedValue(Response.json(NOUVELLE));
    // Quand on demande à changer d'application
    const etat = await demarrerChangementApplication("123456");
    // Alors la clé et l'URI reviennent, avec le QR code dessiné côté serveur
    expect(appels()).toEqual([
      {
        requete: "POST /moi/application-authentification",
        corps: { code: "123456" },
        jeton: "Bearer jeton-1",
      },
    ]);
    expect(etat.nouvelle?.enrolement).toEqual(NOUVELLE);
    expect(etat.nouvelle?.qrCode).toMatch(/^data:image\/png;base64,/);
  });

  it("refuse localement un code qui n'a pas 6 chiffres", async () => {
    const etat = await demarrerChangementApplication("12a456");
    expect(etat.erreurs).toEqual({ code: "Le code comporte 6 chiffres." });
    expect(fetchApi).not.toHaveBeenCalled();
  });

  it("affiche CODE_INVALIDE sous le code, avec les essais restants", async () => {
    fetchApi.mockResolvedValue(probleme(422, "CODE_INVALIDE", { tentativesRestantes: 3 }));
    const etat = await demarrerChangementApplication("123456");
    expect(etat.erreurs?.code).toContain("Il vous reste 3 tentatives");
    expect(etat.nouvelle).toBeUndefined();
  });

  it("explique AUCUNE_APPLICATION_AUTHENTIFICATION (409)", async () => {
    fetchApi.mockResolvedValue(probleme(409, "AUCUNE_APPLICATION_AUTHENTIFICATION"));
    const etat = await demarrerChangementApplication("123456");
    expect(etat.message).toMatch(/Aucune application d’authentification n’est enregistrée/);
  });

  it("annonce le verrouillage (423 COMPTE_VERROUILLE)", async () => {
    fetchApi.mockResolvedValue(probleme(423, "COMPTE_VERROUILLE", {}));
    const etat = await demarrerChangementApplication("123456");
    expect(etat.message).toContain("votre compte est verrouillé");
  });

  it("refuse une réponse sans URI otpauth://", async () => {
    fetchApi.mockResolvedValue(Response.json({ secret: "ABC", uri: "https://exemple.test" }));
    const etat = await demarrerChangementApplication("123456");
    expect(etat.nouvelle).toBeUndefined();
    expect(etat.message).toBe("Réponse inattendue du serveur. Réessayez dans un instant.");
  });
});

describe("confirmerChangementApplication (POST /moi/application-authentification/confirmation)", () => {
  it("envoie le code de la nouvelle application, puis relit « Mon compte »", async () => {
    fetchApi.mockResolvedValue(new Response(null, { status: 204 }));
    const etat = await confirmerChangementApplication("654321");
    expect(etat).toEqual({ succes: true });
    expect(appels()).toEqual([
      {
        requete: "POST /moi/application-authentification/confirmation",
        corps: { code: "654321" },
        jeton: "Bearer jeton-1",
      },
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/mon-compte");
  });

  it("fait recommencer quand l'API a oublié la demande (409 ENROLEMENT_NON_DEMARRE)", async () => {
    fetchApi.mockResolvedValue(probleme(409, "ENROLEMENT_NON_DEMARRE"));
    const etat = await confirmerChangementApplication("654321");
    expect(etat.recommencer).toBe(true);
    expect(etat.message).toMatch(/Recommencez/);
  });

  it("affiche CODE_INVALIDE sous le code", async () => {
    fetchApi.mockResolvedValue(probleme(422, "CODE_INVALIDE", { tentativesRestantes: 1 }));
    const etat = await confirmerChangementApplication("654321");
    expect(etat.erreurs?.code).toContain("Il vous reste 1 tentative ");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
