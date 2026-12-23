/* modules/fiche.js : la fiche détaillée d'une compétence. */
import { E, ETATS, STATUTS_PROJET, STATUTS_CERTIF, etat, domaine, ressourcesDe, projetsDe, certifsDe, notesDe,
  changerEtat, modifier, ajouter, erreur, dateFr, url } from './commun.js';

export function ficheCompetence(el, code, { auChoix, apresChangement }) {
  const { echapper: h, icone } = E.ctx;
  const c = E.par.get(code);
  if (!c) { el.innerHTML = ''; return; }
  const et = etat(c);
  const puce = x => `<button type="button" class="tag ${etat(x) === 'acquise' ? 'ok' : ''}" data-comp="${x.code}">${h(x.nom)}</button>`;
  const liste = codes => codes.map(x => E.par.get(x)).filter(Boolean).map(puce).join('') || '<span class="doux">Rien</span>';
  const res = ressourcesDe(code);
  const certifs = res.filter(r => r.type === 'certification'), cours = res.filter(r => r.type === 'cours');
  const suivie = r => E.certifs.find(k => k.ressource === r.code);
  const ligneRes = r => `<li>
      <div><a href="${h(url(r.url))}" target="_blank" rel="noopener"><strong>${h(r.nom)}</strong> ${icone('external-link', 'petite')}</a>
        <small>${h(r.organisme)}${r.info ? ' · ' + h(r.info) : ''}</small>
        <small class="verif">${r.verifie_le ? 'Vérifié le ' + dateFr(r.verifie_le) : 'Non vérifié'}</small></div>
      ${r.type !== 'certification' ? '' : suivie(r) ? `<span class="tag accent">${STATUTS_CERTIF[suivie(r).statut]}</span>`
        : `<button type="button" class="btn discret" data-prevoir="${h(r.code)}">${icone('plus', 'petite')} Prévoir</button>`}
    </li>`;
  const projets = projetsDe(code), miennes = certifsDe(code), notes = notesDe('competence', code);

  el.innerHTML = `
    <div class="fiche">
      <header class="fiche-tete">
        <span class="point-domaine" style="--t:${domaine(c.domaine).teinte}"></span>
        <div><small>${h(domaine(c.domaine).nom)}</small><h2>${h(c.nom)}</h2></div>
      </header>
      <p>${h(c.description)}</p>
      <div class="tags"><span class="tag ${et === 'acquise' ? 'ok' : et === 'cours' ? 'info' : et === 'portee' ? 'accent' : ''}">${ETATS[et]}</span>
        ${c.preuve ? `<span class="tag">${h(c.preuve.libelle)}${c.preuve.date ? ' · ' + dateFr(c.preuve.date) : ''}</span>` : ''}</div>
      <div class="boutons-etat">
        ${c.etat !== 'acquise' ? `<button type="button" class="btn" data-etat="acquise">${icone('check', 'petite')} Valider</button>` : ''}
        ${c.etat === 'non' ? `<button type="button" class="btn secondaire" data-etat="cours">${icone('play', 'petite')} Commencer</button>` : ''}
        ${c.etat !== 'non' ? `<button type="button" class="btn discret" data-etat="non">${icone('rotate-ccw', 'petite')} Remettre à zéro</button>` : ''}
      </div>
      <label class="choix"><input type="checkbox" role="switch" id="f-visible" ${c.visible ? 'checked' : ''}><span>Visible dans la vitrine</span></label>

      <h3>Prérequis</h3><div class="tags">${liste(c.prerequis)}</div>
      <h3>Débloque</h3><div class="tags">${liste(E.suivants.get(code) ?? [])}</div>

      <h3>Certifications gratuites</h3>
      ${certifs.length ? `<ul class="liste">${certifs.map(ligneRes).join('')}</ul>` : '<p class="doux">Aucune dans le catalogue pour l’instant.</p>'}
      <h3>Cours gratuits</h3>
      ${cours.length ? `<ul class="liste">${cours.map(ligneRes).join('')}</ul>` : '<p class="doux">Aucun cours enregistré. Le bouton « Chercher des nouveautés » (page Certifs) permet d’en demander.</p>'}

      ${projets.length || miennes.length ? `<h3>Projets et certifications liés</h3><ul class="liste">
        ${projets.map(p => `<li class="cliquable"><a href="#projets?ouvrir=${p.id}"><div><strong>${h(p.nom)}</strong><small>Projet · ${STATUTS_PROJET[p.statut]}</small></div>${icone('chevron-right', 'petite')}</a></li>`).join('')}
        ${miennes.map(k => `<li class="cliquable"><a href="#certifs?ouvrir=${k.id}"><div><strong>${h(k.nom)}</strong><small>Certification · ${STATUTS_CERTIF[k.statut]}</small></div>${icone('chevron-right', 'petite')}</a></li>`).join('')}
      </ul>` : ''}

      <h3>Notes</h3>
      ${notes.length ? `<ul class="liste">${notes.map(n => `<li class="cliquable"><a href="#journal?ouvrir=${n.id}"><div><strong>${h(n.titre || n.texte.slice(0, 60))}</strong><small>${dateFr(n.date)}</small></div>${icone('chevron-right', 'petite')}</a></li>`).join('')}</ul>` : ''}
      <a class="btn secondaire" href="#journal?nouvelle=1&type=competence&lien=${code}">${icone('notebook-pen', 'petite')} Ajouter une note</a>
    </div>`;

  const redessiner = () => { ficheCompetence(el, code, { auChoix, apresChangement }); };
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    try {
      if (b.dataset.comp) return auChoix(b.dataset.comp);
      if (b.dataset.etat) {
        b.disabled = true;
        await changerEtat(c, b.dataset.etat);
        redessiner();
        apresChangement(code, b.dataset.etat);
      }
      if (b.dataset.prevoir) {
        b.disabled = true;
        const r = E.ressources.find(x => x.code === b.dataset.prevoir);
        await ajouter('certifications', { ressource: r.code, nom: r.nom, organisme: r.organisme, statut: 'prevue', progression: 0, date: null, lien: '', competences: r.competences, notes: '', visible: false });
        window.ds.toast('Ajoutée aux certifications prévues');
        redessiner();
      }
    } catch (err) { erreur(err); b.disabled = false; }
  };
  el.querySelector('#f-visible').onchange = async e => {
    try { await modifier('competences', c, { visible: e.target.checked }); } catch (err) { erreur(err); }
  };
}
