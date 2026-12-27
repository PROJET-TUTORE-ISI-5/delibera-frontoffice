import type { Langue } from "@/i18n/langues";
import type messages from "@/messages/fr.json";

/**
 * Typage de next-intl : une clé de message absente du catalogue français, ou une langue hors de
 * la liste, est une erreur de compilation. Le catalogue anglais est vérifié par un test.
 */
declare module "next-intl" {
  interface AppConfig {
    Locale: Langue;
    Messages: typeof messages;
  }
}
