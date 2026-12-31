/* Délibéra – service worker des notifications du navigateur (décision 0051 de l'API).
 * Rôle unique : recevoir les push, les afficher, ouvrir le bon écran au clic. Aucun cache. */

const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (evenement) => evenement.waitUntil(self.clients.claim()));

self.addEventListener("push", (evenement) => {
  let donnees = {};
  try {
    donnees = evenement.data ? evenement.data.json() : {};
  } catch {
    donnees = {};
  }
  const titre = typeof donnees.titre === "string" && donnees.titre ? donnees.titre : "Délibéra";
  const corps = typeof donnees.corps === "string" ? donnees.corps : "";
  evenement.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((onglets) => {
      // Les onglets ouverts mettent leur cloche à jour aussitôt (cloche en temps réel).
      for (const onglet of onglets) {
        onglet.postMessage({ type: "delibera-notification", titre, corps, donnees });
      }
      // Onglet au premier plan : son toast suffit, pas de doublon du système.
      const auPremierPlan = onglets.some((o) => o.focused && o.visibilityState === "visible");
      if (auPremierPlan) return undefined;
      return self.registration.showNotification(titre, {
        body: corps,
        tag: donnees.notificationId ? `notification-${donnees.notificationId}` : undefined,
        icon: `${BASE}/icon.svg`,
        data: { deliberationId: donnees.deliberationId ?? null },
      });
    }),
  );
});

self.addEventListener("notificationclick", (evenement) => {
  evenement.notification.close();
  const id = Number(evenement.notification.data && evenement.notification.data.deliberationId);
  const cible = Number.isInteger(id) && id > 0 ? `${BASE}/deliberations/${id}` : `${BASE}/`;
  evenement.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((onglets) => {
      const onglet = onglets.find((o) => new URL(o.url).pathname.startsWith(BASE));
      if (onglet) return onglet.focus().then((o) => o.navigate(cible));
      return self.clients.openWindow(cible);
    }),
  );
});
