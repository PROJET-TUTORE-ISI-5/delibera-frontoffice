import { describe, expect, it } from "vitest";

import { qrCodeDe } from "./qr-code";

describe("qrCodeDe", () => {
  it("dessine une image PNG pour une URI otpauth", async () => {
    const qr = await qrCodeDe(
      "otpauth://totp/D%C3%A9lib%C3%A9ra:a.mbarga%40ecole.cm?secret=JBSWY3DPEHPK3PXP&issuer=D%C3%A9lib%C3%A9ra",
    );
    expect(qr).toMatch(/^data:image\/png;base64,/);
  });

  it("ne dessine rien pour une autre URI", async () => {
    await expect(qrCodeDe("https://exemple.org/?secret=JBSWY3DPEHPK3PXP")).resolves.toBeUndefined();
  });

  it("ne dessine rien si l'URI dépasse la capacité d'un QR code", async () => {
    await expect(qrCodeDe(`otpauth://totp/x?secret=${"A".repeat(5000)}`)).resolves.toBeUndefined();
  });
});
