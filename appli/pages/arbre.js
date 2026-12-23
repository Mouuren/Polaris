import { E, charger, etat, domaine, domaineActif, suggestions, reglerParams, changerEtat, erreur, ETATS, OBJECTIFS } from '../modules/commun.js';
import { creerCiel } from '../modules/ciel.js';
import { ficheCompetence } from '../modules/fiche.js';

let ciel = null, el = null, vue = 'ciel', filtre = 'tout', choisi = null, ecoute = null;

export async function afficher(zone, ctx) {
  el = zone;
  await charger(ctx);
  document.body.classList.add('vue-arbre');
  const { icone } = ctx;
  const memo = E.params.domaine_vu;
  filtre = memo && (memo === 'tout' || domaineActif(memo)) ? memo : 'tout';
  choisi = null; vue = 'ciel';
  ctx.entete.innerHTML = `
    <div class="segments" role="group" aria-label="Affichage">
      <button type="button" data-vue="ciel" aria-pressed="true">${icone('sparkles', 'petite')} Ciel</button>
      <button type="button" data-vue="liste" aria-pressed="false">${icone('list', 'petite')} Liste</button>
    </div>`;
  el.innerHTML = `
    <div class="puces-domaines" id="a-domaines" role="group" aria-label="Domaines"></div>
    <div class="atelier">
      <div class="scene">
        <div class="ciel-zone" id="a-ciel">
          <canvas id="a-canvas" aria-label="Arbre des compétences. La vue Liste donne le même contenu au clavier."></canvas>
          <div class="outils-ciel">
            <button type="button" class="btn secondaire icone-seule" data-zoom="1.3" aria-label="Zoomer">${icone('plus')}</button>
            <button type="button" class="btn secondaire icone-seule" data-zoom="0.77" aria-label="Dézoomer">${icone('minus')}</button>
            <button type="button" class="btn secondaire icone-seule" id="a-centre" aria-label="Recentrer">${icone('target')}</button>
          </div>
          <p class="legende-ciel" id="a-compte"></p>
        </div>
        <div id="a-liste" hidden>
          <label class="champ"><span>Chercher une compétence</span><input type="search" id="a-filtre" autocomplete="off"></label>
          <div id="a-resultats"></div>
        </div>
      </div>
      <aside class="panneau" id="a-panneau" aria-live="polite"></aside>
    </div>`;
  const $ = s => el.querySelector(s);
  ciel = creerCiel($('#a-canvas'), { auChoix: choisir });
  window.polarisCiel = ciel;
  puces(); dessinerCiel(); panneau();

  ctx.entete.onclick = e => { const b = e.target.closest('[data-vue]'); if (b) changerVue(b.dataset.vue); };
  $('#a-domaines').onclick = async e => {
    const b = e.target.closest('[data-dom]');
    if (!b) return;
    filtre = b.dataset.dom; choisi = null;
    puces(); dessinerCiel(); panneau(); listeHTML();
    reglerParams({ domaine_vu: filtre }).catch(erreur);
  };
  $('.outils-ciel').onclick = e => {
    const b = e.target.closest('button');
    if (b?.dataset.zoom) ciel.zoomer(+b.dataset.zoom);
    else if (b) { choisir(null); ciel.recentrer(); }
  };
  $('#a-filtre').oninput = listeHTML;
  $('#a-resultats').onclick = e => { const b = e.target.closest('[data-comp]'); if (b) ouvrirDepuisListe(b.dataset.comp); };

  const chercher = () => chercheRapide();
  addEventListener('polaris:chercher', chercher);
  ecoute = chercher;
  if (ctx.lien.get('chercher')) chercher();
  if (ctx.lien.get('comp')) choisir(ctx.lien.get('comp'), true);
}

export function quitter() {
  ciel?.detruire(); ciel = null;
  removeEventListener('polaris:chercher', ecoute);
  document.body.classList.remove('vue-arbre');
  document.querySelectorAll('dialog.fiche-mobile').forEach(d => d.remove());
}

function visibles() {
  return E.comps.filter(c => filtre === 'tout'
    ? domaineActif(c.domaine) || (domaine(c.domaine).plus_tard && !(E.params.domaines_caches ?? []).includes(c.domaine))
    : c.domaine === filtre);
}

