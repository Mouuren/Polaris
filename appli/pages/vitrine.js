/* La vitrine : page publique, sans compte. Elle ne lit que ce que renvoie polaris_vitrine(). */
import { creerCiel } from '../modules/ciel.js';
import { STATUTS_PROJET, STATUTS_CERTIF, dateFr, url } from '../modules/commun.js';
import { mettreEnForme } from './journal.js';

let ciel = null;

export async function afficher(el, ctx) {
  const { echapper: h, icone } = ctx;
  const { data, error } = await ctx.sb.rpc('polaris_vitrine');
  const titre = el.parentElement.querySelector('.titre-page');
  if (error || !data) {
    el.innerHTML = `<div class="etat-vide">${icone('eye-off', 'grande')}<strong>Vitrine indisponible</strong><p>${error ? 'Impossible de la charger pour le moment.' : 'Elle n’est pas encore en ligne.'}</p></div>`;
    return;
  }
  titre.hidden = true;
  const p = data.presentation;
  document.title = (p.nom || 'Portfolio') + ' · Polaris';
  const domaines = new Map((data.domaines ?? []).map(d => [d.code, d]));
  const parDomaine = data.competences.reduce((m, c) => m.set(c.domaine, [...(m.get(c.domaine) ?? []), c]), new Map());
  const lien = (u, nom, ic) => url(u) ? `<a class="btn secondaire" href="${h(u)}" target="_blank" rel="noopener">${icone(ic, 'petite')} ${nom}</a>` : '';
  el.innerHTML = `
    <header class="v-tete verre">
      <img src="appli/logo.svg" alt="" width="56" height="56">
      <h1>${h(p.nom || 'Mon portfolio')}</h1>
      ${p.intro ? `<p>${h(p.intro)}</p>` : ''}
      <div class="rangee-boutons">
        ${p.email ? `<button type="button" class="btn" id="v-contact">${icone('mail', 'petite')} Me contacter</button>` : ''}
        ${lien(p.github, 'GitHub', 'code')}${lien(p.linkedin, 'LinkedIn', 'link')}
      </div>
      <p id="v-mail" hidden></p>
    </header>
    ${data.competences.length ? `<div class="v-ciel verre"><canvas aria-label="Constellation de mes compétences"></canvas></div>` : ''}
    ${data.projets.length ? `<h2>Projets</h2><div class="grille">${data.projets.map(x => `<article class="carte verre projet">
        ${x.image && /^data:image\//.test(x.image) ? `<img src="${h(x.image)}" alt="Capture de ${h(x.nom)}" loading="lazy">` : ''}
        <span class="tags"><span class="tag">${STATUTS_PROJET[x.statut] ?? ''}</span></span><strong>${h(x.nom)}</strong><span class="doux">${h(x.description)}</span>
        <span class="rangee-boutons">${lien(x.github, 'Code', 'code')}${lien(x.site, 'Voir', 'external-link')}</span></article>`).join('')}</div>` : ''}
    ${data.competences.length ? `<h2>Compétences</h2><div class="grille">${[...parDomaine].map(([d, cs]) => `<div class="carte verre"><strong>${h(domaines.get(d)?.nom ?? d)}</strong>
        <div class="tags">${cs.map(c => `<span class="tag ${c.etat === 'acquise' ? 'accent' : ''}">${h(c.nom)}${c.etat === 'cours' ? ' (en cours)' : ''}</span>`).join('')}</div></div>`).join('')}</div>` : ''}
    ${data.certifications.length ? `<h2>Certifications</h2><ul class="liste verre">${data.certifications.map(c => `<li><div><strong>${h(c.nom)}</strong>
        <small>${h(c.organisme)} · ${STATUTS_CERTIF[c.statut] ?? ''}${c.date ? ' · ' + dateFr(c.date) : ''}</small></div>
        ${url(c.lien) ? `<a class="btn discret" href="${h(c.lien)}" target="_blank" rel="noopener">Certificat</a>` : ''}</li>`).join('')}</ul>` : ''}
    ${data.notes.length ? `<h2>Notes</h2>${data.notes.map(n => `<article class="carte verre"><small class="doux">${dateFr(n.date)}</small>${n.titre ? `<h3>${h(n.titre)}</h3>` : ''}${mettreEnForme(n.texte, h)}</article>`).join('')}` : ''}`;
  const b = el.querySelector('#v-contact');
  if (b) b.onclick = () => {
    const m = el.querySelector('#v-mail');
    m.hidden = false;
    m.innerHTML = `<a href="mailto:${encodeURIComponent(p.email).replace('%40', '@')}">${h(p.email)}</a>`;
  };
  const toile = el.querySelector('canvas');
  if (toile) {
    ciel = creerCiel(toile, { decor: true });
    const visibles = new Set(data.competences.map(c => c.code));
    ciel.definir(data.competences.map(c => ({ code: c.code, nom: c.nom, domaine: c.domaine, etat: c.etat === 'non' ? 'portee' : c.etat,
      prerequis: c.prerequis.filter(x => visibles.has(x)), teinte: domaines.get(c.domaine)?.teinte ?? 190, plusTard: false })),
      { vue: parDomaine.size > 1 ? 'tout' : 'domaine', titres: Object.fromEntries([...domaines].map(([k, d]) => [k, d.nom])) });
  }
}
export function quitter() { ciel?.detruire(); ciel = null; }
