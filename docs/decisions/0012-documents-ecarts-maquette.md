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
- Statistiques (lot 2) : vue d'ensemble. Filtres dans l'adresse (`?anneeId=&niveauId=&filiereId=`), sans filtre par défaut : toutes les délibérations accessibles, comme l'API.
- Onglets « UE et rattrapage » et « Décisions du jury » (22/12/2026, décision 0031 de l'API) : `GET /statistiques/rattrapage` et `GET /statistiques/jury`, mêmes filtres et même périmètre que la vue d'ensemble. L'onglet est dans l'adresse (`?vue=rattrapage`, `?vue=jury`) et garde les filtres. L'export XLSX ne change pas. En session fictive, le rattrapage est simulé de façon déterministe (admis après rattrapage et une inscription sur quatre).
- Les regroupements de l'écran (par année, par filière toutes délibérations confondues) additionnent les lignes de l'API et reprennent sa formule du taux (admis, y compris après rattrapage, rapportés aux délibérés, à une décimale). En session fictive, les statistiques sont calculées de la même façon sur les délibérations fictives lancées.

## Écarts avec la maquette des procès-verbaux

| Maquette | Client | Raison |
| --- | --- | --- |
| Bouton « PV signé (scan) » | Bouton « Enregistrer la signature » (président, avec confirmation) | L'API enregistre le signataire et la date (`POST /proces-verbaux/{id}/signature`) ; elle ne reçoit pas de scan |
| « 138 relevés de situation » : archive ZIP | Nombre de relevés et lien vers le tableau de bord ; bouton « Relevé (PDF) » dans chaque dossier | L'API sert un relevé par situation (`GET /situations/{id}/releve`), pas d'archive |
| Aperçu dessiné (en-tête, tableau, signatures) | PDF réel de la dernière version | Pas de route d'aperçu ; le PDF est le document qui fait foi |
| Listes : quatre lignes | Quatre lignes et « Toutes les listes » (PDF à sections, XLSX à feuilles) | `GET /deliberations/{id}/listes` sans `etat` |
| Versions : « signée », « générée » | Idem, avec « (projet) » et l'empreinte SHA-256 du fichier | Un PV généré hors séance et avant la clôture est un projet qui ne se signe pas |
| Bandeau « clôturée et publiée » seul | Bandeau selon l'état : clôturée (publiée ou non), séance ouverte, non clôturée ou rouverte | Le PV se génère dès la pré-délibération |

## Écarts avec la maquette des statistiques (vue d'ensemble)

| Maquette | Client | Raison |
| --- | --- | --- |
| Filtre « Cycle » | Filtre « Niveau » | `GET /statistiques` filtre par année, niveau et filière |
| Filtre « Session : normale et rattrapage » | Absent | Pas de filtre de session dans l'API : les résultats retenus sont ceux de la délibération |
| « +2,1 pts par rapport à 2023-2024 » | Nombre d'admis dont après rattrapage | Une seule année par appel filtré ; l'évolution est dans le graphique par année |
| Taux sur cinq ans : « finale » et « session normale » | Une courbe, le taux retenu par année ; sur une seule année, une phrase | La vue d'ensemble de l'API ne donne pas le taux avant rattrapage (l'onglet « UE et rattrapage » donne l'avant/après en crédits et par UE) |
| « Données arrêtées au … » | Bandeau « Chiffres provisoires » quand une délibération n'est pas clôturée | L'API indique `provisoire`, pas de date d'arrêt |
| Bouton « Exporter » | « Exporter (XLSX) » à côté des filtres, avec les filtres appliqués | `GET /statistiques/export` ; la feuille « Décisions du jury » n'y est que si l'utilisateur a aussi `DOSSIER_CONSULTER` |
| Répartition « sur les délibérés » | Parts sur l'effectif, avec « À délibérer » tant qu'il en reste | Une délibération non clôturée peut garder des dossiers à délibérer |

## Écarts avec la maquette des onglets « UE et rattrapage » et « Décisions du jury »

| Maquette | Client | Raison |
| --- | --- | --- |
| « Motifs des modifications » (relèvement, situation particulière, note erronée, dette régularisée) | « Nature des modifications » : avec ou sans relèvement d'une note d'EC | Le motif est un texte libre : l'API ne le classe pas (décision 0031) |
| « Admis grâce au rattrapage : ajournés ou sous condition après la SN » | « non admis en session normale » | L'API compte `ADMIS_APRES_RATTRAPAGE` : conditions atteintes seulement avec le rattrapage |
| Filtre « Cycle », filtre « Session » | Filtres année, niveau, filière | Mêmes filtres que la vue d'ensemble |
| Table des UE : six lignes | Les dix UE au plus faible taux de session normale, avec le total | Toutes les UE viennent de l'API, triées |
| Ligne de seuil sur le graphique avant/après | Affichée si toutes les délibérations du graphique ont le même seuil | Le seuil dépend des règles figées de chaque délibération |
| « 6 délibérations sur 10 · 2024-2025 » | Nombre de délibérations affichées | L'API ne renvoie que les délibérations accessibles et figées |
| — | Bandeau si des situations ont été calculées avant la décision 0031 | Elles n'ont pas d'avant/après tant qu'elles ne sont pas recalculées |

## Conséquences

- Si l'API reçoit un jour le scan du PV signé ou une archive des relevés, les boutons de la maquette pourront être repris.
- En production, une extension de téléchargement du navigateur peut capturer les PDF : l'aperçu affiche alors son message de repli.
