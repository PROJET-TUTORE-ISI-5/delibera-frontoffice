/**
 * Accès au Web Push de ce navigateur (décision 0051 de l'API) : service worker `sw-push.js`,
 * permission, abonnement. Côté client seulement.
 */

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export type PermissionPush = "accordee" | "refusee" | "a-demander";

/** Faux sans service worker, sans Push API (Safari hors écran d'accueil sur iOS) ou hors https. */
export function pushWebPossible(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext === true &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function permissionPush(): PermissionPush {
  if (!pushWebPossible()) return "refusee";
  if (Notification.permission === "granted") return "accordee";
  return Notification.permission === "denied" ? "refusee" : "a-demander";
}

/** Clé VAPID base64url → octets, comme l'attend `pushManager.subscribe`. */
export function octetsDeCle(cle: string): Uint8Array<ArrayBuffer> {
  const base64 = (cle + "=".repeat((4 - (cle.length % 4)) % 4))
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const brut = atob(base64);
  const octets = new Uint8Array(new ArrayBuffer(brut.length));
  for (let i = 0; i < brut.length; i++) octets[i] = brut.charCodeAt(i);
  return octets;
}

async function enregistrement(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register(`${BASE}/sw-push.js`, { scope: `${BASE}/` });
}

/** Abonnement actuel de ce navigateur, s'il existe. */
export async function abonnementActuel(): Promise<PushSubscription | null> {
  if (!pushWebPossible()) return null;
  const sw = await navigator.serviceWorker.getRegistration(`${BASE}/`);
  return sw ? sw.pushManager.getSubscription() : null;
}

export type Abonnement = { jeton: string; cleP256dh: string; cleAuth: string };

/** Demande la permission si besoin, puis abonne ce navigateur ; null si refusé. */
export async function abonner(clePublique: string): Promise<Abonnement | null> {
  const reponse = await Notification.requestPermission();
  if (reponse !== "granted") return null;
  const sw = await enregistrement();
  await navigator.serviceWorker.ready;
  const abonnement =
    (await sw.pushManager.getSubscription()) ??
    (await sw.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: octetsDeCle(clePublique),
    }));
  const json = abonnement.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) return null;
  return { jeton: json.endpoint, cleP256dh: json.keys.p256dh, cleAuth: json.keys.auth };
}

/** Désabonne ce navigateur ; rend l'adresse retirée, à signaler à l'API. */
export async function desabonner(): Promise<string | null> {
  const abonnement = await abonnementActuel();
  if (!abonnement) return null;
  const jeton = abonnement.endpoint;
  await abonnement.unsubscribe();
  return jeton;
}

/** Nom lisible du navigateur, pour la personne (« Firefox · Windows »). */
export function libelleNavigateur(): string | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  const nav = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : null;
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Linux/.test(ua)
            ? "Linux"
            : null;
  return [nav, os].filter(Boolean).join(" · ") || null;
}

/** À la déconnexion : la personne suivante sur ce navigateur ne reçoit pas ces notifications. */
export async function retirerALaDeconnexion(
  retirer: (jeton: string) => Promise<unknown>,
): Promise<void> {
  try {
    const jeton = await desabonner();
    if (jeton) await retirer(jeton);
  } catch {
    // La déconnexion passe avant tout.
  }
}
