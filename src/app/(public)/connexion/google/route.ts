import type { NextRequest } from "next/server";

import { debuterConnexionGoogle } from "@/modules/securite/google";

/** CU00 – connexion avec Google : départ vers la page de consentement (fenêtre séparée). */
export function GET(request: NextRequest) {
  return debuterConnexionGoogle(request);
}
