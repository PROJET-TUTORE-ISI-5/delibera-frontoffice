# 0010 – Import des données : écarts avec la maquette Figma

- **Date** : 21/12/2026
- **Module** : M5 Import (`src/modules/importation`)
- **Statut** : acceptée (choix de l'équipe du 21/12/2026 sur le périmètre, la correspondance et l'exclusion des lignes)

## Contexte

La maquette Figma « Écrans – Import des données » a été dessinée avant l'API. Celle-ci est maintenant codée (`ImportController`, décision 0009 de l'API) et ne fournit pas tout ce que la maquette affiche. Le client affiche ce que l'API renvoie et n'invente aucune règle (AGENT.md, section 2).

## Décision

| Maquette | Client | Raison |
| --- | --- | --- |
| Gravité « Bloquante » ou « À vérifier », lignes « conservées » | Pas de gravité : une ligne en anomalie n'est jamais importée | L'API ne distingue pas de gravité |
| Niveau et session à l'étape 1 | Type de données et année ouverte seulement | `POST /imports` ne prend que `type` et `anneeId` ; le fichier porte le niveau et l'EC |
| Quatre types de données | Les six types de l'API, filtrés par permission | Maquette, inscriptions pédagogiques et acquis s'importent aussi |
| Pas d'étape de correspondance des colonnes | Onglet « Correspondance des colonnes » à l'étape 3 | SPEC.md § 3 ; modèles provisoires (décision 0009 de l'API) |
| Exclusion par case à cocher sur chaque ligne | Cases sur les 20 premières lignes, plus un champ de numéros (« 45, 102-104 ») | L'aperçu ne renvoie que 20 lignes ; choix de l'équipe |
| Étudiants et EC concernés, « notes mises à jour » | Lignes lues, en anomalie, exclues, à importer | Non fournis par l'API |
| « Télécharger le rapport d'anomalies / d'import » | Tableau des anomalies à l'écran | Pas de route de rapport dans l'API |
| « Lancer la pré-délibération » après l'import | « Voir l'historique », « Nouvel import » | L'écran des délibérations (M7) n'existe pas encore côté client |
| « Télécharger les modèles » dans l'en-tête | Modèle .xlsx et .csv du type choisi, à l'étape 2 | Un modèle par type (`GET /imports/modeles/{type}`) |

Correspondance modifiée : les anomalies affichées valent pour la correspondance proposée ; l'API recontrôle chaque ligne à la validation et le rapport donne les anomalies finales (choix de l'équipe).

## Conséquences

- La maquette pourra être mise à jour par le designer à partir de ce tableau.
- Si l'API ajoute plus tard une gravité, des compteurs ou un rapport téléchargeable, le client les reprendra.
