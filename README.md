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
- Indiquer T1, T2 et T3, dont la somme doit être 100,00 %. Le catalogue reste en points de base ; la saisie et le calcul des cibles acceptent jusqu’à 2 décimales de pourcentage (pas de 0,01 point).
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

Les profils du catalogue restent des entiers de somme 10000. La cible spéciale `[3333,3333,3333]` désigne exclusivement le rapport exact 1:1:1, et non une somme de 9999 points. `validTarget` reconnaît cette exception ; `validProfile` reste strict pour le catalogue. Le moteur multiplie les profils par 3 et utilise la cible `[10000,10000,10000]` dans les contraintes géométriques et entières. Le contrôle final exige `3 × contribution_j = capacité_totale × 10000` avec BigInt. Aucune tolérance ni modification des capacités, de l’objectif ou du budget de 50000 nœuds n’est introduite. Les autres cibles utilisent les points de base (somme 10000), ou une échelle entière de somme 100000 pour trois décimales en mode avancé. Les tiers sont arrondis uniquement pour l’affichage.

### Rechercher à partir des bonus finaux

Les deux pages proposent un volet « Rechercher par bonus finaux ». Renseigner les valeurs finales de structure, ciblage et attaque (100 % désigne la valeur de base), le remplissage et la cohérence, puis cliquer sur « Calculer la chasse et rechercher ». En mode avancé, le remplissage et la cohérence sont ceux du panneau « Bonus de combat » et les filtres de vaisseaux restent appliqués. La cible calculée est reportée dans les champs T1/T2/T3 et la recherche habituelle est lancée. Les liens entre pages transmettent cette cible ; ils ne transmettent pas les paramètres de bonus.

L'inversion utilise exclusivement le modèle de bonus déjà présent dans l'application. Elle ne calcule pas la cohérence du jeu, qui reste saisie manuellement. Pour les proportions `p = (T1,T2,T3)`, le budget `B = 25 × (remplissage/100) × (1 + cohérence/100)` et les valeurs finales `F = (structure,ciblage,attaque)`, le modèle est :

```text
F = (100,100,100) + B × M × p
M = [[2,-1,0], [0,2,-1], [-1,0,2]]
M⁻¹ = [[4,2,1], [1,4,2], [2,1,4]] / 7
p = M⁻¹ × (F - (100,100,100)) / B
```

La matrice est inversible (déterminant 7). Pour un remplissage nul, les bonus valent tous 100 % indépendamment du profil : aucune cible unique ne peut être déduite. Pour un budget strictement positif, les bonus doivent totaliser `300 + B` et les proportions inversées doivent être comprises entre 0 et 1, de somme 1. Les entrées incompatibles sont rejetées sans remplacer la cible précédente.

L'inversion coûte un nombre constant d'opérations et utilise des nombres décimaux JavaScript, avec une tolérance numérique de `10⁻¹⁰` sur les proportions pour les erreurs d'arrondi machine. Le profil équilibré reste l'exception exacte 1:1:1. Les autres profils sont arrondis par la méthode des plus grands restes : 2 décimales par défaut, ou de 0 à 3 décimales au choix en mode avancé. La somme des proportions reste exactement 100 %. Si cette conversion arrondit le profil, l'interface le signale et affiche les bonus réellement visés. Les compositions sont exactes pour la cible ainsi obtenue, pas nécessairement pour les bonus initialement saisis. Cette conversion n'introduit aucune tolérance dans la vérification BigInt du solveur ni dans sa preuve d'optimalité. Le budget de recherche reste de 50000 nœuds.

### Précision des cibles

Le mode Simplifié utilise deux décimales de pourcentage. Le mode Avancé propose un sélecteur d’arrondi de la chasse calculée par inversion des bonus : 0, 1, 2 (par défaut) ou 3 décimales. Le choix s’applique au clic sur « Calculer la chasse et rechercher ». La saisie directe avancée et le complément T3 acceptent jusqu’à trois décimales. L’arrondi ne change pas les données du catalogue. Le profil équilibré 1:1:1 conserve son traitement exact quel que soit le choix.

`targetFromPercent` valide et convertit la saisie ; `targetPercent` la restitue. Les cibles à trois décimales utilisent des entiers de somme 100000 ; les profils du catalogue restent en points de base de somme 10000. Le moteur utilise `10 × profil_i - cible` dans les contraintes et vérifie exactement `10 × contribution_j = capacité_totale × cible_j` avec BigInt. Les cibles représentables au centième sont compactées au format historique. L’affichage du diagramme et les liens conservent les trois décimales. Une cible à trois décimales ouverte dans le mode Simplifié reste visible et affiche une erreur demandant d’utiliser le mode Avancé ; elle n’est pas arrondie silencieusement.

Une précision plus grande peut accroître les quantités nécessaires et le temps de recherche. Le budget reste de 50000 nœuds, avec signalement des optimums non certifiés.
