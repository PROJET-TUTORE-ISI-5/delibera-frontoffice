# 0017 – Crédits réputés acquis

- **Date** : 25/12/2026
- **Module** : `src/modules/regles` (éditeur de paramètres), `src/modules/deliberation` (dossier)
- **Statut** : acceptée
- **Suit** : décision 0040 de l'API

## Contexte

L'API ajoute au jeu de paramètres le réglage `presumerCreditsAnterieurs` : les niveaux d'avant l'année précédente, et les EC qu'un redoublant ne repasse pas, sont réputés acquis et comptent au cumul. La situation expose la part réputée (`creditsReputes`).

## Décision

1. **Éditeur de paramètres** : un interrupteur « Crédits réputés acquis » dans la section « Réclamations et historique », non par défaut, figé avec le jeu comme les autres réglages. Il figure dans la comparaison des versions.
2. **Dossier de l'étudiant** : à côté des crédits cumulés, « dont N réputés acquis » quand la part est positive, pour que le jury distingue les crédits réellement enregistrés.
3. Le tableau de bord garde la seule colonne « Crédits cumulés ».
4. **Tronc commun (décision 0042 de l'API, 27/12/2026)** : second interrupteur « Tronc commun réputé acquis », indépendant du premier, dans la même section. La part réputée du dossier l'inclut sans changement d'affichage.
