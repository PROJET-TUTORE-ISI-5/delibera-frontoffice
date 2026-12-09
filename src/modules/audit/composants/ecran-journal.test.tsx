import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ACTIONS_FICTIVES,
  fabriquerDetail,
  fabriquerEntree,
  fabriquerPage,
} from "@/test/fixtures/audit";

import { ETAT_INITIAL, type EtatJournal } from "../filtres";
import type { DetailEntreeAudit, PageEntrees } from "../types";
import { EcranJournal } from "./ecran-journal";
import { pagesVisibles } from "./pagination-journal";

const replace = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  usePathname: () => "/audit",
}));
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

const DOUALA = "Africa/Douala";

function afficher({
  etat = ETAT_INITIAL,
  page = fabriquerPage([fabriquerEntree()]),
  detail,
}: { etat?: EtatJournal; page?: PageEntrees; detail?: DetailEntreeAudit } = {}) {
  return render(
    <EcranJournal
      etat={etat}
      resultat={{ ok: true, page }}
      actions={ACTIONS_FICTIVES}
      detail={detail}
      fuseau={DOUALA}
    />,
  );
}

beforeEach(() => replace.mockClear());

describe("EcranJournal", () => {
  it("affiche le journal en lecture seule, sans bouton de modification ni de suppression", () => {
    // Étant donné une page du journal
    afficher();

    // Alors l'avertissement est permanent et aucune action ne modifie le journal
    expect(screen.getByText(/en lecture seule/)).toBeInTheDocument();
    expect(screen.getByText("Décision du jury")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /modifier|supprimer|effacer l'entrée/i }),
    ).toBeNull();
    expect(screen.getByText("1 entrée")).toBeInTheDocument();
  });

  it("affiche les dates dans le fuseau de l'école", () => {
    // Étant donné une entrée à 23 h 30 UTC, déjà le lendemain à Douala
    afficher({ page: fabriquerPage([fabriquerEntree({ dateAction: "2026-07-10T23:30:00Z" })]) });

    // Alors la date-heure est celle de Douala
    expect(screen.getByText("11/07/2026 00:30")).toBeInTheDocument();
  });

  it("surligne la recherche dans la colonne Objet, sans tenir compte des accents", () => {
    // Étant donné une recherche sans accent
    const { container } = afficher({
      etat: { ...ETAT_INITIAL, filtres: { texte: "exemple" } },
    });

    // Alors l'occurrence est surlignée
    const marques = container.querySelectorAll("mark");
    expect([...marques].map((m) => m.textContent)).toContain("EXEMPLE");
  });

  it("filtre sur un auteur en cliquant son nom", async () => {
    // Étant donné le tableau
    afficher();

    // Quand on clique l'auteur
    await userEvent.click(screen.getByRole("button", { name: "Awa Exemple" }));

    // Alors l'adresse porte le filtre, page 1
    expect(replace).toHaveBeenCalledWith("/audit?utilisateurId=1201", { scroll: false });
  });

  it("ouvre le détail d'une entrée", async () => {
    afficher();
    await userEvent.click(screen.getByRole("button", { name: /Détail de l'entrée/ }));
    expect(replace).toHaveBeenCalledWith("/audit?entree=88001", { scroll: false });
  });

  it("propose d'effacer les filtres et désactive l'export quand rien ne correspond", async () => {
    // Étant donné des filtres sans résultat
    afficher({
      etat: { ...ETAT_INITIAL, filtres: { action: "REFUS_ACCES", deliberationId: 3401 } },
      page: fabriquerPage([]),
    });

    // Alors l'état vide s'affiche et l'export est désactivé
    expect(screen.getByText("Aucune entrée ne correspond à ces filtres.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Exporter/ })).toBeDisabled();
    expect(screen.getByText("Délibération n° 3401")).toBeInTheDocument();

    // Quand on efface les filtres
    await userEvent.click(screen.getAllByRole("button", { name: "Effacer les filtres" })[0]!);

    // Alors l'adresse revient au journal complet
    expect(replace).toHaveBeenCalledWith("/audit", { scroll: false });
  });

  it("exporte avec les filtres en cours", () => {
    afficher({
      etat: { ...ETAT_INITIAL, filtres: { du: "2026-07-01", deliberationId: 3401 }, page: 3 },
    });
    const lien = screen.getByRole("link", { name: /Exporter/ });
    expect(lien).toHaveAttribute(
      "href",
      "/app/api/v1/journal-audit/export?du=2026-07-01&deliberationId=3401",
    );
  });

  it("regroupe la chronologie par jour, avec le nombre d'entrées", () => {
    // Étant donné deux entrées le même jour et une la veille
    afficher({
      etat: { ...ETAT_INITIAL, vue: "chronologie" },
      page: fabriquerPage([
        fabriquerEntree({ id: 3, dateAction: "2026-07-10T15:00:00Z" }),
        fabriquerEntree({ id: 2, dateAction: "2026-07-10T08:00:00Z" }),
        fabriquerEntree({ id: 1, dateAction: "2026-07-09T08:00:00Z" }),
      ]),
    });

    // Alors chaque jour a son titre et son compte
    const jour = screen.getByRole("region", { name: /vendredi 10 juillet 2026/ });
    expect(within(jour).getByText("2 entrées")).toBeInTheDocument();
    expect(within(jour).getByText("16:00")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /jeudi 9 juillet 2026/ })).toBeInTheDocument();
  });

  it("change de vue par l'adresse", async () => {
    afficher();
    await userEvent.click(screen.getByRole("radio", { name: "Chronologie" }));
    expect(replace).toHaveBeenCalledWith("/audit?vue=chronologie", { scroll: false });
  });

  it("pagine côté API", async () => {
    // Étant donné 120 entrées, page 1
    afficher({ page: fabriquerPage([fabriquerEntree()], 120) });

    // Alors le compte porte sur tout le journal
    expect(screen.getByText("1–50 sur 120")).toBeInTheDocument();

    // Quand on passe à la page suivante
    await userEvent.click(screen.getByRole("link", { name: "Page suivante" }));

    // Alors l'adresse demande la page 2
    expect(replace).toHaveBeenCalledWith("/audit?page=2", { scroll: false });
  });

  it("affiche une période invalide renvoyée par l'API", () => {
    render(
      <EcranJournal
        etat={{ ...ETAT_INITIAL, filtres: { du: "2026-07-31", au: "2026-07-01" } }}
        resultat={{ ok: false, message: "La date de début doit précéder la date de fin." }}
        actions={ACTIONS_FICTIVES}
        fuseau={DOUALA}
      />,
    );
    expect(screen.getByText("La date de début doit précéder la date de fin.")).toBeInTheDocument();
  });

  it("montre le détail : valeurs champ par champ, motif et historique de l'objet", async () => {
    // Étant donné une entrée ouverte
    afficher({ etat: { ...ETAT_INITIAL, entree: 88001 }, detail: fabriquerDetail() });
    const panneau = screen.getByRole("dialog");

    // Alors ses valeurs, son motif et l'historique s'affichent
    const valeurs = within(panneau).getByRole("table");
    expect(within(valeurs).getByRole("rowheader", { name: "decision" })).toBeInTheDocument();
    expect(within(valeurs).getByText("SOUS_CONDITION")).toBeInTheDocument();
    expect(within(valeurs).getByText("ADMIS")).toBeInTheDocument();
    expect(
      within(panneau).getAllByText("Assiduité et progression en Génie logiciel").length,
    ).toBeGreaterThan(0);
    expect(within(panneau).getByText("Décision du jury (cette entrée)")).toBeInTheDocument();

    // Quand on filtre sur la délibération
    await userEvent.click(
      within(panneau).getByRole("button", { name: "Actions de cette délibération" }),
    );

    // Alors l'adresse porte le filtre et le panneau se ferme
    expect(replace).toHaveBeenCalledWith("/audit?deliberationId=3401", { scroll: false });
  });

  it("parle du journal de la plateforme à son administrateur", () => {
    // Étant donné un compte sans école et un journal vide
    render(
      <EcranJournal
        etat={ETAT_INITIAL}
        resultat={{ ok: true, page: fabriquerPage([]) }}
        actions={ACTIONS_FICTIVES}
        fuseau={DOUALA}
        plateforme
      />,
    );

    // Alors les textes parlent de la plateforme, pas d'une école
    expect(screen.getByText(/refus d’accès de la plateforme/)).toBeInTheDocument();
    expect(screen.getByText("Le journal de la plateforme est encore vide.")).toBeInTheDocument();
  });

  it("signale une entrée introuvable", () => {
    afficher({ etat: { ...ETAT_INITIAL, entree: 1 } });
    expect(within(screen.getByRole("dialog")).getByText("Entrée introuvable")).toBeInTheDocument();
  });
});

describe("pagesVisibles", () => {
  it("garde la première, la dernière et les voisines de la page courante", () => {
    expect(pagesVisibles(1, 1)).toEqual([1]);
    expect(pagesVisibles(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
    expect(pagesVisibles(2, 4)).toEqual([1, 2, 3, 4]);
  });
});
