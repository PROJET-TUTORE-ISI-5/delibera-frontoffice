import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DialogueNouvelleEcole } from "./dialogue-nouvelle-ecole";

// Radix et cmdk mesurent leurs contrôles : jsdom n'a ni ResizeObserver ni scrollIntoView.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);
Element.prototype.scrollIntoView = () => {};

const creerEcole = vi.fn();
vi.mock("../actions", () => ({ creerEcole: (...args: unknown[]) => creerEcole(...args) }));
const deposerLogo = vi.fn();
vi.mock("../logo", () => ({ deposerLogo: (...args: unknown[]) => deposerLogo(...args) }));

/** PNG carré minimal : signature et en-tête IHDR (le contrôle du client ne lit que lui). */
function png(cote: number): File {
  const octets = new Uint8Array(33);
  octets.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
  const vue = new DataView(octets.buffer);
  vue.setUint32(16, cote);
  vue.setUint32(20, cote);
  return new File([octets], "logo.png", { type: "image/png" });
}

async function remplirEtape1() {
  await userEvent.type(screen.getByLabelText(/^Code/), "eco");
  await userEvent.type(screen.getByLabelText(/^Sigle/), "ECO");
  await userEvent.type(screen.getByLabelText(/Nom de l’école/), "École d’exemple");
}

async function remplirEtape2() {
  await userEvent.type(screen.getByLabelText(/Prénom/), "Awa");
  await userEvent.type(screen.getByLabelText(/^Nom/), "Fictive");
  await userEvent.type(screen.getByLabelText(/Adresse e-mail/), "admin@eco.exemple.test");
}

describe("DialogueNouvelleEcole", () => {
  it("garde l'étape 1 tant qu'elle n'est pas valide", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Suivant" }));
    expect(await screen.findByText("De 2 à 20 lettres, chiffres, - ou _.")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Adresse e-mail/)).not.toBeInTheDocument();
  });

  it("dépose le logo choisi juste après la création de l'école", async () => {
    creerEcole.mockResolvedValue({ ok: true, id: 9 });
    deposerLogo.mockResolvedValue({ ok: true });
    const onCreee = vi.fn();
    render(<DialogueNouvelleEcole onFermer={() => {}} onCreee={onCreee} />);
    const fichier = png(64);
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      fichier,
    );
    expect(await screen.findByText("logo.png")).toBeInTheDocument();
    await remplirEtape1();
    await userEvent.click(screen.getByRole("button", { name: "Suivant" }));
    await remplirEtape2();
    await userEvent.click(screen.getByRole("button", { name: /Créer l’école/ }));
    await vi.waitFor(() => expect(deposerLogo).toHaveBeenCalledWith(fichier, 9));
    expect(onCreee).toHaveBeenCalledWith(9);
  });

  it("refuse dès le choix un fichier qui n'est pas une image reconnue", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      new File(["GIF89a"], "logo.png", { type: "image/png" }),
    );
    expect(
      await screen.findByText(/Le logo doit être un fichier PNG, JPEG ou SVG valide/),
    ).toBeInTheDocument();
  });

  it("accepte un logo qui n'est pas carré", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    const octets = new Uint8Array(await png(64).arrayBuffer());
    new DataView(octets.buffer).setUint32(20, 32);
    await userEvent.upload(
      document.querySelector('input[type="file"]') as HTMLInputElement,
      new File([octets], "bandeau.png", { type: "image/png" }),
    );
    expect(screen.queryByText(/Le logo doit être/)).not.toBeInTheDocument();
  });

  it("met le code en majuscules et propose Africa/Douala par défaut", async () => {
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await userEvent.type(screen.getByLabelText(/^Code/), "eco");
    expect(screen.getByLabelText(/^Code/)).toHaveValue("ECO");
    expect(screen.getByRole("combobox", { name: /Fuseau horaire/ })).toHaveTextContent(
      "Africa/Douala",
    );
  });

  it("revient à l'étape 1 quand l'API refuse le code, avec l'erreur sous le champ", async () => {
    creerEcole.mockResolvedValue({
      ok: false,
      message: "Ce code est déjà utilisé par une autre école.",
      erreurs: { code: "Ce code est déjà utilisé par une autre école." },
    });
    render(<DialogueNouvelleEcole onFermer={() => {}} />);
    await remplirEtape1();
    await userEvent.click(screen.getByRole("button", { name: "Suivant" }));
    await remplirEtape2();
    await userEvent.click(screen.getByRole("button", { name: "Créer l’école" }));

    expect(creerEcole).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "ECO",
        administrateur: { prenom: "Awa", nom: "Fictive", email: "admin@eco.exemple.test" },
      }),
    );
    expect(await screen.findByLabelText(/^Code/)).toBeInTheDocument();
    expect(
      screen.getAllByText("Ce code est déjà utilisé par une autre école.").length,
    ).toBeGreaterThan(0);
  });
});
