import { cookies } from "next/headers";

import { estErreurApi } from "@/lib/api/probleme";
import { appelerApiFichier } from "@/lib/api/serveur";
import { config } from "@/lib/config";
import { COOKIE_ETUDIANT_ACCES } from "@/lib/session/etudiant";
import { PDF_EXEMPLE_BASE64 } from "@/modules/portail/pdf-exemple";

/**
 * Relevé de notes d'une année publiée, avec la session étudiant (GET
 * /etudiant/situations/{id}/releve). Le relais /api/v1 ne transmet que la session du personnel.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/etudiant/releve/[situationId]">,
) {
  const { situationId } = await params;
  const id = Number(situationId);
  if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  if (config.sessionFictive) {
    return new Response(Buffer.from(PDF_EXEMPLE_BASE64, "base64"), {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": 'attachment; filename="releve-exemple.pdf"',
      },
    });
  }
  const jeton = (await cookies()).get(COOKIE_ETUDIANT_ACCES)?.value;
  if (!jeton) return new Response(null, { status: 401 });
  try {
    const fichier = await appelerApiFichier(`/etudiant/situations/${id}/releve`, { jeton });
    return new Response(fichier.octets, {
      headers: {
        "content-type": fichier.type,
        "content-disposition": `attachment; filename="${(fichier.nom ?? `releve-${id}.pdf`).replace(/"/g, "")}"`,
        "cache-control": "no-store",
      },
    });
  } catch (erreur) {
    return new Response(null, { status: estErreurApi(erreur) ? erreur.status : 502 });
  }
}