function puces() {
  const acquis = d => E.comps.filter(c => c.domaine === d && c.etat === 'acquise').length;
  const total = d => E.comps.filter(c => c.domaine === d).length;
  const liste = E.domaines.filter(d => !(E.params.domaines_caches ?? []).includes(d.code)).sort((a, b) => a.ordre - b.ordre);
  el.querySelector('#a-domaines').innerHTML = `<button type="button" class="tag" data-dom="tout" aria-pressed="${filtre === 'tout'}">Tout</button>` +
    liste.map(d => `<button type="button" class="tag ${domaineActif(d.code) ? '' : 'plus-tard'}" data-dom="${d.code}" aria-pressed="${filtre === d.code}">
      <span class="point-domaine" style="--t:${d.teinte}"></span>${E.ctx.echapper(d.nom)} <small>${domaineActif(d.code) ? acquis(d.code) + '/' + total(d.code) : 'plus tard'}</small></button>`).join('');
}

function dessinerCiel() {
  const liste = visibles();
  ciel.definir(liste.map(c => ({ code: c.code, nom: c.nom, domaine: c.domaine, prerequis: c.prerequis, etat: etat(c),
    teinte: domaine(c.domaine).teinte, plusTard: !domaineActif(c.domaine) })),
    { vue: filtre === 'tout' ? 'tout' : 'domaine', titres: Object.fromEntries(E.domaines.map(d => [d.code, d.nom])) });
  ciel.suggerer(suggestions().map(s => s.c.code));
  const n = liste.filter(c => c.etat === 'acquise').length;
  el.querySelector('#a-compte').textContent = `${n} acquise${n > 1 ? 's' : ''} sur ${liste.length}`;
}

function changerVue(v) {
  vue = v;
  E.ctx.entete.querySelectorAll('[data-vue]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vue === v));
  el.querySelector('#a-ciel').hidden = v !== 'ciel';
  el.querySelector('#a-liste').hidden = v !== 'liste';
  if (v === 'liste') listeHTML();
}

const sansAccent = s => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function listeHTML() {
  if (vue !== 'liste') return;
  const q = sansAccent(el.querySelector('#a-filtre').value.trim());
  const liste = (q ? E.comps : visibles()).filter(c => !q || sansAccent(c.nom + ' ' + domaine(c.domaine).nom).includes(q));
  const groupes = Map.groupBy ? Map.groupBy(liste, c => c.domaine) : liste.reduce((m, c) => m.set(c.domaine, [...(m.get(c.domaine) ?? []), c]), new Map());
  el.querySelector('#a-resultats').innerHTML = [...groupes].map(([d, cs]) => `
    <h2 class="titre-bloc">${E.ctx.echapper(domaine(d).nom)}</h2>
    <ul class="liste">${cs.map(c => `<li class="cliquable" data-comp="${c.code}"><button type="button" class="ligne-comp" data-comp="${c.code}">
      <span class="point-etat ${etat(c)}" style="--t:${domaine(d).teinte}"></span><span>${E.ctx.echapper(c.nom)}</span><small>${ETATS[etat(c)]}</small></button></li>`).join('')}</ul>`).join('')
    || '<p class="doux">Aucune compétence trouvée.</p>';
}

function ouvrirDepuisListe(code) { choisir(code, true); }

/** Sélectionne une compétence : fiche dans le panneau (PC) ou en fenêtre (téléphone) */
function choisir(code, voler = false) {
  choisi = code;
  if (code && voler) {
    const c = E.par.get(code);
    if (!visibles().includes(c)) { filtre = c.domaine; puces(); dessinerCiel(); }
    ciel.selectionner(code);
  }
  if (!code) ciel.selectionner(null);
  if (code && matchMedia('(max-width: 899px)').matches) return ficheMobile(code);
  panneau();
}

function apresChangement(code, nouvel) {
  dessinerCiel(); puces(); listeHTML();
  if (nouvel === 'acquise') ciel.celebrer(code);
}

function ficheMobile(code) {
  let d = document.querySelector('dialog.fiche-mobile');
  if (!d) {
    d = document.createElement('dialog');
    d.className = 'fenetre fiche-mobile';
    d.innerHTML = `<header><span></span><button type="button" class="btn discret icone-seule" data-fermer aria-label="Fermer">${E.ctx.icone('x')}</button></header><div></div>`;
    d.addEventListener('close', () => { d.remove(); choisi = null; ciel?.selectionner(null); panneau(); });
    d.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) d.close(); });
    document.body.appendChild(d);
    window.ds.fenetre.ouvrir(d);
  }
  ficheCompetence(d.lastElementChild, code, { auChoix: c => choisir(c, true), apresChangement });
}

