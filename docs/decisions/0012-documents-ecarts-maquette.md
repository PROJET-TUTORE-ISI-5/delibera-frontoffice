# 0012 – Documents (M8) : écarts avec la maquette Figma et choix du client

- **Date** : 22/12/2026
- **Module** : M8 Documents et statistiques (`src/modules/documents`)
- **Statut** : acceptée (choix de l'équipe du 22/12/2026)

## Contexte

La maquette « Procès-verbaux – documents de la délibération » a été dessinée avant l'API. Le module `documents` de l'API (décisions 0025 à 0028 de l'API) génère, liste, sert et signe les PV, sert les listes par décision et les relevés de situation, et calcule les statistiques. Le client ne génère aucun document : il les demande à l'API et les télécharge par le relais (`/app/api/v1/…`).

## Décisions de l'équipe

- Deux lots, une demande de fusion chacun : 1) procès-verbaux, signature, listes et relevés ; 2) statistiques et leur export.
- Procès-verbaux sur une **page par délibération** `/deliberations/[id]/proces-verbaux`, ouverte depuis le pied du tableau de bord (et non un onglet du tableau de bord, comme le proposait le `SPEC.md`).
- **Aperçu du PV** : le PDF de la dernière version, récupéré par le relais puis affiché dans un cadre depuis une adresse `blob:` locale. L'en-tête `X-Frame-Options: DENY` du client reste inchangé. Si la réponse est vide (par exemple quand une extension de téléchargement capture le fichier), un message invite à télécharger le PDF.
- **Session fictive** : le relais sert de petits PDF et XLSX d'exemple, marqués « Document fictif », pour les routes de fichiers de M8 (PV, listes, relevés), afin d'essayer les téléchargements sans l'API. Ce code ne s'exécute qu'avec `DELIBERA_SESSION_FICTIVE=true`.
- Statistiques (lot 2) : vue d'ensemble seulement ; les onglets « Effet du rattrapage » et « Décisions du jury » attendent des données de l'API.

## Écarts avec la maquette des procès-verbaux

| Maquette | Client | Raison |
| --- | --- | --- |
| Bouton « PV signé (scan) » | Bouton « Enregistrer la signature » (président, avec confirmation) | L'API enregistre le signataire et la date (`POST /proces-verbaux/{id}/signature`) ; elle ne reçoit pas de scan |
| « 138 relevés de situation » : archive ZIP | Nombre de relevés et lien vers le tableau de bord ; bouton « Relevé (PDF) » dans chaque dossier | L'API sert un relevé par situation (`GET /situations/{id}/releve`), pas d'archive |
| Aperçu dessiné (en-tête, tableau, signatures) | PDF réel de la dernière version | Pas de route d'aperçu ; le PDF est le document qui fait foi |
| Listes : quatre lignes | Quatre lignes et « Toutes les listes » (PDF à sections, XLSX à feuilles) | `GET /deliberations/{id}/listes` sans `etat` |
| Versions : « signée », « générée » | Idem, avec « (projet) » et l'empreinte SHA-256 du fichier | Un PV généré hors séance et avant la clôture est un projet qui ne se signe pas |
| Bandeau « clôturée et publiée » seul | Bandeau selon l'état : clôturée (publiée ou non), séance ouverte, non clôturée ou rouverte | Le PV se génère dès la pré-délibération |

## Conséquences

- Si l'API reçoit un jour le scan du PV signé ou une archive des relevés, les boutons de la maquette pourront être repris.
- En production, une extension de téléchargement du navigateur peut capturer les PDF : l'aperçu affiche alors son message de repli.
