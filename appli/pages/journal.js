import { E, charger, modifier, ajouter, supprimer, confirmer, domaine, erreur, dateFr, aujourdhui } from '../modules/commun.js';

let el = null, choisie = null, ecoute = null, recherche = '', filtreDom = '';

export async function afficher(zone, ctx) {
  el = zone; recherche = ''; filtreDom = ''; choisie = null;
  await charger(ctx);
  document.body.classList.add('vue-large');
  ctx.entete.innerHTML = `<button type="button" class="btn" id="j-nouvelle" title="Alt+N">${ctx.icone('plus', 'petite')} Note</button>`;
  ctx.entete.querySelector('#j-nouvelle').onclick = () => editer(null);
  el.innerHTML = `
    <div class="journal">
      <div class="j-gauche">
        <label class="champ"><span>Chercher</span><input type="search" id="j-q" autocomplete="off"></label>
        <label class="champ"><span>Domaine</span><select id="j-dom"><option value="">Tous</option>${E.domaines.map(d => `<option value="${d.code}">${ctx.echapper(d.nom)}</option>`).join('')}</select></label>
        <ul class="liste" id="j-liste"></ul>
      </div>
      <div class="j-droite" id="j-droite"></div>
    </div>`;
  el.querySelector('#j-q').oninput = e => { recherche = e.target.value.trim().toLowerCase(); liste(); };
  el.querySelector('#j-dom').onchange = e => { filtreDom = e.target.value; liste(); };
  el.querySelector('#j-liste').onclick = e => { const b = e.target.closest('[data-id]'); if (b) lire(E.notes.find(n => n.id === b.dataset.id)); };
  ecoute = () => editer(null);
  addEventListener('polaris:nouvelle', ecoute);

  const ouvrir = E.notes.find(n => n.id === ctx.lien.get('ouvrir'));
  if (ctx.lien.get('nouvelle')) {
    const type = ctx.lien.get('type'), id = ctx.lien.get('lien');
    editer(null, type && id ? [{ type, id }] : []);
  } else if (ouvrir) lire(ouvrir);
  else accueil();
  liste();
}
export function quitter() { removeEventListener('polaris:nouvelle', ecoute); document.body.classList.remove('vue-large'); }

/* Liens d'une note vers une compétence, un projet ou une certification */
function cible(l) {
  if (l.type === 'competence') { const c = E.par.get(l.id); return c && { nom: c.nom, dom: c.domaine, href: '#arbre?comp=' + c.code }; }
  const liste = l.type === 'projet' ? E.projets : E.certifs;
  const x = liste.find(y => y.id === l.id);
  return x && { nom: x.nom, href: (l.type === 'projet' ? '#projets?ouvrir=' : '#certifs?ouvrir=') + x.id };
}

function triees() {
  return E.notes.slice().sort((a, b) => b.date.localeCompare(a.date) || (b.cree_le ?? '').localeCompare(a.cree_le ?? ''))
    .filter(n => !recherche || (n.titre + ' ' + n.texte + ' ' + n.liens.map(l => cible(l)?.nom).join(' ')).toLowerCase().includes(recherche))
    .filter(n => !filtreDom || n.liens.some(l => cible(l)?.dom === filtreDom));
}

function liste() {
  const { echapper: h, icone } = E.ctx;
  el.querySelector('#j-liste').innerHTML = triees().map(n => `<li class="cliquable ${n.id === choisie ? 'choisie' : ''}"><button type="button" class="ligne-note" data-id="${n.id}">
      <strong>${h(n.titre || n.texte.slice(0, 70))}</strong><small>${dateFr(n.date)}${n.visible ? ' · dans la vitrine' : ''}</small></button></li>`).join('')
    || `<li><small>${E.notes.length ? 'Aucune note ne correspond.' : 'Pas encore de note.'}</small></li>`;
}

function accueil() {
  el.querySelector('.journal').classList.remove('ouvert');
  el.querySelector('#j-droite').innerHTML = `<div class="etat-vide">${E.ctx.icone('notebook-pen', 'grande')}<strong>Ton journal</strong><p>Choisis une note, ou crée-en une avec Alt+N.</p></div>`;
}

