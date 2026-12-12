# Chasse idéale — Solveur de flotte

Application statique en HTML, CSS et JavaScript, sans dépendance, backend, CDN ni appel réseau. Les données de 58 vaisseaux avec chasse sont extraites de l'onglet « Copie de data » du tableur fourni (11/12/2026). Le catalogue est embarqué localement dans `docs/catalogue.js`.

## Identité graphique

La présentation s’inspire des [Calculateurs Célestus de Gagn-Associates](https://gagnassociates.github.io/celestus/?option=batiments) : barre de navigation claire, menu latéral noir, panneaux bleus et contrôles compacts. Le CSS, le SVG et le HTML du solveur sont personnalisés ; aucun code ni actif de ce site de référence n’est distribué.

## Organisation

- `docs/` : uniquement le site statique, publié sur GitHub Pages et servi par Nginx.
- `Dockerfile`, `compose.yaml`, `nginx.conf` : environnement local.
- `tests.js`, `tests-ui.js` : tests, hors de la racine web.

## Tester localement avec Docker (Nginx)

Docker et le plugin Docker Compose doivent être installés. Depuis la racine du dossier décompressé :

```bash
docker compose up --build -d
```

Ouvrir http://localhost:8080/ (page simplifiée) ou http://localhost:8080/avance.html (page avancée).

Le site est servi par Nginx sur l'interface de boucle locale uniquement. Le dossier `docs/` est monté en lecture seule dans le conteneur : les modifications apportées aux fichiers HTML, CSS et JavaScript sur l'hôte sont visibles à l'actualisation de la page, sans reconstruction. Le cache Nginx est désactivé pour ce test local.

Pour utiliser un autre port :

```bash
PORT=8081 docker compose up --build -d
```

Pour arrêter le serveur :

```bash
docker compose down
```

Le Dockerfile permet également de construire une image autonome (sans montage) :

```bash
docker build -t chasse-ideale .
docker run --rm -p 127.0.0.1:8080:80 chasse-ideale
```

Le déploiement GitHub Pages demeure indépendant de Docker.

## Déploiement GitHub Pages

1. Créer un dépôt GitHub et mettre le contenu de cette archive à la racine du dépôt, en conservant le dossier `docs/`.
2. Dans Settings → Pages, sélectionner « Deploy from a branch », puis la branche principale et le dossier `/docs`.
3. Ouvrir l'URL GitHub Pages indiquée. Aucun build, npm install ni serveur de calcul n'est nécessaire.

Tous les chemins sont relatifs : compatible avec les pages de projet hébergées sous /nom-du-depot/. Le fichier `docs/index.html` peut aussi être ouvert directement hors ligne.

## Utilisation

Deux pages sont accessibles depuis les deux onglets du menu latéral :

- **Simplifié** (`docs/index.html`, page d’accueil) : saisir les trois proportions et consulter le tableau paginé des solutions, classées par capacité totale de nef, sur l’ensemble du catalogue.
- **Avancé** (`docs/avance.html`) : filtres, diagramme ternaire, bonus de combat, tris, assemblage, export et explications mathématiques.

La composition cible valide est transmise dans les liens entre les deux pages. Les filtres restent propres à la page avancée.

- La cible par défaut est l’équilibre exact **1:1:1**, affiché `33,33 / 33,33 / 33,33`. Cette seule exception représente trois tiers exacts, sans arrondi dans le moteur. Elle permet notamment de retrouver **2 Ition + 7 Rorkh**. Le bouton de complément T3 préserve ce cas.
- Indiquer T1, T2 et T3, dont la somme doit être 100,00 %. Le solveur utilise des profils et cibles exacts à 0,01 point de pourcentage près.
- Filtrer le catalogue par faction, type, châssis, profil T1/T2/T3 et capacité maximale.
- Les solutions exactes sont recalculées automatiquement ; le tri par défaut minimise la capacité totale de nef. Les tris alternatifs ordonnent les solutions trouvées par quantité totale ou diversité.
- Ajouter plusieurs solutions à l'assemblage, régler leurs multiplicateurs, exporter la flotte en CSV ou la copier.
- Le calcul des bonus utilise le remplissage et la cohérence saisis manuellement. La formule réelle de cohérence est inconnue.

## Modèle mathématique

Le profil global est la moyenne des profils individuels pondérée par le produit du nombre de vaisseaux et de leur capacité. Puisque les trois proportions totalisent 100 %, l'espace est bidimensionnel. Chaque cible atteignable avec des coefficients réels admet un support d'au plus trois profils (Carathéodory).

Le moteur géométrique énumère les sommets, segments et triangles du catalogue filtré pour fournir des compositions réalisables exactes et une borne supérieure initiale. Il utilise ensuite une optimisation linéaire entière par séparation et évaluation (branch-and-bound), sans limite de nombre de types. L'objectif est de minimiser la somme des capacités unitaires multipliées par leurs quantités.

Chaque branche fixe une quantité entière. Les bornes éliminent les branches dont la capacité dépasse la meilleure solution connue, dont les résidus ne peuvent être compensés par l'enveloppe convexe des profils restants et leur budget de capacité, ou dont les résidus violent une condition de divisibilité. Toutes les contraintes et bornes sont vérifiées avec BigInt.

La limite par défaut de 50 000 nœuds évite une recherche indéfinie dans le navigateur. Lorsque la recherche se termine, le minimum global de capacité est démontré ; sinon, les compositions renvoyées restent exactes mais leur optimalité n'est pas certifiée. Les solutions alternatives ne sont pas exhaustives et ne constituent pas un front de Pareto complet. Le filtre géométrique détecte les cibles inaccessibles. Les tris alternatifs classent uniquement les solutions trouvées.

## Modifier le catalogue

`docs/catalogue.js` expose CATALOGUE : identifiant unique, nom, faction, type, châssis, capacité entière strictement positive, profil [T1,T2,T3] en points de base (10000 = 100 %). La somme des profils doit être 10000. Ne pas inclure les vaisseaux sans chasse.

## Tests

`node tests.js` (Node.js moderne) : vérifie les cas à un, deux et trois profils, les cibles impossibles, les tris, l'assemblage et le catalogue complet. Aucun module externe.

`node tests-ui.js` vérifie les deux onglets, les résultats simplifiés, la pagination, la validation des proportions et le transfert de la cible entre les pages.

### Exception de cible équilibrée

Les profils du catalogue restent des entiers de somme 10000. La cible spéciale `[3333,3333,3333]` désigne exclusivement le rapport exact 1:1:1, et non une somme de 9999 points. `validTarget` reconnaît cette exception ; `validProfile` reste strict pour le catalogue. Le moteur multiplie les profils par 3 et utilise la cible `[10000,10000,10000]` dans les contraintes géométriques et entières. Le contrôle final exige `3 × contribution_j = capacité_totale × 10000` avec BigInt. Aucune tolérance ni modification des capacités, de l’objectif ou du budget de 50000 nœuds n’est introduite. Les autres cibles restent limitées aux points de base. Les tiers sont arrondis uniquement pour l’affichage.
