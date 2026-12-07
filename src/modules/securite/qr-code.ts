import "server-only";

import QRCode from "qrcode";

/**
 * QR code de l'URI otpauth://totp/… renvoyée par POST /auth/enrolement, dessiné côté serveur
 * (décision 0007) : le secret ne passe par aucun service extérieur et la bibliothèque n'est pas
 * envoyée au navigateur. Renvoie une image PNG en data URL, ou `undefined` si l'URI n'est pas une
 * URI otpauth ou si le dessin échoue (l'écran garde alors la clé à saisir).
 */
export async function qrCodeDe(uri: string): Promise<string | undefined> {
  if (!uri.startsWith("otpauth://")) return undefined;
  try {
    return await QRCode.toDataURL(uri, { errorCorrectionLevel: "M", margin: 1, width: 240 });
  } catch {
    // URI trop longue pour un QR code : la saisie de la clé reste possible.
    return undefined;
  }
}
