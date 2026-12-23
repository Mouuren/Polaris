import { E, charger, STATUTS_PROJET, modifier, ajouter, supprimer, confirmer, fenetre, proposerValidation, notesDe, etat, erreur, dateFr, url } from '../modules/commun.js';

let el = null, filtre = 'tous', images = new Map();

const progres = p => p.statut === 'termine' ? 100 : p.etapes.length ? Math.round(p.etapes.filter(e => e.fait).length / p.etapes.length * 100) : 0;

export async function afficher(zone, ctx) {
  el = zone;
  await charger(ctx);
  document.body.classList.add('vue-large');
  ctx.entete.innerHTML = `<button type="button" class="btn" id="p-nouveau">${ctx.icone('plus', 'petite')} Projet</button>`;
  ctx.entete.querySelector('#p-nouveau').onclick = () => formulaire();
  filtre = 'tous';
  dessiner();
  lireImages().then(() => el.isConnected && dessiner());
  const o = E.projets.find(p => p.id === ctx.lien.get('ouvrir'));
  if (o) detail(o);
}
export function quitter() { document.body.classList.remove('vue-large'); }

async function lireImages() {
  const { data } = await E.ctx.sb.from(E.ctx.table('images')).select('id, donnees');
  images = new Map((data ?? []).map(i => [i.id, i.donnees]));
}

function carte(p) {
  const { echapper: h, icone } = E.ctx;
  const pc = progres(p);
  return `<button type="button" class="carte cliquable projet" data-id="${p.id}">
    ${images.has(p.id) ? `<img src="${h(images.get(p.id))}" alt="" loading="lazy">` : ''}
    <span class="tags"><span class="tag ${p.statut === 'termine' ? 'ok' : p.statut === 'en_cours' ? 'info' : ''}">${STATUTS_PROJET[p.statut]}</span>
      ${p.guide ? `<span class="tag">Guidé · niveau ${p.niveau}${p.duree ? ' · ' + h(p.duree) : ''}</span>` : ''}
      ${p.visible ? `<span class="tag accent">${icone('eye', 'petite')} Vitrine</span>` : ''}</span>
    <strong>${h(p.nom)}</strong><span class="doux">${h(p.description)}</span>
    <span class="progression" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pc}%"></span></span>
  </button>`;
}

function dessiner() {
  const miens = E.projets.filter(p => !p.guide || p.statut !== 'idee');
  const guides = E.projets.filter(p => p.guide && p.statut === 'idee')
    .sort((a, b) => manquants(a).length - manquants(b).length || a.niveau - b.niveau);
  const ordre = { en_cours: 0, pause: 1, idee: 2, termine: 3 };
  const liste = miens.filter(p => filtre === 'tous' || p.statut === filtre).sort((a, b) => ordre[a.statut] - ordre[b.statut] || a.nom.localeCompare(b.nom, 'fr'));
  el.innerHTML = `
    <div class="segments" role="group" aria-label="Statut">${[['tous', 'Tous'], ...Object.entries(STATUTS_PROJET)].map(([k, v]) =>
      `<button type="button" data-f="${k}" aria-pressed="${filtre === k}">${v}</button>`).join('')}</div>
    <div class="grille">${liste.map(carte).join('') || '<p class="doux">Aucun projet ici.</p>'}</div>
    ${filtre === 'tous' && guides.length ? `<h2 class="titre-bloc">Projets guidés à essayer</h2><div class="grille">${guides.map(carte).join('')}</div>` : ''}`;
  el.onclick = e => {
    const f = e.target.closest('[data-f]');
    if (f) { filtre = f.dataset.f; return dessiner(); }
    const c = e.target.closest('[data-id]');
    if (c) detail(E.projets.find(p => p.id === c.dataset.id));
  };
}

const manquants = p => p.prerequis.map(c => E.par.get(c)).filter(c => c && c.etat !== 'acquise');

