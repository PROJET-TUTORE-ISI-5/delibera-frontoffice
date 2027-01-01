import { beforeEach, describe, expect, it } from "vitest";

import {
  ecoleCouranteFictive,
  ecolesFictives,
  ficheFictive,
  idEcoleSessionFictive,
} from "./fictif";
import { reinitialiserLogosFictifs, reponseLogoFictive } from "./fictif-logo";

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect/></svg>';

function corps(contenu: string, nom = "logo.svg") {
  return async () => {
    const f = new FormData();
    f.set("fichier", new File([contenu], nom, { type: "image/svg+xml" }));
    return f;
  };
}

const vide = async () => new FormData();

beforeEach(() => reinitialiserLogosFictifs());

describe("logo en session fictive, joué par le relais", () => {
  it("dépose, sert et retire le logo de l'école de la session", async () => {
    const chemin = ["v1", "ecoles", "courante", "logo"];
    expect((await reponseLogoFictive("GET", chemin, vide))?.status).toBe(404);

    const depot = await reponseLogoFictive("PUT", chemin, corps(SVG));
    expect(depot?.status).toBe(200);
    expect(await depot?.json()).toMatchObject({ logo: true });
    expect(ecoleCouranteFictive().logo).toBe(true);

    const lu = await reponseLogoFictive("GET", chemin, vide);
    expect(lu?.headers.get("content-type")).toBe("image/svg+xml");
    expect(lu?.headers.get("content-security-policy")).toContain("default-src 'none'");
    expect(await lu?.text()).toBe(SVG);

    const retrait = await reponseLogoFictive("DELETE", chemin, vide);
    expect(await retrait?.json()).toMatchObject({ logo: false });
    expect(ficheFictive(idEcoleSessionFictive())?.historique[0]?.resume).toBe("Logo retiré");
  });

  it("accepte un logo non carré, refuse un SVG sans dimensions comme l'API, et laisse les autres routes au relais", async () => {
    const id = ecolesFictives()[0]!.id;
    const chemin = ["v1", "ecoles", String(id), "logo"];
    const large = await reponseLogoFictive("PUT", chemin, corps('<svg viewBox="0 0 20 10"/>'));
    expect(large?.status).toBe(200);
    const refus = await reponseLogoFictive("PUT", chemin, corps("<svg/>"));
    expect(refus?.status).toBe(422);
    expect(await refus?.json()).toMatchObject({ code: "LOGO_FORMAT_INVALIDE" });
    expect(await reponseLogoFictive("GET", ["v1", "ecoles", "courante"], vide)).toBeUndefined();
    expect((await reponseLogoFictive("GET", ["v1", "ecoles", "999", "logo"], vide))?.status).toBe(
      404,
    );
  });
});
