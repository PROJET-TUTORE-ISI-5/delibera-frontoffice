import { describe, expect, it } from "vitest";

import { formatage, traducteur } from "@/test/langue";

import {
  detailSession as detail,
  libelleAppareil as appareil,
  messageSessionsFermees as sessionsFermees,
  messageVerrouillage as verrouillage,
} from "./libelles";
import { sessionsDepuisApi } from "./types";

const FUSEAU = "Africa/Douala";
const t = traducteur();
const libelleAppareil = (agent: string | null | undefined) => appareil(t, agent);
const detailSession = (s: Parameters<typeof detail>[2], maintenant: Date, fuseau?: string) =>
  detail(t, formatage(), s, maintenant, fuseau);
const messageSessionsFermees = (nombre: number) => sessionsFermees(t, nombre);
const messageVerrouillage = (jusqua: unknown, fuseau?: string) => verrouillage(t, jusqua, fuseau);

describe("libelleAppareil", () => {
  it.each([
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      "Chrome · Windows",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
      "Edge · Windows",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      "Safari · iPhone",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
      "Safari · macOS",
    ],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0", "Firefox · Linux"],
    [
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
      "Chrome · Android",
    ],
  ])("nomme le navigateur et le système de %s", (agent, attendu) => {
    expect(libelleAppareil(agent)).toBe(attendu);
  });

  it("dit « Appareil inconnu » sans en-tête ou pour un client qui n'est pas un navigateur", () => {
    expect(libelleAppareil(null)).toBe("Appareil inconnu");
    expect(libelleAppareil("")).toBe("Appareil inconnu");
    expect(libelleAppareil("node")).toBe("Appareil inconnu");
  });
});

describe("detailSession", () => {
  // 11:00 à Douala (UTC+1)
  const maintenant = new Date("2026-12-08T10:00:00Z");

  it("rappelle que la session courante est celle de cet appareil", () => {
    // Étant donné la session de ce navigateur, ouverte à 08:05 heure de l'école
    const session = {
      ouverteLe: "2026-12-08T07:05:00Z",
      derniereActivite: "2026-12-08T09:59:00Z",
      courante: true,
    };
    // Alors la ligne dit « Cet appareil » et depuis quand
    expect(detailSession(session, maintenant, FUSEAU)).toBe(
      "Cet appareil · depuis aujourd’hui, 08:05",
    );
  });

  it("donne l'ouverture et la dernière activité d'une autre session", () => {
    const session = {
      ouverteLe: "2026-12-07T16:40:00Z",
      derniereActivite: "2026-12-07T16:58:00Z",
      courante: false,
    };
    expect(detailSession(session, maintenant, FUSEAU)).toBe(
      "Depuis hier, 17:40 · dernière activité hier, 17:58",
    );
  });
});

describe("messageSessionsFermees", () => {
  it("accorde le nombre de sessions fermées", () => {
    expect(messageSessionsFermees(0)).toBe("Aucune autre session n’était ouverte.");
    expect(messageSessionsFermees(1)).toBe("1 autre session a été fermée.");
    expect(messageSessionsFermees(3)).toBe("3 autres sessions ont été fermées.");
  });
});

describe("messageVerrouillage", () => {
  it("donne l'heure de fin du verrouillage dans le fuseau de l'école (date UTC sans fuseau)", () => {
    expect(messageVerrouillage("2026-12-08T09:15:00", FUSEAU)).toBe(
      "Trop d’essais : votre compte est verrouillé jusqu’à 10:15. Réessayez ensuite.",
    );
  });

  it("reste compréhensible sans heure", () => {
    expect(messageVerrouillage(undefined)).toContain("verrouillé pour quelques minutes");
  });
});

describe("sessionsDepuisApi", () => {
  it("lit les sessions de GET /moi/sessions et ignore les éléments incomplets", () => {
    // Étant donné une réponse de l'API (dont un élément sans identifiant)
    const reponse = [
      {
        id: 48,
        appareil: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
        adresseIp: "192.0.2.10",
        ouverteLe: "2026-12-07T08:00:00Z",
        derniereActivite: "2026-12-07T08:25:00Z",
        courante: true,
      },
      { id: 49, appareil: null, adresseIp: null, ouverteLe: "2026-12-06T08:00:00Z" },
      { appareil: "sans identifiant", ouverteLe: "2026-12-06T08:00:00Z" },
    ];
    // Alors seules les sessions lisibles restent, la dernière activité par défaut à l'ouverture
    expect(sessionsDepuisApi(reponse)).toEqual([
      {
        id: 48,
        appareil: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
        adresseIp: "192.0.2.10",
        ouverteLe: "2026-12-07T08:00:00Z",
        derniereActivite: "2026-12-07T08:25:00Z",
        courante: true,
      },
      {
        id: 49,
        appareil: null,
        adresseIp: null,
        ouverteLe: "2026-12-06T08:00:00Z",
        derniereActivite: "2026-12-06T08:00:00Z",
        courante: false,
      },
    ]);
    expect(sessionsDepuisApi(undefined)).toEqual([]);
  });
});