/** Texte avec blocs de code entre ``` */
export function mettreEnForme(texte, h) {
  return texte.split(/```/).map((bout, i) => i % 2
    ? `<pre><code>${h(bout.replace(/^[a-zA-Z#+-]*\n/, '').replace(/\n$/, ''))}</code></pre>`
    : bout.trim() ? `<p class="note-texte">${h(bout.trim())}</p>` : '').join('');
}

function lire(n) {
  if (!n) return accueil();
  choisie = n.id;
  const { echapper: h, icone } = E.ctx;
  el.querySelector('.journal').classList.add('ouvert');
  const d = el.querySelector('#j-droite');
  d.innerHTML = `
    <button type="button" class="btn discret solo-mobile" id="j-retour">${icone('arrow-left', 'petite')} Notes</button>
    <article class="carte">
      <small class="doux">${dateFr(n.date)}</small>
      ${n.titre ? `<h2>${h(n.titre)}</h2>` : ''}
      ${mettreEnForme(n.texte, h)}
      <div class="tags">${n.liens.map(cible).filter(Boolean).map(c => `<a class="tag accent" href="${c.href}">${h(c.nom)}</a>`).join('')}</div>
      <label class="choix"><input type="checkbox" role="switch" id="j-visible" ${n.visible ? 'checked' : ''}><span>Visible dans la vitrine</span></label>
      <div class="rangee-boutons">
        <button type="button" class="btn secondaire" id="j-modifier">${icone('pencil', 'petite')} Modifier</button>
        <button type="button" class="btn danger" id="j-suppr">${icone('trash-2', 'petite')} Supprimer</button>
      </div>
    </article>`;
  d.querySelector('#j-retour').onclick = () => { choisie = null; accueil(); liste(); };
  d.querySelector('#j-modifier').onclick = () => editer(n);
  d.querySelector('#j-visible').onchange = async e => { try { await modifier('notes', n, { visible: e.target.checked }); liste(); } catch (err) { erreur(err); } };
  d.querySelector('#j-suppr').onclick = async () => {
    if (!await confirmer('Supprimer cette note ?', 'Cette suppression est définitive.')) return;
    try { await supprimer('notes', n); choisie = null; accueil(); liste(); } catch (err) { erreur(err); }
  };
  liste();
}

function editer(n, liensDepart = []) {
  const { echapper: h, icone } = E.ctx;
  let liens = n ? [...n.liens] : liensDepart;
  el.querySelector('.journal').classList.add('ouvert');
  const d = el.querySelector('#j-droite');
  const options = [
    ...E.comps.map(c => ({ cle: 'competence:' + c.code, nom: `${c.nom} (${domaine(c.domaine).nom})` })),
    ...E.projets.map(p => ({ cle: 'projet:' + p.id, nom: 'Projet : ' + p.nom })),
    ...E.certifs.map(c => ({ cle: 'certification:' + c.id, nom: 'Certification : ' + c.nom })),
  ];
  d.innerHTML = `
    <form class="carte formulaire">
      <label class="champ"><span>Date</span><input type="date" name="date" required value="${h(n?.date ?? aujourdhui())}"></label>
      <label class="champ"><span>Titre (facultatif)</span><input name="titre" maxlength="200" value="${h(n?.titre ?? '')}"></label>
      <label class="champ"><span>Note (un bloc de code s’écrit entre \`\`\`)</span><textarea name="texte" rows="14" required maxlength="50000">${h(n?.texte ?? '')}</textarea></label>
      <label class="champ"><span>Lier à une compétence, un projet ou une certification</span><select id="j-lier"><option value="">Choisir…</option>${options.map(o => `<option value="${h(o.cle)}">${h(o.nom)}</option>`).join('')}</select></label>
      <div class="tags" id="j-liens"></div>
      <div class="rangee-boutons">
        <button class="btn" type="submit">Enregistrer</button>
        <button type="button" class="btn discret" id="j-annuler">Annuler</button>
      </div>
    </form>`;
  const puces = () => {
    d.querySelector('#j-liens').innerHTML = liens.map((l, i) => `<button type="button" class="tag accent" data-i="${i}">${h(cible(l)?.nom ?? '?')} ${icone('x', 'petite')}</button>`).join('');
  };
  puces();
  d.querySelector('#j-liens').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { liens.splice(+b.dataset.i, 1); puces(); } };
  d.querySelector('#j-lier').onchange = e => {
    const [type, ...reste] = e.target.value.split(':'), id = reste.join(':');
    if (id && !liens.some(l => l.type === type && l.id === id)) liens.push({ type, id });
    e.target.value = ''; puces();
  };
  d.querySelector('#j-annuler').onclick = () => n ? lire(n) : accueil();
  d.querySelector('textarea').onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') d.querySelector('form').requestSubmit(); };
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const v = { date: f.get('date'), titre: f.get('titre').trim(), texte: f.get('texte').trim(), liens };
    if (!v.texte) return;
    try {
      let ligne = n;
      if (n) await modifier('notes', n, v);
      else ligne = await ajouter('notes', { ...v, visible: false });
      E.ctx.usage.action();
      window.ds.toast('Note enregistrée');
      lire(ligne);
    } catch (err) { erreur(err); }
  };
  d.querySelector(n ? 'textarea' : '[name=titre]').focus();
}
