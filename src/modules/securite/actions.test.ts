import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { COOKIE_ACCES, COOKIE_ETAPE, COOKIE_RENOUVELLEMENT } from "@/lib/session/cookies";

import { decoderEtape, encoderEtape } from "./etape";

// Cookies du navigateur et en-têtes de la requête, simulés pour next/headers
let magasin: Map<string, { value: string; options?: unknown }>;
let enTetesRequete: Headers;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (nom: string) =>
      magasin.has(nom) ? { name: nom, value: magasin.get(nom)!.value } : undefined,
    set: (nom: string, value: string, options?: unknown) => magasin.set(nom, { value, options }),
    delete: (o: string | { name: string }) => magasin.delete(typeof o === "string" ? o : o.name),
  }),
  headers: async () => enTetesRequete,
}));

// redirect() interrompt la Server Function : on le simule par une exception qui porte la cible.
class Redirection extends Error {
  constructor(readonly vers: string) {
    super(`redirection vers ${vers}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (vers: string) => {
    throw new Redirection(vers);
  },
}));

const actions = await import("./actions");

const COOKIE_API = "delibera_renouvellement=r-1; Path=/api/v1/auth; Max-Age=43200; HttpOnly";
const IDENTITE = { prenom: "Awa", nom: "Fictive", email: "awa.fictive@exemple.cm" };

let fetchApi: ReturnType<typeof vi.fn<typeof fetch>>;

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [cle, valeur] of Object.entries(champs)) donnees.set(cle, valeur);
  return donnees;
}

function probleme(status: number, code: string, extensions: Record<string, unknown> = {}) {
  return Response.json(
    { status, code, detail: "Détail de l'API.", ...extensions },
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

async function redirectionDe(promesse: Promise<unknown>): Promise<string> {
  const erreur = await promesse.then(
    () => undefined,
    (e: unknown) => e,
  );
  if (!(erreur instanceof Redirection)) throw new Error("Une redirection était attendue.");
  return erreur.vers;
}

function corpsEnvoye(appel = 0): unknown {
  return JSON.parse(String(fetchApi.mock.calls[appel]![1]?.body));
}

function etapeEnCours(etape: "CODE_TOTP" | "CHANGEMENT_MOT_DE_PASSE" | "ENROLEMENT_TOTP") {
  magasin.set(COOKIE_ETAPE, {
    value: encoderEtape({ etape, jetonEtape: "etape-1", parcours: "connexion" }),
  });
}

beforeEach(() => {
  magasin = new Map();
  enTetesRequete = new Headers({ host: "15.188.107.127", "x-forwarded-proto": "http" });
  fetchApi = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchApi);
});
afterEach(() => vi.unstubAllGlobals());

describe("connecter (POST /auth/connexion)", () => {
  const saisie = { email: "Awa.Fictive@exemple.cm", motDePasse: "secret", suite: "/deliberations" };

  it("ouvre la session avec le jeton d'accès et le cookie de renouvellement de l'API", async () => {
    // Étant donné une API qui ouvre la session
    fetchApi.mockResolvedValueOnce(
      Response.json(
        {
          statut: "SESSION_OUVERTE",
          session: { jetonAcces: "a-1", expireDans: 900 },
          identite: IDENTITE,
        },
        { headers: { "set-cookie": COOKIE_API } },
      ),
    );
    // Quand la personne se connecte
    const vers = await redirectionDe(actions.connecter({}, formulaire(saisie)));
    // Alors l'API reçoit l'adresse normalisée, et les cookies du client web sont posés
    expect(String(fetchApi.mock.calls[0]![0])).toMatch(/\/api\/v1\/auth\/connexion$/);
    expect(corpsEnvoye()).toEqual({ email: "awa.fictive@exemple.cm", motDePasse: "secret" });
    expect(vers).toBe("/deliberations");
    expect(magasin.get(COOKIE_ACCES)?.value).toBe("a-1");
    expect(magasin.get(COOKIE_RENOUVELLEMENT)?.value).toBe("r-1");
  });

  it("transmet l'appareil et l'adresse du navigateur, affichés dans « Sessions ouvertes »", async () => {
    // Étant donné une requête du navigateur passée par le proxy
    enTetesRequete.set("user-agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0");
    enTetesRequete.set("x-real-ip", "102.244.10.7");
    fetchApi.mockResolvedValueOnce(
      Response.json({
        statut: "ETAPE_REQUISE",
        etape: "CODE_TOTP",
        jetonEtape: "etape-1",
        jetonEtapeExpireDans: 300,
        identite: IDENTITE,
      }),
    );
    // Quand la personne se connecte
    await redirectionDe(actions.connecter({}, formulaire(saisie)));
    // Alors l'API reçoit le navigateur et l'adresse de la personne, pas ceux du serveur web
    const enTetes = new Headers(fetchApi.mock.calls[0]![1]?.headers);
    expect(enTetes.get("user-agent")).toBe(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0",
    );
    expect(enTetes.get("x-forwarded-for")).toBe("102.244.10.7");
  });

  it("garde l'étape du code et mène à son écran", async () => {
    fetchApi.mockResolvedValueOnce(
      Response.json({
        statut: "ETAPE_REQUISE",
        etape: "CODE_TOTP",
        jetonEtape: "etape-1",
        jetonEtapeExpireDans: 300,
        identite: IDENTITE,
        tentativesRestantes: 5,
      }),
    );
    const vers = await redirectionDe(actions.connecter({}, formulaire(saisie)));
    expect(vers).toBe("/connexion/code?suite=%2Fdeliberations");
    expect(decoderEtape(magasin.get(COOKIE_ETAPE)?.value)).toMatchObject({
      etape: "CODE_TOTP",
      jetonEtape: "etape-1",
      titulaire: { prenom: "Awa" },
    });
    expect(magasin.has(COOKIE_ACCES)).toBe(false);
  });

  it("répond par le message neutre à IDENTIFIANTS_INVALIDES", async () => {
    fetchApi.mockResolvedValueOnce(probleme(401, "IDENTIFIANTS_INVALIDES"));
    const etat = await actions.connecter({}, formulaire(saisie));
    expect(etat).toMatchObject({ neutre: true, valeurs: { email: saisie.email } });
    expect(etat.message).toContain("incorrect");
  });

  it("affiche l'écran de la console pour CONSOLE_REQUISE et CONSOLE_RESERVEE (décision 0054)", async () => {
    fetchApi.mockResolvedValueOnce(probleme(403, "CONSOLE_REQUISE"));
    expect((await actions.connecter({}, formulaire(saisie))).ecran).toMatchObject({
      type: "console-requise",
    });
    fetchApi.mockResolvedValueOnce(probleme(403, "CONSOLE_RESERVEE"));
    expect((await actions.connecter({}, formulaire(saisie))).ecran).toMatchObject({
      type: "console-reservee",
    });
  });

  it("affiche l'écran dédié à un compte désactivé", async () => {
    fetchApi.mockResolvedValueOnce(probleme(403, "COMPTE_DESACTIVE"));
    const etat = await actions.connecter({}, formulaire(saisie));
    expect(etat.ecran).toEqual({ type: "desactive", titulaire: undefined });
  });
});

describe("verifierCode (POST /auth/code)", () => {
  it("envoie le jeton d'étape et le code", async () => {
    // Étant donné l'étape du code en cours et une API qui ouvre la session
    etapeEnCours("CODE_TOTP");
    fetchApi.mockResolvedValueOnce(
      Response.json(
        { statut: "SESSION_OUVERTE", session: { jetonAcces: "a-1", expireDans: 900 } },
        { headers: { "set-cookie": COOKIE_API } },
      ),
    );
    // Quand la personne saisit le code
    const vers = await redirectionDe(actions.verifierCode({}, formulaire({ code: "123456" })));
    // Alors la session s'ouvre et l'étape est oubliée
    expect(corpsEnvoye()).toEqual({ jetonEtape: "etape-1", code: "123456" });
    expect(vers).toBe("/");
    expect(magasin.has(COOKIE_ETAPE)).toBe(false);
  });

  it("annonce les tentatives restantes après CODE_INVALIDE", async () => {
    etapeEnCours("CODE_TOTP");
    fetchApi.mockResolvedValueOnce(probleme(422, "CODE_INVALIDE", { tentativesRestantes: 2 }));
    const etat = await actions.verifierCode({}, formulaire({ code: "123456" }));
    expect(etat.erreurs?.code).toContain("2 tentatives");
  });

  it("affiche le verrouillage avec son heure de fin en UTC", async () => {
    etapeEnCours("CODE_TOTP");
    fetchApi.mockResolvedValueOnce(
      probleme(423, "COMPTE_VERROUILLE", { verrouilleJusqua: "2026-12-07T10:15:30" }),
    );
    const etat = await actions.verifierCode({}, formulaire({ code: "123456" }));
    expect(etat.ecran).toMatchObject({
      type: "verrouille",
      deverrouillageA: "2026-12-07T10:15:30Z",
    });
    expect(magasin.has(COOKIE_ETAPE)).toBe(false);
  });

  it("invite à se reconnecter quand le jeton d'étape a expiré", async () => {
    etapeEnCours("CODE_TOTP");
    fetchApi.mockResolvedValueOnce(probleme(401, "JETON_ETAPE_INVALIDE"));
    const etat = await actions.verifierCode({}, formulaire({ code: "123456" }));
    expect(etat.etapeExpiree).toBe(true);
  });

  it("n'appelle pas l'API sans étape en cours", async () => {
    const etat = await actions.verifierCode({}, formulaire({ code: "123456" }));
    expect(etat.etapeExpiree).toBe(true);
    expect(fetchApi).not.toHaveBeenCalled();
  });
});

describe("changerMotDePasse (POST /auth/mot-de-passe-initial)", () => {
  const saisie = { motDePasse: "Nouveau2026x", confirmation: "Nouveau2026x" };

  it("remplace le mot de passe provisoire avec le jeton d'étape", async () => {
    etapeEnCours("CHANGEMENT_MOT_DE_PASSE");
    fetchApi.mockResolvedValueOnce(
      Response.json(
        { statut: "SESSION_OUVERTE", session: { jetonAcces: "a-1", expireDans: 900 } },
        { headers: { "set-cookie": COOKIE_API } },
      ),
    );
    await redirectionDe(actions.changerMotDePasse({}, formulaire(saisie)));
    expect(corpsEnvoye()).toEqual({ jetonEtape: "etape-1", nouveauMotDePasse: "Nouveau2026x" });
  });

  it("affiche sous le champ les règles refusées par l'API", async () => {
    etapeEnCours("CHANGEMENT_MOT_DE_PASSE");
    fetchApi.mockResolvedValueOnce(
      probleme(422, "MOT_DE_PASSE_NON_CONFORME", { reglesNonRespectees: ["IDENTIQUE_ACTUEL"] }),
    );
    const etat = await actions.changerMotDePasse({}, formulaire(saisie));
    expect(etat.erreurs?.motDePasse).toContain("identique au mot de passe actuel");
  });
});

describe("activer (POST /auth/activation)", () => {
  const saisie = { jeton: "lien-1", motDePasse: "Nouveau2026x", confirmation: "Nouveau2026x" };

  it("mène à l'enregistrement de l'application quand l'école l'exige", async () => {
    // Étant donné une école qui exige la double authentification
    fetchApi.mockResolvedValueOnce(
      Response.json({ statut: "ETAPE_REQUISE", etape: "ENROLEMENT_TOTP", jetonEtape: "etape-2" }),
    );
    // Quand la personne choisit son mot de passe
    const vers = await redirectionDe(actions.activer({}, formulaire(saisie)));
    // Alors elle passe à « Vérification », puis à « Vos accès » (3 étapes)
    expect(corpsEnvoye()).toEqual({ jeton: "lien-1", motDePasse: "Nouveau2026x" });
    expect(vers).toBe("/connexion/application?suite=%2Fmon-compte%2Facces%3Fetapes%3D3");
    expect(decoderEtape(magasin.get(COOKIE_ETAPE)?.value)?.parcours).toBe("activation");
  });

  it("montre l'écran du lien expiré sur LIEN_INVALIDE", async () => {
    fetchApi.mockResolvedValueOnce(probleme(401, "LIEN_INVALIDE"));
    expect(await actions.activer({}, formulaire(saisie))).toEqual({ lienExpire: true });
  });
});

describe("confirmerEnrolement (POST /auth/enrolement/confirmation)", () => {
  it("demande un nouveau QR code quand l'enrôlement n'a pas été démarré", async () => {
    etapeEnCours("ENROLEMENT_TOTP");
    fetchApi.mockResolvedValueOnce(probleme(409, "ENROLEMENT_NON_DEMARRE"));
    const etat = await actions.confirmerEnrolement({}, formulaire({ code: "123456" }));
    expect(corpsEnvoye()).toEqual({ jetonEtape: "etape-1", code: "123456" });
    expect(etat.message).toContain("Rechargez la page");
  });
});

describe("reinitialiser (POST /auth/reinitialisation)", () => {
  const saisie = { jeton: "lien-1", motDePasse: "Nouveau2026x", confirmation: "Nouveau2026x" };

  it("accepte la réponse 204 sans corps", async () => {
    fetchApi.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await actions.reinitialiser({}, formulaire(saisie))).toEqual({ succes: true });
    expect(corpsEnvoye()).toEqual({ jeton: "lien-1", nouveauMotDePasse: "Nouveau2026x" });
  });

  it("garde le lien utilisable après un mot de passe refusé", async () => {
    fetchApi.mockResolvedValueOnce(
      probleme(422, "MOT_DE_PASSE_NON_CONFORME", { reglesNonRespectees: ["CHIFFRE"] }),
    );
    const etat = await actions.reinitialiser({}, formulaire(saisie));
    expect(etat.lienExpire).toBeUndefined();
    expect(etat.erreurs?.motDePasse).toContain("chiffre");
  });
});

describe("demanderReinitialisation (POST /auth/mot-de-passe-oublie)", () => {
  it("accepte la réponse 202 sans corps", async () => {
    fetchApi.mockResolvedValueOnce(new Response(null, { status: 202 }));
    const etat = await actions.demanderReinitialisation(
      {},
      formulaire({ email: "awa.fictive@exemple.cm" }),
    );
    expect(etat).toMatchObject({ succes: true });
  });
});

describe("deconnecter (POST /auth/deconnexion)", () => {
  it("ferme la session avec le cookie de renouvellement et l'origine du client", async () => {
    // Étant donné une session ouverte
    magasin.set(COOKIE_ACCES, { value: "a-1" });
    magasin.set(COOKIE_RENOUVELLEMENT, { value: "r-1" });
    fetchApi.mockResolvedValueOnce(new Response(null, { status: 204 }));
    // Quand la personne se déconnecte
    const vers = await redirectionDe(actions.deconnecter());
    // Alors l'API reçoit le cookie et l'origine, et les cookies du client web sont effacés
    const enTetes = new Headers(fetchApi.mock.calls[0]![1]?.headers);
    expect(enTetes.get("cookie")).toBe("delibera_renouvellement=r-1");
    expect(enTetes.get("origin")).toBe("http://15.188.107.127");
    expect(enTetes.get("authorization")).toBeNull();
    expect(vers).toBe("/connexion");
    // Cookies vidés, expirés aussitôt (avec le domaine qui les a posés, décision 0053)
    expect([...magasin.values()].every((c) => c.value === "")).toBe(true);
    expect(
      [...magasin.values()].every((c) => (c.options as { maxAge?: number })?.maxAge === 0),
    ).toBe(true);
  });
});
