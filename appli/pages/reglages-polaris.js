import { E, charger, reglerParams, modifier, domaine, erreur, url } from '../modules/commun.js';
import { boiteImport } from './certifs.js';

export async function reglages(el, ctx) {
  await charger(ctx);
  const { echapper: h, icone } = ctx;
  const v = { active: false, nom: '', intro: '', github: 'https://github.com/mouuren', linkedin: '', email: '', ...(E.params.vitrine ?? {}) };
  const adresse = location.origin + location.pathname + '#vitrine';
  const caches = () => E.params.domaines_caches ?? [];
  el.innerHTML = `
    <div>
      <h2 class="titre-bloc">Ma vitrine</h2>
      <form class="carte formulaire" id="rv">
        <label class="choix"><input type="checkbox" role="switch" name="active" ${v.active ? 'checked' : ''}><span>Vitrine en ligne</span></label>
        <label class="champ"><span>Nom affiché</span><input name="nom" maxlength="80" value="${h(v.nom)}"></label>
        <label class="champ"><span>Présentation courte</span><textarea name="intro" rows="3" maxlength="600">${h(v.intro)}</textarea></label>
        <label class="champ"><span>GitHub</span><input name="github" type="url" value="${h(v.github)}"></label>
        <label class="champ"><span>LinkedIn</span><input name="linkedin" type="url" value="${h(v.linkedin)}"></label>
        <label class="champ"><span>E-mail de contact (derrière « Me contacter »)</span><input name="email" type="email" value="${h(v.email)}"></label>
        <p class="doux">Seuls les éléments avec « Visible dans la vitrine » sont publiés.</p>
        <div class="rangee-boutons">
          <button class="btn" type="submit">Enregistrer</button>
          <a class="btn secondaire" href="${h(adresse)}" target="_blank" rel="noopener">${icone('eye', 'petite')} Aperçu</a>
          <button type="button" class="btn discret" id="rv-copier">${icone('copy', 'petite')} Copier le lien</button>
          <button type="button" class="btn discret" id="rv-comps">Rendre visibles mes compétences acquises</button>
        </div>
      </form>
    </div>
    <div>
      <h2 class="titre-bloc">Domaines affichés</h2>
      <div class="carte"><div class="choix-multiples" id="rd">${E.domaines.slice().sort((a, b) => a.ordre - b.ordre).map(d =>
        `<label class="choix"><input type="checkbox" value="${d.code}" ${caches().includes(d.code) ? '' : 'checked'}><span>${h(d.nom)}</span></label>`).join('')}</div>
        ${E.domaines.filter(d => d.plus_tard).map(d => `<label class="choix"><input type="checkbox" role="switch" data-activer="${d.code}" ${(E.params.domaines_actives ?? []).includes(d.code) ? 'checked' : ''}><span>Activer « ${h(d.nom)} » dans les suggestions</span></label>`).join('')}
      </div>
    </div>
    <div>
      <h2 class="titre-bloc">Contenu</h2>
      <div class="carte"><button type="button" class="btn secondaire" id="ri">${icone('upload', 'petite')} Importer un fichier</button></div>
    </div>`;
  const essayer = async f => { try { await f(); } catch (e) { erreur(e); } };
  el.querySelector('#rv').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    const t = n => f.get(n).trim();
    essayer(async () => {
      await reglerParams({ vitrine: { active: f.has('active'), nom: t('nom'), intro: t('intro'), github: url(t('github')), linkedin: url(t('linkedin')), email: t('email') } });
      window.ds.toast('Vitrine enregistrée');
    });
  };
  el.querySelector('#rv-copier').onclick = () => essayer(async () => { await navigator.clipboard.writeText(adresse); window.ds.toast('Lien copié'); });
  el.querySelector('#rv-comps').onclick = e => essayer(async () => {
    e.target.disabled = true;
    const lignes = E.comps.filter(c => c.etat === 'acquise' && !c.visible);
    for (const c of lignes) await modifier('competences', c, { visible: true });
    window.ds.toast(`${lignes.length} compétence${lignes.length > 1 ? 's' : ''} rendue${lignes.length > 1 ? 's' : ''} visible${lignes.length > 1 ? 's' : ''}`);
    e.target.disabled = false;
  });
  el.querySelector('#rd').onchange = () => essayer(() => reglerParams({ domaines_caches: [...el.querySelectorAll('#rd input:not(:checked)')].map(i => i.value) }));
  el.querySelectorAll('[data-activer]').forEach(i => i.onchange = () => essayer(() => {
    const s = new Set(E.params.domaines_actives ?? []);
    i.checked ? s.add(i.dataset.activer) : s.delete(i.dataset.activer);
    return reglerParams({ domaines_actives: [...s] });
  }));
  el.querySelector('#ri').onclick = boiteImport;
}
