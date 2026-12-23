import { E, charger, importer, STATUTS_CERTIF, modifier, ajouter, supprimer, confirmer, fenetre, proposerValidation, notesDe, erreur, dateFr, url, aujourdhui } from '../modules/commun.js';

let el = null;

export async function afficher(zone, ctx) {
  el = zone;
  await charger(ctx);
  document.body.classList.add('vue-large');
  const { icone } = ctx;
  ctx.entete.innerHTML = `<button type="button" class="btn secondaire" id="c-catalogue">${icone('search', 'petite')} <span>Catalogue</span></button>
    <button type="button" class="btn" id="c-nouveau" aria-label="Ajouter">${icone('plus', 'petite')} <span class="solo-pc">Ajouter</span></button>`;
  ctx.entete.querySelector('#c-catalogue').onclick = catalogue;
  ctx.entete.querySelector('#c-nouveau').onclick = () => formulaire();
  dessiner();
  const o = E.certifs.find(k => k.id === ctx.lien.get('ouvrir'));
  if (o) formulaire(o);
}
export function quitter() { document.body.classList.remove('vue-large'); }

function dessiner() {
  const { echapper: h, icone } = E.ctx;
  el.innerHTML = `
    <div class="colonnes">${Object.entries(STATUTS_CERTIF).map(([k, v]) => {
      const liste = E.certifs.filter(c => c.statut === k).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      return `<section class="colonne" data-statut="${k}" aria-label="${v}"><h2 class="titre-bloc">${v} · ${liste.length}</h2>
        ${liste.map(c => `<button type="button" draggable="true" class="carte cliquable certif" data-id="${c.id}">
          <strong>${h(c.nom)}</strong><span class="doux">${h(c.organisme)}</span>
          ${c.statut === 'en_cours' ? `<span class="progression" role="progressbar" aria-valuenow="${c.progression}" aria-valuemin="0" aria-valuemax="100"><span style="width:${c.progression}%"></span></span><small>${c.progression} %</small>` : ''}
          ${c.date ? `<small>${c.statut === 'obtenue' ? 'Obtenue' : 'Visée'} le ${dateFr(c.date)}</small>` : ''}
          ${c.visible ? `<span class="tag accent">${icone('eye', 'petite')} Vitrine</span>` : ''}</button>`).join('') || '<p class="doux vide">Rien ici.</p>'}
      </section>`;
    }).join('')}</div>
    <div class="carte nouveautes">
      <div><strong>Contenu du catalogue</strong><p class="doux">Dernière mise à jour : ${E.params.contenu_date ? dateFr(E.params.contenu_date) : 'inconnue'}</p></div>
      <div class="rangee-boutons">
        <button type="button" class="btn secondaire" id="c-chercher">${icone('sparkles', 'petite')} Chercher des nouveautés</button>
        <button type="button" class="btn discret" id="c-importer">${icone('upload', 'petite')} Importer</button>
      </div>
    </div>`;

  let porte = null;
  el.querySelectorAll('.certif').forEach(c => {
    c.addEventListener('dragstart', e => { porte = c.dataset.id; e.dataTransfer.setData('text/plain', porte); e.dataTransfer.effectAllowed = 'move'; });
    c.addEventListener('click', () => formulaire(E.certifs.find(x => x.id === c.dataset.id)));
  });
  el.querySelectorAll('.colonne').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('survol'); });
    col.addEventListener('dragleave', e => { if (!col.contains(e.relatedTarget)) col.classList.remove('survol'); });
    col.addEventListener('drop', async e => {
      e.preventDefault(); col.classList.remove('survol');
      const c = E.certifs.find(x => x.id === (e.dataTransfer.getData('text/plain') || porte));
      if (!c || c.statut === col.dataset.statut) return;
      try { await deplacer(c, col.dataset.statut); } catch (err) { erreur(err); }
    });
  });
  el.querySelector('#c-chercher').onclick = chercher;
  el.querySelector('#c-importer').onclick = boiteImport;
}

async function deplacer(c, statut) {
  await modifier('certifications', c, { statut, ...(statut === 'obtenue' ? { progression: 100, date: c.date && c.date <= aujourdhui() ? c.date : aujourdhui() } : {}) });
  E.ctx.usage.action();
  dessiner();
  if (statut === 'obtenue') proposerValidation(c.competences, { type: 'certificat', libelle: 'Certificat ' + c.nom });
}