function panneau() {
  const p = el.querySelector('#a-panneau');
  const { echapper: h, icone } = E.ctx;
  if (choisi && matchMedia('(min-width: 900px)').matches) {
    p.innerHTML = `<button type="button" class="btn discret retour">${icone('arrow-left', 'petite')} Suggestions</button><div></div>`;
    p.firstElementChild.onclick = () => choisir(null);
    p.scrollTop = 0;
    return ficheCompetence(p.lastElementChild, choisi, { auChoix: c => choisir(c, true), apresChangement });
  }
  const s = suggestions();
  const enCours = E.comps.filter(c => c.etat === 'cours');
  p.onclick = null;
  p.innerHTML = `
    <h2>La suite logique</h2>
    <label class="champ"><span>Mon objectif</span><select id="a-objectif"></select></label>
    ${s.map(x => `<article class="carte suggestion">
        <header><span class="point-domaine" style="--t:${domaine(x.c.domaine).teinte}"></span><div><strong>${h(x.c.nom)}</strong><small>${h(domaine(x.c.domaine).nom)}</small></div></header>
        <p class="doux">${h(x.raison)}</p>
        <div class="rangee-boutons">
          <button type="button" class="btn" data-commencer="${x.c.code}">Commencer</button>
          <button type="button" class="btn discret" data-voir="${x.c.code}">Voir</button>
          <button type="button" class="btn discret" data-ignorer="${x.c.code}">Pas maintenant</button>
        </div></article>`).join('') || '<p class="doux">Rien à proposer pour le moment.</p>'}
    ${enCours.length ? `<h2 class="titre-bloc">En cours</h2><div class="tags">${enCours.map(c => `<button type="button" class="tag info" data-voir="${c.code}">${h(c.nom)}</button>`).join('')}</div>` : ''}
    <p class="legende solo-pc">Molette : zoom · glisser : tourner · clic : fiche · Ctrl+K : chercher</p>`;
  const sel = p.querySelector('#a-objectif');
  sel.innerHTML = Object.entries(OBJECTIFS).map(([k, [nom]]) => `<option value="${k}" ${(E.params.objectif ?? 'decouvre') === k ? 'selected' : ''}>${nom}</option>`).join('');
  sel.onchange = async () => { try { await reglerParams({ objectif: sel.value }); dessinerCiel(); panneau(); } catch (e) { erreur(e); } };
  p.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.voir) return choisir(b.dataset.voir, true);
      if (b.dataset.commencer) {
        const c = E.par.get(b.dataset.commencer);
        await changerEtat(c, 'cours');
        dessinerCiel(); puces();
        choisir(c.code, true);
      }
      if (b.dataset.ignorer) {
        await reglerParams({ ignores: { ...(E.params.ignores ?? {}), [b.dataset.ignorer]: new Date().toISOString() } });
        dessinerCiel(); panneau();
      }
    } catch (err) { erreur(err); }
  };
}

/** Ctrl+K */
function chercheRapide() {
  if (document.querySelector('dialog.recherche')) return;
  const d = document.createElement('dialog');
  d.className = 'fenetre recherche';
  d.innerHTML = `<label class="champ"><span>Aller à une compétence</span><input type="search" autocomplete="off"></label><ul class="liste"></ul>`;
  document.body.appendChild(d);
  const champ = d.querySelector('input'), ul = d.querySelector('ul');
  const maj = () => {
    const q = sansAccent(champ.value.trim());
    ul.innerHTML = E.comps.filter(c => sansAccent(c.nom).includes(q)).slice(0, 8).map(c =>
      `<li class="cliquable"><button type="button" class="ligne-comp" data-comp="${c.code}"><span class="point-etat ${etat(c)}" style="--t:${domaine(c.domaine).teinte}"></span><span>${E.ctx.echapper(c.nom)}</span><small>${E.ctx.echapper(domaine(c.domaine).nom)}</small></button></li>`).join('');
  };
  const prendre = code => { d.close(); changerVue('ciel'); choisir(code, true); };
  champ.oninput = maj;
  champ.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const b = ul.querySelector('[data-comp]'); if (b) prendre(b.dataset.comp); } };
  ul.onclick = e => { const b = e.target.closest('[data-comp]'); if (b) prendre(b.dataset.comp); };
  d.addEventListener('close', () => d.remove());
  maj();
  window.ds.fenetre.ouvrir(d);
  champ.focus();
}

export function rafraichir() {
  if (!ciel || document.querySelector('dialog[open]')) return;
  charger(E.ctx).then(() => { if (ciel) { puces(); dessinerCiel(); if (!choisi) panneau(); listeHTML(); } }).catch(erreur);
}
