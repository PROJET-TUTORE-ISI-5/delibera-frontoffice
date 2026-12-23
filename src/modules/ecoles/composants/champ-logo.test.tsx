import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ChampLogo } from "./champ-logo";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const deposerLogo = vi.fn();
const retirerLogo = vi.fn();
vi.mock("../logo", async (original) => ({
  ...(await original<typeof import("../logo")>()),
  deposerLogo: (...args: unknown[]) => deposerLogo(...args),
  retirerLogo: (...args: unknown[]) => retirerLogo(...args),
}));

const fichier = () => new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
const entree = () => document.querySelector('input[type="file"]') as HTMLInputElement;

beforeEach(() => vi.clearAllMocks());

describe("ChampLogo", () => {
  it("dépose le fichier dès qu'il est choisi, puis montre le logo", async () => {
    deposerLogo.mockResolvedValue({ ok: true });
    const onChange = vi.fn();
    render(<ChampLogo id="logo" ecoleId={4} logo={false} sigle="ECO" onChange={onChange} />);
    expect(screen.getByText("ECO")).toBeInTheDocument();

    const f = fichier();
    await userEvent.upload(entree(), f);

    await vi.waitFor(() => expect(deposerLogo).toHaveBeenCalledWith(f, 4));
    const image = await screen.findByRole("img", { name: "Logo de ECO" });
    expect(image.getAttribute("src")).toMatch(/^\/app\/api\/v1\/ecoles\/4\/logo\?v=\d+$/);
    expect(onChange).toHaveBeenCalledWith(true, expect.any(Number));
    expect(refresh).toHaveBeenCalled();
  });

  it("affiche le refus et garde le logo actuel", async () => {
    deposerLogo.mockResolvedValue({
      ok: false,
      message: "Le logo doit être carré (viewBox 0 0 20 10).",
    });
    render(<ChampLogo id="logo" logo sigle="ECO" />);
    await userEvent.upload(entree(), fichier());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Le logo doit être carré (viewBox 0 0 20 10). Le logo actuel reste en place.",
    );
    expect(screen.getByRole("img", { name: "Logo de ECO" })).toHaveAttribute(
      "src",
      "/app/api/v1/ecoles/courante/logo",
    );
  });

  it("retire le logo après confirmation", async () => {
    retirerLogo.mockResolvedValue({ ok: true });
    render(<ChampLogo id="logo" logo sigle="ECO" />);
    await userEvent.click(screen.getByRole("button", { name: "Retirer" }));
    expect(screen.getByText(/Les documents déjà générés gardent leur logo/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retirer le logo" }));
    await vi.waitFor(() => expect(retirerLogo).toHaveBeenCalledWith(undefined));
    expect(await screen.findByText("Aucun logo : le sigle est affiché")).toBeInTheDocument();
  });
});
