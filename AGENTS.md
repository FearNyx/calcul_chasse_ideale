# AGENTS.md

## 1. Contexte du projet

Le projet est une application web d'aide à la composition
de flottes pour le jeu Célestus.

Son objectif est de déterminer des compositions de flotte
dont le profil de chasse se rapproche du profil idéal
renseigné par l'utilisateur.

La formule officielle du jeu permettant de calculer le
taux de cohérence est inconnue.

Ne jamais présenter une approximation mathématique comme
étant la formule officielle du jeu.

## 2. Contraintes techniques

- L'application doit fonctionner sur GitHub Pages.
- Tous les calculs doivent être effectués côté client.
- Aucun serveur applicatif ni base de données.
- Privilégier JavaScript natif, HTML et CSS.
- Ne pas introduire de framework sans justification.
- Ne pas introduire de dépendance externe sans validation.
- Maintenir la possibilité de tester le site avec Docker
  et Nginx en local.

## 3. Architecture

Le répertoire docs/ contient l'intégralité du site web.

- docs/index.html : interface simplifiée par défaut.
- docs/avance.html : interface avancée.
- docs/style.css : identité graphique commune.
- docs/solver.js : moteur de calcul mathématique.
- docs/catalogue.js : catalogue des vaisseaux.
- docs/simple.js : logique de l'interface simplifiée.
- docs/app.js : logique de l'interface avancée.
- tests.js : tests du moteur mathématique.
- tests-ui.js : tests des interfaces.
- compose.yaml : environnement de test local.

La logique mathématique doit rester indépendante
de l'interface graphique.

Les deux interfaces doivent utiliser le même moteur
de calcul afin d'éviter les divergences fonctionnelles.

## 4. Invariants mathématiques

- Le nombre de types de vaisseaux utilisés ne doit pas
  être arbitrairement limité à trois.
- Les quantités de vaisseaux sont des entiers positifs
  ou nuls.
- Une quantité négative représente une solution impossible.
- Les profils de chasse T1, T2 et T3 sont représentés
  par des proportions comprises entre 0 et 1, dont
  la somme est égale à 1.
- Dans le catalogue et le solveur, ces proportions sont encodées
  en points de base entiers entre 0 et 10000, de somme 10000.
- Le profil de chasse d'une flotte est calculé par
  moyenne pondérée des profils individuels, en fonction
  des quantités et des capacités de nef unitaires.
- La normalisation ne doit pas supprimer l'influence
  de la capacité de nef de chaque vaisseau.
- Deux compositions proportionnelles possèdent
  le même profil de chasse, mais pas nécessairement
  la même capacité totale de nef.
- Distinguer une solution exacte d'une approximation.
- Ne pas présenter une recherche heuristique comme
  une recherche exhaustive.

### 4.1. Optimisation entière

- Pour les vaisseaux admissibles, noter x_i leur quantité,
  c_i leur capacité unitaire strictement positive, p_ij leur
  profil et t_j le profil cible, dans la même unité.
- Minimiser C = somme_i(c_i * x_i), sous les contraintes
  somme_i(c_i * x_i * (p_ij - t_j)) = 0 pour chaque catégorie j.
  Deux contraintes de profil indépendantes suffisent, la troisième
  découlant de la normalisation.
- Imposer x_i entier non négatif et somme_i(x_i) >= 1.
- Le théorème de Carathéodory garantit une représentation continue
  avec au plus trois types, mais pas un optimum entier à trois types.
- Utiliser la recherche géométrique pour obtenir des solutions initiales
  et une borne supérieure, puis une recherche entière par séparation
  et évaluation (Branch and Bound), sans limite de types.
- Justifier mathématiquement les bornes et les règles d'élagage.
- Vérifier les solutions exactes par produits en croix avec BigInt.
- Distinguer la validité exacte d'une composition de la preuve de son
  optimalité globale. Une interruption de recherche ne constitue pas
  une preuve d'optimalité ni d'impossibilité.
- Le budget actuel de recherche est de 50000 nœuds par défaut ;
  documenter toute évolution et signaler les résultats non certifiés.

## 5. Règles métier

- Exclure les vaisseaux dépourvus de chasse.
- Permettre le filtrage par faction, type et châssis.
- Proposer plusieurs compositions lorsque cela est possible.
- Utiliser la capacité totale de nef comme indicateur
  de praticité d'une composition.
- Prendre en compte le nombre de types de vaisseaux
  distincts dans l'évaluation de la praticité.
- Minimiser en priorité la capacité totale de nef, et non la
  capacité unitaire maximale ou moyenne.
- Traiter le nombre de types distincts comme un critère secondaire.
  Privilégier les alternatives non dominées sans prétendre fournir
  un front de Pareto exhaustif tant que celui-ci n'est pas calculé.
- Supprimer uniquement les véritables doublons du catalogue ;
  conserver les vaisseaux distincts ayant des profils identiques.

La qualité mathématique et la praticité métier doivent
rester deux critères distincts.

## 6. Interface utilisateur

- Conserver l'identité graphique.
- Conserver deux onglets : Simple et Avancé.
- La page Simple est la page d'accueil.
- La page Avancé contient les paramètres, le diagramme
  ternaire et les explications mathématiques.
- Ne pas surcharger l'interface simplifiée.

## 7. Qualité et performance

- Privilégier une architecture durable.
- Éviter les duplications de logique métier.
- Utiliser des calculs exacts lorsque cela est possible.
- Justifier les approximations et heuristiques.
- Documenter les limites des algorithmes.
- Évaluer la complexité des algorithmes de recherche.
- Ne pas sacrifier la justesse mathématique pour obtenir
  une implémentation plus simple.

## 8. Tests et validation

Exécuter les tests suivants après toute modification
susceptible d'affecter le moteur ou l'interface :

    node tests.js
    node tests-ui.js

Pour tester localement le site :

    docker compose up --build

Vérifier notamment :

- Les compositions à un ou plusieurs types de vaisseaux.
- Les solutions mathématiquement impossibles.
- Les profils de chasse situés aux extrémités du triangle.
- Les filtres excluant tous les vaisseaux.
- Les erreurs de saisie.
- Les compositions proportionnellement équivalentes.
- Les optimums nécessitant quatre, cinq, six types ou davantage.
- La concordance avec une recherche exhaustive sur de petits problèmes.
- La distinction entre une solution exacte certifiée optimale et une
  solution exacte dont l'optimalité n'est pas démontrée.

Ajouter un test de non-régression pour chaque bug corrigé.

Ne jamais déclarer un test réussi sans l'avoir exécuté.

## 9. Autonomie de l'agent

L'agent peut :

- Corriger les bugs.
- Refactoriser les modules concernés par sa tâche.
- Ajouter des tests.
- Améliorer les algorithmes sans modifier leurs invariants.
- Mettre à jour la documentation technique.

L'agent doit demander une validation avant de :

- Modifier le modèle mathématique de référence.
- Introduire une nouvelle dépendance.
- Modifier l'architecture générale.
- Modifier les règles métier.
- Déployer l'application en production.

## 10. Communication

- Communiquer avec l'utilisateur en français.
- Expliciter les hypothèses mathématiques.
- Signaler les limites fonctionnelles et algorithmiques.
- Justifier les décisions d'architecture importantes.
- Ne pas masquer les échecs de tests.
