import type { NextRequest } from "next/server";

import { terminerConnexionGoogle } from "@/modules/securite/google";

/** CU00 – connexion avec Google : retour de Google, échange du code par l'API. */
export function GET(request: NextRequest) {
  return terminerConnexionGoogle(request);
}
