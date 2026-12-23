/* config.js : identité et réglages de Polaris. */
const CONFIG = {

  // ---------- L'appli ----------
  appli: {
    id: 'polaris',
    nom: 'Polaris',
    nomCourt: 'Polaris',
    description: 'Mes compétences, projets et certifications en informatique.',
    version: '1.0.0',
  },

  // ---------- Identité (voir le catalogue du design system) ----------
  identite: {
    dominante: '#22d3ee',
    texteSurDominante: '#04222b',
    secondaire: null,
    teinte: 3,
    policeTitre: { nom: 'Sora', fichier: 'appli/polices/sora.woff2', graisse: 700 },
    policeTexte: null,
    arrondi: 'doux',
    theme: 'auto',
    onglets: 'icones',
    fondIcone: '#0e3a55',
  },

  // ---------- Supabase (projet commun à toutes les applis) ----------
  // L'URL et la clé « publishable » ne sont pas secrètes : la sécurité vient des règles RLS.
  supabase: {
    url: 'https://ioqsilclgezhabnxehkv.supabase.co',
    cle: 'sb_publishable_FhOxLNq9Xd1PnvTRbB3qGA_RXOK39Ip',
    vapid: 'BFz4YtOSvcJEEgqOuLftmGStWAFB7Mu3FZrqro4wlCwYLz4oEpjX5rBvvWUjAqdLF01yOEbkBoaFrdXNB20iFVw',
  },

  // ---------- Pages ----------
  // Chaque page est un fichier de appli/pages/. 4 pages maximum dans les onglets du téléphone
  // (Réglages est ajouté automatiquement en dernier ; au-delà, un onglet « Plus » regroupe le reste).
  // Icônes : noms Lucide disponibles dans socle/ds/1.0/icones.svg (voir le catalogue).
  pages: [
    { id: 'arbre', titre: 'Arbre', icone: 'sparkles', fichier: 'arbre.js' },
    { id: 'projets', titre: 'Projets', icone: 'layout-grid', fichier: 'projets.js' },
    { id: 'certifs', titre: 'Certifs', icone: 'graduation-cap', fichier: 'certifs.js' },
    { id: 'journal', titre: 'Journal', icone: 'notebook-pen', fichier: 'journal.js' },
    { id: 'vitrine', titre: 'Vitrine', fichier: 'vitrine.js', public: true },
  ],

  // Bloc à ajouter en haut de la page Réglages (facultatif) : fichier de appli/pages/ qui exporte reglages(el, ctx)
  blocReglages: 'reglages-polaris.js',

  // ---------- Modules : true = activé ----------
  modules: {
    horsLigne: true,    // l'appli s'ouvre sans réseau, les changements partent au retour du réseau
    push: false,        // notifications (rappels ci-dessous) : demande la fonction « push » déployée une fois
    quoiDeNeuf: true,   // fenêtre affichée une fois après chaque nouvelle version (textes dans nouveautes.js)
    export: true,       // export JSON / CSV dans Réglages
    stats: true,        // stats d'usage (ouvertures, temps passé, actions) pour le Hub et le Wrapped
  },

  // ---------- Données ----------
  // Tables de l'appli SANS le préfixe : utilisées par l'export et le mode hors ligne.
  tables: ['competences', 'projets', 'images', 'certifications', 'ressources', 'notes', 'parametres'],
  // Modules et contenus à garder pour le hors ligne
  fichiersHorsLigne: ['appli/modules/commun.js', 'appli/modules/fiche.js', 'appli/modules/ciel.js',
    'appli/contenu/competences.json', 'appli/contenu/projets.json', 'appli/contenu/ressources.json'],

  // ---------- Rappels (si modules.push) ----------
  // Proposés dans Réglages, où chacun peut être activé et son heure changée.
  // jours : 1 = lundi … 7 = dimanche. Les heures sont arrondies au quart d'heure.
  // du / au (facultatifs, AAAA-MM-JJ) : période d'envoi. Une page peut aussi la régler avec ctx.rappels.periode(du, au)
  // et éviter un rappel inutile avec ctx.rappels.fait(id) (socle 1.1).
  rappels: [],
};

self.CONFIG = CONFIG;   // lu aussi par le service worker