function formulaire(c) {
  const { echapper: h, icone } = E.ctx;
  const notes = c ? notesDe('certification', c.id) : [];
  const res = c && E.ressources.find(r => r.code === c.ressource);
  const d = fenetre(c ? c.nom : 'Nouvelle certification', `
    <form class="formulaire">
      ${res && url(res.url) ? `<a class="btn secondaire" href="${h(res.url)}" target="_blank" rel="noopener">${icone('external-link', 'petite')} Ouvrir le cours</a>` : ''}
      <label class="champ"><span>Nom</span><input name="nom" required maxlength="200" value="${h(c?.nom ?? '')}"></label>
      <label class="champ"><span>Organisme</span><input name="organisme" value="${h(c?.organisme ?? '')}"></label>
      <label class="champ"><span>Statut</span><select name="statut">${Object.entries(STATUTS_CERTIF).map(([k, v]) => `<option value="${k}" ${(c?.statut ?? 'prevue') === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="champ"><span>Progression (%)</span><input name="progression" type="number" min="0" max="100" value="${c?.progression ?? 0}"></label>
      <label class="champ"><span>Date visée ou d’obtention</span><input name="date" type="date" value="${h(c?.date ?? '')}"></label>
      <label class="champ"><span>Lien du certificat</span><input name="lien" type="url" value="${h(c?.lien ?? '')}"></label>
      <fieldset><legend>Compétences liées</legend><div class="choix-multiples">${E.comps.map(x =>
        `<label class="choix"><input type="checkbox" name="comp" value="${x.code}" ${c?.competences.includes(x.code) ? 'checked' : ''}><span>${h(x.nom)}</span></label>`).join('')}</div></fieldset>
      <label class="champ"><span>Notes</span><textarea name="notes" rows="3">${h(c?.notes ?? '')}</textarea></label>
      <label class="choix"><input type="checkbox" role="switch" name="visible" ${c?.visible ? 'checked' : ''}><span>Visible dans la vitrine</span></label>
      ${notes.length ? `<ul class="liste">${notes.map(n => `<li class="cliquable"><a href="#journal?ouvrir=${n.id}"><div><strong>${h(n.titre || n.texte.slice(0, 60))}</strong><small>${dateFr(n.date)}</small></div></a></li>`).join('')}</ul>` : ''}
      <div class="rangee-boutons">
        <button class="btn" type="submit">Enregistrer</button>
        ${c ? `<a class="btn secondaire" href="#journal?nouvelle=1&type=certification&lien=${c.id}">${icone('notebook-pen', 'petite')} Ajouter une note</a>
        <button type="button" class="btn danger" id="c-suppr">${icone('trash-2', 'petite')} Supprimer</button>` : ''}
      </div>
    </form>`);
  d.classList.add('large');
  d.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => d.close()));
  d.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const v = { nom: f.get('nom').trim(), organisme: f.get('organisme').trim(), statut: f.get('statut'), progression: Math.min(100, Math.max(0, parseInt(f.get('progression'), 10) || 0)),
      date: f.get('date') || null, lien: f.get('lien').trim(), competences: f.getAll('comp'), notes: f.get('notes').trim(), visible: f.has('visible') };
    if (!v.nom) return;
    const devientObtenue = v.statut === 'obtenue' && c?.statut !== 'obtenue';
    if (devientObtenue) { v.progression = 100; v.date ||= aujourdhui(); }
    try {
      let ligne = c;
      if (c) await modifier('certifications', c, v);
      else ligne = await ajouter('certifications', { ...v, ressource: null });
      E.ctx.usage.action();
      window.ds.fenetre.fermer(d);
      dessiner();
      if (devientObtenue) proposerValidation(ligne.competences, { type: 'certificat', libelle: 'Certificat ' + ligne.nom });
    } catch (err) { erreur(err); }
  };
  const s = d.querySelector('#c-suppr');
  if (s) s.onclick = async () => {
    d.close();
    if (await confirmer('Supprimer « ' + c.nom + ' » ?', 'Cette suppression est définitive.')) {
      try { await supprimer('certifications', c); dessiner(); } catch (err) { erreur(err); }
    }
  };
}

function catalogue() {
  const { echapper: h, icone } = E.ctx;
  const d = fenetre('Certifications gratuites', `<label class="champ"><span>Chercher</span><input type="search" autocomplete="off"></label><ul class="liste"></ul>`);
  d.classList.add('large');
  const champ = d.querySelector('input'), ul = d.querySelector('ul');
  const rendre = () => {
    const q = champ.value.trim().toLowerCase();
    ul.innerHTML = E.ressources.filter(r => r.type === 'certification' && (r.nom + ' ' + r.organisme + ' ' + r.competences.map(c => E.par.get(c)?.nom).join(' ')).toLowerCase().includes(q))
      .sort((a, b) => a.organisme.localeCompare(b.organisme, 'fr') || a.nom.localeCompare(b.nom, 'fr'))
      .map(r => `<li><div><a href="${h(url(r.url))}" target="_blank" rel="noopener"><strong>${h(r.nom)}</strong> ${icone('external-link', 'petite')}</a>
        <small>${h(r.organisme)} · ${h(r.info)}</small><small>${r.verifie_le ? 'Vérifiée le ' + dateFr(r.verifie_le) : 'Non vérifiée'}</small></div>
        ${E.certifs.some(c => c.ressource === r.code) ? '<span class="tag ok">Ajoutée</span>' : `<button type="button" class="btn discret" data-r="${h(r.code)}">${icone('plus', 'petite')} Prévoir</button>`}</li>`).join('');
  };
  champ.oninput = rendre;
  ul.onclick = async e => {
    const b = e.target.closest('[data-r]');
    if (!b) return;
    b.disabled = true;
    const r = E.ressources.find(x => x.code === b.dataset.r);
    try {
      await ajouter('certifications', { ressource: r.code, nom: r.nom, organisme: r.organisme, statut: 'prevue', progression: 0, date: null, lien: '', competences: r.competences, notes: '', visible: false });
      rendre(); dessiner();
    } catch (err) { erreur(err); b.disabled = false; }
  };
  rendre();
}

/** La demande toute prête à coller dans Claude */
export function demande() {
  const connues = E.ressources.map(r => `- ${r.code} : ${r.nom} (${r.organisme})`).join('\n');
  const acquises = E.comps.filter(c => c.etat === 'acquise').map(c => c.nom).join(', ');
  const codes = E.comps.map(c => c.code).join(' ');
  return `Cherche sur le web les nouveautés en certifications gratuites et cours gratuits en informatique pour mon appli Polaris.

J'ai déjà acquis : ${acquises || 'rien pour le moment'}.

Déjà dans mon catalogue (ne les répète pas, sauf si une offre a changé, avec le même code) :
${connues}

Réponds avec un fichier JSON à importer dans Polaris, au format exact :
{"polaris":"ressources","date":"AAAA-MM-JJ","ressources":[{"code":"court-et-unique","type":"certification ou cours","nom":"","organisme":"","url":"https://…","competences":["codes"],"info":"","verifie_le":"AAAA-MM-JJ"}]}
Codes de compétences autorisés : ${codes}
Ne mets que des liens que tu as vérifiés, avec la date de vérification.`;
}

async function chercher() {
  const texte = demande();
  try {
    await navigator.clipboard.writeText(texte);
    window.ds.toast('Demande copiée : colle-la dans Claude');
    window.open('https://claude.ai/new', '_blank', 'noopener');
  } catch {
    const d = fenetre('Demande à copier', `<textarea rows="12" readonly></textarea><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Ouvrir Claude</a>`);
    d.querySelector('textarea').value = texte;
    d.querySelector('textarea').select();
  }
}

export function boiteImport() {
  const d = fenetre('Importer du contenu', `
    <p class="doux">Choisis le fichier JSON reçu, ou colle son contenu. Tes statuts, notes et projets ne sont pas touchés.</p>
    <label class="champ"><span>Fichier</span><input type="file" accept=".json,application/json"></label>
    <label class="champ"><span>Ou texte à coller</span><textarea rows="6"></textarea></label>`,
    '<button type="button" class="btn" id="i-ok">Importer</button>');
  d.querySelector('#i-ok').onclick = async e => {
    const f = d.querySelector('input[type=file]').files[0];
    let texte = f ? await f.text() : d.querySelector('textarea').value;
    texte = texte.replace(/^\s*```(json)?/i, '').replace(/```\s*$/, '').trim();
    e.target.disabled = true;
    try {
      const r = await importer(JSON.parse(texte));
      window.ds.fenetre.fermer(d);
      window.ds.toast(`${r.nouveaux} nouveauté${r.nouveaux > 1 ? 's' : ''} sur ${r.total} élément${r.total > 1 ? 's' : ''}`);
      await charger(E.ctx);
      if (el?.isConnected) dessiner();
    } catch (err) { erreur(err instanceof SyntaxError ? new Error('Ce texte n’est pas un JSON valide.') : err); e.target.disabled = false; }
  };
}