function detail(p) {
  if (!p) return;
  const { echapper: h, icone } = E.ctx;
  const d = fenetre(p.nom, '');
  d.classList.add('large');
  const corps = d.querySelector('.corps-fenetre');
  const puces = codes => codes.map(c => E.par.get(c)).filter(Boolean).map(c => `<a class="tag ${etat(c) === 'acquise' ? 'ok' : ''}" href="#arbre?comp=${c.code}">${h(c.nom)}</a>`).join('') || '<span class="doux">Rien</span>';
  const rendre = () => {
    const notes = notesDe('projet', p.id);
    corps.innerHTML = `
      <p>${h(p.description)}</p>
      ${images.has(p.id) ? `<img class="capture" src="${h(images.get(p.id))}" alt="Capture de ${h(p.nom)}">` : ''}
      <label class="champ"><span>Statut</span><select id="d-statut">${Object.entries(STATUTS_PROJET).map(([k, v]) => `<option value="${k}" ${p.statut === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="choix"><input type="checkbox" role="switch" id="d-visible" ${p.visible ? 'checked' : ''}><span>Visible dans la vitrine (avec sa capture)</span></label>
      <div class="rangee-boutons">
        ${url(p.github) ? `<a class="btn secondaire" href="${h(p.github)}" target="_blank" rel="noopener">${icone('code', 'petite')} GitHub</a>` : ''}
        ${url(p.site) ? `<a class="btn secondaire" href="${h(p.site)}" target="_blank" rel="noopener">${icone('external-link', 'petite')} Site</a>` : ''}
        <label class="btn discret">${icone('upload', 'petite')} ${images.has(p.id) ? 'Changer la capture' : 'Ajouter une capture'}<input type="file" accept="image/*" id="d-image" hidden></label>
        ${images.has(p.id) ? '<button type="button" class="btn discret" id="d-sansimage">Retirer la capture</button>' : ''}
      </div>
      ${p.etapes.length ? `<h3>Étapes</h3><ol class="etapes">${p.etapes.map((e, i) => `<li>
          <label class="choix"><input type="checkbox" data-etape="${i}" ${e.fait ? 'checked' : ''}><span><strong>${h(e.titre)}</strong>${e.aide ? `<small>${h(e.aide)}</small>` : ''}</span></label>
          ${url(e.url) ? `<a href="${h(e.url)}" target="_blank" rel="noopener" aria-label="Ressource pour ${h(e.titre)}">${icone('external-link', 'petite')} Ressource</a>` : ''}</li>`).join('')}</ol>` : ''}
      <h3>Prérequis</h3><div class="tags">${puces(p.prerequis)}</div>
      ${p.debloque.length ? `<h3>Compétences travaillées</h3><div class="tags">${puces(p.debloque)}</div>` : ''}
      <h3>Notes</h3>
      ${notes.length ? `<ul class="liste">${notes.map(n => `<li class="cliquable"><a href="#journal?ouvrir=${n.id}"><div><strong>${h(n.titre || n.texte.slice(0, 60))}</strong><small>${dateFr(n.date)}</small></div></a></li>`).join('')}</ul>` : ''}
      <div class="rangee-boutons">
        <a class="btn secondaire" href="#journal?nouvelle=1&type=projet&lien=${p.id}">${icone('notebook-pen', 'petite')} Ajouter une note</a>
        <button type="button" class="btn discret" id="d-modifier">${icone('pencil', 'petite')} Modifier</button>
        <button type="button" class="btn danger" id="d-supprimer">${icone('trash-2', 'petite')} Supprimer</button>
      </div>`;
    const $ = s => corps.querySelector(s);
    const essayer = async f => { try { await f(); rendre(); dessiner(); } catch (e) { erreur(e); rendre(); } };
    $('#d-statut').onchange = e => essayer(async () => {
      await modifier('projets', p, { statut: e.target.value });
      E.ctx.usage.action();
      if (p.statut === 'termine') proposerValidation(p.debloque, { type: 'projet', libelle: 'Projet ' + p.nom });
    });
    $('#d-visible').onchange = e => essayer(() => modifier('projets', p, { visible: e.target.checked }));
    corps.querySelectorAll('[data-etape]').forEach(c => c.onchange = () => essayer(async () => {
      const etapes = p.etapes.map((e, i) => i === +c.dataset.etape ? { ...e, fait: c.checked } : e);
      await modifier('projets', p, { etapes, ...(c.checked && p.statut === 'idee' ? { statut: 'en_cours' } : {}) });
      if (etapes.every(e => e.fait) && p.statut !== 'termine') window.ds.toast('Toutes les étapes sont faites : passe le projet en « Terminé » quand tu veux.');
    }));
    $('#d-image').onchange = e => essayer(async () => {
      const donnees = await reduire(e.target.files[0]);
      const { error } = await E.ctx.sb.from(E.ctx.table('images')).upsert({ id: p.id, donnees, maj_le: new Date().toISOString() }, { onConflict: 'id' });
      if (error) throw error;
      images.set(p.id, donnees);
    });
    const retirer = $('#d-sansimage');
    if (retirer) retirer.onclick = () => essayer(async () => {
      const { error } = await E.ctx.sb.from(E.ctx.table('images')).delete().eq('id', p.id);
      if (error) throw error;
      images.delete(p.id);
    });
    $('#d-modifier').onclick = () => { d.close(); formulaire(p); };
    $('#d-supprimer').onclick = async () => {
      d.close();
      const texte = p.guide ? 'Il reviendra comme idée à la prochaine mise à jour du contenu.' : 'Cette suppression est définitive.';
      if (await confirmer('Supprimer « ' + p.nom + ' » ?', texte)) {
        try { await supprimer('projets', p); images.delete(p.id); dessiner(); } catch (e) { erreur(e); }
      }
    };
    corps.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => d.close()));
  };
  rendre();
}

/** Réduit une capture à 800 px de large en JPEG */
function reduire(fichier) {
  return new Promise((ok, ko) => {
    const img = new Image(), u = URL.createObjectURL(fichier);
    img.onload = () => {
      const k = Math.min(1, 800 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      ok(c.toDataURL('image/jpeg', .74));
    };
    img.onerror = () => { URL.revokeObjectURL(u); ko(new Error('Image illisible')); };
    img.src = u;
  });
}

function formulaire(p) {
  const { echapper: h } = E.ctx;
  const d = fenetre(p ? 'Modifier le projet' : 'Nouveau projet', `
    <form id="p-form" class="formulaire">
      <label class="champ"><span>Nom</span><input name="nom" required maxlength="200" value="${h(p?.nom ?? '')}"></label>
      <label class="champ"><span>Description</span><textarea name="description" rows="3">${h(p?.description ?? '')}</textarea></label>
      <label class="champ"><span>Lien GitHub</span><input name="github" type="url" value="${h(p?.github ?? '')}"></label>
      <label class="champ"><span>Lien du site</span><input name="site" type="url" value="${h(p?.site ?? '')}"></label>
      <fieldset><legend>Compétences travaillées</legend><div class="choix-multiples">${E.comps.map(c =>
        `<label class="choix"><input type="checkbox" name="comp" value="${c.code}" ${p?.debloque.includes(c.code) ? 'checked' : ''}><span>${h(c.nom)}</span></label>`).join('')}</div></fieldset>
      <button class="btn bloc" type="submit">Enregistrer</button>
    </form>`);
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const v = { nom: f.get('nom').trim(), description: f.get('description').trim(), github: f.get('github').trim(), site: f.get('site').trim(), debloque: f.getAll('comp') };
    if (!v.nom) return;
    try {
      if (p) await modifier('projets', p, v);
      else await ajouter('projets', { ...v, code: null, niveau: 1, duree: '', prerequis: [], etapes: [], guide: false, statut: 'idee', visible: false });
      E.ctx.usage.action();
      window.ds.fenetre.fermer(d);
      dessiner();
    } catch (err) { erreur(err); }
  };
}
