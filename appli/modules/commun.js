/* modules/commun.js : données de Polaris partagées par toutes les pages (chargement, import, calculs, actions). */

export const ETATS = { acquise: 'Acquise', cours: 'En cours', portee: 'À portée', verrou: 'Verrouillée' };
export const STATUTS_PROJET = { idee: 'Idée', en_cours: 'En cours', pause: 'En pause', termine: 'Terminé' };
export const STATUTS_CERTIF = { prevue: 'Prévue', en_cours: 'En cours', obtenue: 'Obtenue' };
export const OBJECTIFS = {
  decouvre: ['Je découvre', []],
  web: ['Développement web', ['web', 'design', 'donnees']],
  logiciel: ['Logiciel', ['logiciel', 'methodes', 'maths']],
  donnees: ['Données', ['donnees', 'ia', 'maths']],
  ia: ['Intelligence artificielle', ['ia', 'maths', 'donnees']],
  cyber: ['Cybersécurité', ['securite', 'systemes']],
  devops: ['DevOps', ['devops', 'systemes', 'methodes']],
};

export const E = { pret: null, ctx: null, comps: [], par: new Map(), suivants: new Map(), ressources: [], projets: [], certifs: [], notes: [], params: {}, domaines: [] };

const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export { aujourdhui };
export const dateFr = s => s ? new Date(s.slice(0, 10) + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
/** Seuls les liens web sont rendus cliquables */
export const url = u => /^https?:\/\//i.test(u ?? '') ? u : '';

async function toutLire(nom) {
  return E.ctx.donnees(nom).lister();
}

/** Charge les données. Au premier lancement (ou après une mise à jour), importe le contenu fourni. */
export async function charger(ctx) {
  E.ctx = ctx;
  raccourcis();
  E.params = await ctx.parametres.lire();
  await lireTables();
  if (navigator.onLine && (!E.comps.length || E.params.contenu_appli !== ctx.config.appli.version)) {
    for (const f of ['competences', 'projets', 'ressources']) {
      const r = await fetch(`appli/contenu/${f}.json`);
      if (!r.ok) throw new Error('Contenu introuvable : ' + f);
      await importer(await r.json());
    }
    await reglerParams({ contenu_appli: ctx.config.appli.version });
    await lireTables();
  }
  indexer();
}

async function lireTables() {
  [E.comps, E.projets, E.certifs, E.ressources, E.notes] = await Promise.all(['competences', 'projets', 'certifications', 'ressources', 'notes'].map(toutLire));
}

export function indexer() {
  E.domaines = E.params.domaines ?? [];
  const ordre = Object.fromEntries(E.domaines.map(d => [d.code, d.ordre]));
  E.comps.sort((a, b) => (ordre[a.domaine] - ordre[b.domaine]) || a.nom.localeCompare(b.nom, 'fr'));
  E.par = new Map(E.comps.map(c => [c.code, c]));
  E.suivants = new Map(E.comps.map(c => [c.code, []]));
  for (const c of E.comps) for (const p of c.prerequis) E.suivants.get(p)?.push(c.code);
}

export async function reglerParams(changements) {
  E.params = { ...E.params, ...changements };
  await E.ctx.parametres.ecrire(E.params);
}

/* ---------- Import ---------- */
/** Ajoute ou corrige le contenu sans toucher aux statuts, notes et projets personnels. */
export async function importer(fichier) {
  if (!navigator.onLine) throw new Error('L\'import demande une connexion.');
  const type = fichier?.polaris;
  if (!['competences', 'projets', 'ressources'].includes(type) || !Array.isArray(fichier[type])) throw new Error('Ce fichier n\'est pas un contenu Polaris.');
  const { sb, table } = E.ctx;
  const existants = await toutLire(type);
  const parCode = new Map(existants.filter(x => x.code).map(x => [x.code, x]));
  const maintenant = new Date().toISOString();
  const base = a => ({ id: a?.id ?? crypto.randomUUID(), cree_le: a?.cree_le ?? maintenant, maj_le: a?.maj_le ?? maintenant });
  const texte = (v, d = '') => typeof v === 'string' ? v : d;
  const liste = v => Array.isArray(v) ? v : [];
  let lignes = [], nouveaux = 0;

  if (type === 'competences') {
    const depart = new Set(existants.length ? [] : liste(fichier.depart));
    lignes = fichier.competences.filter(c => c.code && c.nom && c.domaine).map(c => {
      const a = parCode.get(c.code);
      if (!a) nouveaux++;
      return { ...base(a), code: c.code, domaine: c.domaine, nom: c.nom, description: texte(c.description), prerequis: liste(c.prerequis),
        etat: a?.etat ?? (depart.has(c.code) ? 'acquise' : 'non'),
        preuve: a ? a.preuve : depart.has(c.code) ? { type: 'declaree', libelle: 'Déclarée au départ', date: aujourdhui() } : null,
        visible: a?.visible ?? false };
    });
    if (liste(fichier.domaines).length) {
      const d = new Map((E.params.domaines ?? []).map(x => [x.code, x]));
      for (const x of fichier.domaines) d.set(x.code, x);
      await reglerParams({ domaines: [...d.values()] });
    }
  } else if (type === 'projets') {
    for (const p of fichier.projets.filter(p => p.code && p.nom)) {
      const a = parCode.get(p.code);
      if (a && !a.guide) continue;                       // tes projets ne sont jamais réécrits
      if (!a) nouveaux++;
      const faites = new Set(liste(a?.etapes).filter(e => e.fait).map(e => e.titre));
      lignes.push({ ...base(a), code: p.code, nom: p.nom, description: texte(p.description), niveau: p.niveau || 1, duree: texte(p.duree),
        prerequis: liste(p.prerequis), debloque: liste(p.debloque), etapes: liste(p.etapes).map(e => ({ ...e, fait: faites.has(e.titre) })),
        guide: !!p.guide, statut: a?.statut ?? p.statut ?? 'idee', github: a?.github ?? texte(p.github), site: a?.site ?? texte(p.site), visible: a?.visible ?? false });
    }
  } else {
    lignes = fichier.ressources.filter(r => r.code && r.nom && ['certification', 'cours'].includes(r.type)).map(r => {
      const a = parCode.get(r.code);
      if (!a) nouveaux++;
      return { ...base(a), code: r.code, type: r.type, nom: r.nom, organisme: texte(r.organisme), url: texte(r.url),
        competences: liste(r.competences), info: texte(r.info), verifie_le: r.verifie_le || null };
    });
  }
  if (lignes.length) {
    const { error } = await sb.from(table(type)).upsert(lignes, { onConflict: 'id' });
    if (error) throw error;
  }
  if (fichier.date && fichier.date > (E.params.contenu_date ?? '')) await reglerParams({ contenu_date: fichier.date });
  return { total: lignes.length, nouveaux };
}

/* ---------- Calculs ---------- */
export const domaine = code => E.domaines.find(d => d.code === code) ?? { code, nom: code, teinte: 190 };
export const domaineActif = code => {
  const d = domaine(code);
  return (!d.plus_tard || (E.params.domaines_actives ?? []).includes(code)) && !(E.params.domaines_caches ?? []).includes(code);
};
export function etat(c) {
  if (c.etat === 'acquise') return 'acquise';
  if (c.etat === 'cours') return 'cours';
  return c.prerequis.every(p => E.par.get(p)?.etat === 'acquise') ? 'portee' : 'verrou';
}
export function parcours(code, suivre) {
  const vus = new Set();
  const va = c => { for (const x of suivre(c) ?? []) if (!vus.has(x)) { vus.add(x); va(x); } };
  va(code);
  return vus;
}
export const avant = code => parcours(code, c => E.par.get(c)?.prerequis);
export const apres = code => parcours(code, c => E.suivants.get(c));
export const ressourcesDe = code => E.ressources.filter(r => r.competences.includes(code));
export const projetsDe = code => E.projets.filter(p => p.prerequis.includes(code) || p.debloque.includes(code));
export const certifsDe = code => E.certifs.filter(k => k.competences.includes(code));
export const notesDe = (type, id) => E.notes.filter(n => n.liens.some(l => l.type === type && l.id === id)).sort((a, b) => b.date.localeCompare(a.date));

/** Trois compétences à portée, classées par objectif, domaine récent, déblocages puis ressources. */
export function suggestions(n = 3) {
  const vises = OBJECTIFS[E.params.objectif]?.[1] ?? [];
  const recents = E.params.recents ?? [];
  const ignores = E.params.ignores ?? {};
  const limite = Date.now() - 14 * 864e5;
  return E.comps
    .filter(c => etat(c) === 'portee' && domaineActif(c.domaine) && !(ignores[c.code] && Date.parse(ignores[c.code]) > limite))
    .map(c => {
      const debloque = apres(c.code).size;
      const objectif = vises.includes(c.domaine);
      const rang = recents.indexOf(c.domaine);
      const projet = E.projets.some(p => p.statut !== 'termine' && p.debloque.includes(c.code));
      const certif = E.ressources.some(r => r.type === 'certification' && r.competences.includes(c.code));
      const score = (objectif ? 10000 : 0) + (rang >= 0 ? (5 - rang) * 100 : 0) + debloque * 40 + (projet ? 30 : 0) + (certif ? 30 : 0);
      const raisons = [];
      if (objectif) raisons.push('dans ton objectif');
      if (rang >= 0) raisons.push('domaine travaillé récemment');
      if (debloque) raisons.push(`débloque ${debloque} compétence${debloque > 1 ? 's' : ''}`);
      if (projet) raisons.push('un projet guidé existe');
      if (certif) raisons.push('certification gratuite');
      return { c, score, raison: raisons.slice(0, 2).join(' · ') || 'prérequis acquis' };
    })
    .sort((a, b) => b.score - a.score || a.c.nom.localeCompare(b.c.nom, 'fr'))
    // pas deux suggestions du même domaine tant que d'autres domaines existent
    .reduce((t, s) => { (t.pris.has(s.c.domaine) ? t.reste : t.choix).push(s); t.pris.add(s.c.domaine); return t; }, { pris: new Set(), choix: [], reste: [] })
    .choix.slice(0, n);
}

/* ---------- Actions ---------- */
export async function modifier(nom, ligne, changements) {
  const t = { competences: 'comps', projets: 'projets', certifications: 'certifs', ressources: 'ressources', notes: 'notes' }[nom];
  const maj_le = new Date().toISOString();
  await E.ctx.donnees(nom).modifier(ligne.id, changements);
  Object.assign(ligne, changements, { maj_le });
  if (!E[t].includes(ligne)) E[t] = E[t].map(x => x.id === ligne.id ? ligne : x);
}
export async function ajouter(nom, ligne) {
  const t = { competences: 'comps', projets: 'projets', certifications: 'certifs', notes: 'notes' }[nom];
  const r = await E.ctx.donnees(nom).ajouter(ligne);
  E[t].push(r.ligne);
  return r.ligne;
}
export async function supprimer(nom, ligne) {
  const t = { projets: 'projets', certifications: 'certifs', notes: 'notes' }[nom];
  await E.ctx.donnees(nom).supprimer(ligne.id);
  E[t] = E[t].filter(x => x.id !== ligne.id);
}

export async function changerEtat(c, nouvel, preuve = null) {
  await modifier('competences', c, { etat: nouvel, preuve: nouvel === 'acquise' ? (preuve ?? { type: 'declaree', libelle: 'Déclarée', date: aujourdhui() }) : null });
  if (nouvel !== 'non') await reglerParams({ recents: [c.domaine, ...(E.params.recents ?? []).filter(d => d !== c.domaine)].slice(0, 3) });
  E.ctx.usage.action();
}

export function fenetre(titre, corps, pied = '') {
  const d = document.createElement('dialog');
  d.className = 'fenetre';
  d.innerHTML = `<header><h3>${E.ctx.echapper(titre)}</h3><button type="button" class="btn discret icone-seule" data-fermer aria-label="Fermer">${E.ctx.icone('x')}</button></header>
    <div class="corps-fenetre">${corps}</div>${pied ? `<footer>${pied}</footer>` : ''}`;
  d.addEventListener('close', () => d.remove());
  document.body.appendChild(d);
  window.ds.fenetre.ouvrir(d);
  return d;
}

export function confirmer(titre, texte, oui = 'Supprimer') {
  return new Promise(res => {
    const d = fenetre(titre, `<p>${E.ctx.echapper(texte)}</p>`, `<button type="button" class="btn discret" data-fermer>Annuler</button><button type="button" class="btn danger" id="cf-oui">${E.ctx.echapper(oui)}</button>`);
    let ok = false;
    d.querySelector('#cf-oui').onclick = () => { ok = true; window.ds.fenetre.fermer(d); };
    d.addEventListener('close', () => res(ok));
  });
}

/** Après un projet terminé ou une certification obtenue : propose de valider les compétences liées. */
export function proposerValidation(codes, preuve, apresValidation) {
  const reste = codes.map(c => E.par.get(c)).filter(c => c && c.etat !== 'acquise');
  if (!reste.length) return;
  const d = fenetre('Valider des compétences ?', `<p>Coche ce que tu maîtrises maintenant.</p>${reste.map(c =>
    `<label class="choix"><input type="checkbox" value="${c.code}" checked><span>${E.ctx.echapper(c.nom)}</span></label>`).join('')}`,
    '<button type="button" class="btn discret" data-fermer>Pas maintenant</button><button type="button" class="btn" id="pv-ok">Valider</button>');
  d.querySelector('#pv-ok').onclick = async () => {
    try {
      for (const i of d.querySelectorAll('input:checked')) await changerEtat(E.par.get(i.value), 'acquise', { ...preuve, date: aujourdhui() });
      window.ds.fenetre.fermer(d);
      window.ds.toast('Compétences validées');
      apresValidation?.();
    } catch (e) { erreur(e); }
  };
}

export const erreur = e => { console.error(e); window.ds.toast('Erreur : ' + (e?.message ?? e), { type: 'ko' }); };

/* ---------- Raccourcis clavier (PC) ---------- */
let poses = false;
function raccourcis() {
  if (poses) return;
  poses = true;
  addEventListener('keydown', e => {
    if (document.body.classList.contains('public') || !document.body.classList.contains('app')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); aller('arbre', 'chercher'); }
    else if (e.altKey && e.code === 'KeyN') { e.preventDefault(); aller('journal', 'nouvelle'); }
  });
}
function aller(page, action) {
  if (location.hash.slice(1).split('?')[0] === page) dispatchEvent(new CustomEvent('polaris:' + action));
  else location.hash = page + '?' + action + '=1';
}
