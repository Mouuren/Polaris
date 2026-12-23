# Polaris

Mes compétences, mes projets et mes certifications en informatique, avec une vitrine publique.
PWA sur iPhone et site sur PC, synchronisés par Supabase, hébergée sur GitHub Pages, 0 €.

## Mise en ligne (une seule fois)

1. **Dépôt** : sur GitHub, créer un dépôt public nommé `Polaris` (avec la majuscule, l'adresse en dépend).
   Y mettre tout le contenu du dossier `Polaris/` du zip, y compris `.nojekyll` et `.gitattributes`, puis commit et push.
2. **Tables** : Supabase (le même projet que les autres applis) → SQL Editor → coller tout `appli/schema.sql` → Run.
   Ne pas relancer `commun.sql`, et la fonction `push` n'est pas utilisée.
3. **GitHub Pages** : dépôt → Settings → Pages → Deploy from a branch → `main`, dossier `/ (root)`.
4. **Premier lancement** : ouvrir https://mouuren.github.io/Polaris/ et se connecter avec le compte habituel.
   Les compétences, projets et certifications s'importent tout seuls (il faut du réseau).
5. **iPhone** : ouvrir l'adresse dans Safari → Partager → Sur l'écran d'accueil.

## Vitrine

Adresse : https://mouuren.github.io/Polaris/#vitrine (sans compte pour les visiteurs).

- Elle est hors ligne tant que « Vitrine en ligne » n'est pas coché dans Réglages.
- Seuls les éléments marqués « Visible dans la vitrine » sont publiés.
- L'e-mail s'affiche après « Me contacter ». Cela freine le spam sans l'empêcher totalement.

## Utilisation

- PC : molette pour zoomer, glisser pour tourner, clic pour la fiche, `Ctrl+K` pour chercher, `Alt+N` pour une note.
- « Chercher des nouveautés » (page Certifs) copie une demande à coller dans Claude ; le fichier reçu s'ajoute avec « Importer ».
- L'import n'efface jamais les statuts, les notes ni les projets.

## Fichiers

Tout ce qui est propre à Polaris est dans `appli/`. `socle/`, `outils/`, `index.html` et `sw.js` viennent de modele-appli, sans modification.

- `appli/contenu/` : compétences, projets guidés, certifications et cours (JSON)
- `appli/modules/` : données, rendu de l'arbre, fiche
- `appli/pages/` : arbre, projets, certifications, journal, réglages, vitrine

## Nouvelle version

Monter `version` dans `appli/config.js`, ajouter le texte dans `appli/nouveautes.js`, commit, push.
