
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

## 5. Règles métier

- Exclure les vaisseaux dépourvus de chasse.
- Permettre le filtrage par faction, type et châssis.
- Proposer plusieurs compositions lorsque cela est possible.
- Utiliser la capacité totale de nef comme indicateur
  de praticité d'une composition.
- Prendre en compte le nombre de types de vaisseaux
  distincts dans l'évaluation de la praticité.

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
