# 0007 – QR code de la double authentification dessiné côté serveur avec `qrcode`

- **Date** : 7 décembre 2026
- **Statut** : acceptée

## Contexte

Pour enregistrer une application d'authentification (étape `ENROLEMENT_TOTP`), l'API renvoie le secret et l'URI `otpauth://totp/…` (`POST /auth/enrolement`) et laisse le client dessiner le QR code. Sans QR code, la personne doit recopier une clé de 32 caractères dans son téléphone. L'URI contient le secret : elle ne doit passer par aucun service extérieur.

## Décision

- Ajout de la dépendance **`qrcode`** (et `@types/qrcode` en développement).
- Le QR code est dessiné **sur le serveur**, dans la page `/connexion/application` (`src/modules/securite/qr-code.ts`, marqué `server-only`), en image PNG transmise en data URL à l'écran d'enrôlement.
- Si l'URI n'est pas une URI `otpauth://` ou si le dessin échoue, l'écran garde la clé à saisir et le lien « Ouvrir dans l'application », toujours affichés à côté du QR code.

## Conséquences

- La bibliothèque n'est pas envoyée au navigateur ; l'image est affichée sans `dangerouslySetInnerHTML`.
- Le secret ne quitte pas le serveur Next.js autrement que dans la page de la personne concernée.
- Un rechargement de la page redemande un secret à l'API, donc un nouveau QR code (comportement déjà en place).

## Alternatives écartées

- **Dessin dans le navigateur** : ajoute la bibliothèque au code envoyé au client pour une seule page.
- **Service de QR code en ligne** (image chargée depuis un autre site) : enverrait le secret à un tiers.
- **Encodeur écrit à la main** : long à écrire et à tester pour un format normalisé déjà bien couvert par `qrcode`.
