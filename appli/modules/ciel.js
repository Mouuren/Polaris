/* modules/ciel.js : le ciel des compétences (canvas 3D).
   Vue « domaine » : une constellation en étages (les prérequis en bas).
   Vue « tout » : une galaxie où chaque domaine forme un amas, avec les liens entre domaines. */

const F = 900;                                    // distance de la caméra
const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const hasard = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };

/* ---------- Placement ---------- */
function placerDomaine(noeuds, parCode) {
  const niveaux = new Map();
  const niveau = n => {
    if (niveaux.has(n.code)) return niveaux.get(n.code);
    niveaux.set(n.code, 0);
    const v = Math.max(-1, ...n.prerequis.map(p => parCode.get(p)).filter(Boolean).map(niveau)) + 1;
    niveaux.set(n.code, v);
    return v;
  };
  noeuds.forEach(niveau);
  const enfants = new Map(noeuds.map(n => [n.code, []])), racines = [];
  for (const n of noeuds) {
    const p = n.prerequis.filter(c => parCode.has(c)).sort((a, b) => niveaux.get(b) - niveaux.get(a))[0];
    p ? enfants.get(p).push(n) : racines.push(n);
  }
  const poids = n => Math.max(1, enfants.get(n.code).reduce((s, e) => s + poids(e), 0));
  const max = Math.max(1, ...niveaux.values());
  const pas = Math.min(130, 360 / max);
  const total = racines.reduce((s, r) => s + poids(r), 0) || 1;
  const pose = (n, a0, a1) => {
    const d = niveaux.get(n.code), a = (a0 + a1) / 2;
    const r = d === 0 ? (racines.length > 1 ? 120 : 0) : 120 + Math.min(d, 3) * 42 + (hasard(n.code) - .5) * 36;
    n.cible = { x: Math.sin(a) * r, y: max * pas / 2 - d * pas + (hasard(n.code + 'y') - .5) * 28, z: Math.cos(a) * r };
    n.angle = a;
    let x = a0;
    const t = poids(n);
    for (const e of enfants.get(n.code)) { const l = (a1 - a0) * poids(e) / Math.max(t, 1); pose(e, x, x + l); x += l; }
  };
  let x = 0;
  for (const r of racines) { const l = Math.PI * 2 * poids(r) / total; pose(r, x, x + l); x += l; }
}

function placerTout(noeuds, parCode) {
  const codes = [...new Set(noeuds.map(n => n.domaine))];
  const centres = new Map(codes.map((c, i) => {
    const y = 1 - (i + .5) / codes.length * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [c, { x: Math.cos(a) * r * 430, y: y * 300, z: Math.sin(a) * r * 430 }];
  }));
  for (const n of noeuds) {
    const c = centres.get(n.domaine);
    n.cible = { x: c.x + (hasard(n.code) - .5) * 130, y: c.y + (hasard(n.code + 'y') - .5) * 130, z: c.z + (hasard(n.code + 'z') - .5) * 130 };
  }
  const liens = noeuds.flatMap(n => n.prerequis.map(p => parCode.get(p)).filter(Boolean).map(p => [p, n]));
  for (let t = 0; t < 140; t++) {
    const force = 1 - t / 160;
    const d = new Map(noeuds.map(n => [n, { x: 0, y: 0, z: 0 }]));
    const pousse = (n, x, y, z) => { const v = d.get(n); v.x += x; v.y += y; v.z += z; };
    for (let i = 0; i < noeuds.length; i++) for (let j = i + 1; j < noeuds.length; j++) {
      const a = noeuds[i], b = noeuds[j];
      const x = a.cible.x - b.cible.x, y = a.cible.y - b.cible.y, z = a.cible.z - b.cible.z;
      const q = x * x + y * y + z * z + 1;
      if (q > 12000) continue;
      const k = 520 / q;
      pousse(a, x * k, y * k, z * k); pousse(b, -x * k, -y * k, -z * k);
    }
    for (const [a, b] of liens) {
      const k = a.domaine === b.domaine ? .025 : .002;
      const x = (b.cible.x - a.cible.x) * k, y = (b.cible.y - a.cible.y) * k, z = (b.cible.z - a.cible.z) * k;
      pousse(a, x, y, z); pousse(b, -x, -y, -z);
    }
    for (const n of noeuds) {
      const c = centres.get(n.domaine), v = d.get(n);
      n.cible.x += borne(v.x + (c.x - n.cible.x) * .03, -14, 14) * force;
      n.cible.y += borne(v.y + (c.y - n.cible.y) * .03, -14, 14) * force;
      n.cible.z += borne(v.z + (c.z - n.cible.z) * .03, -14, 14) * force;
    }
  }
}

export function creerCiel(canvas, { auChoix = () => {}, decor = false } = {}) {
  const g = canvas.getContext('2d');
  let L = 0, H = 0, dpr = 1, noeuds = [], parCode = new Map(), suivants = new Map(), mode = 'domaine', noms = {};
  let choisi = null, survol = null, suggeres = new Set(), effets = [], image = 0, mort = false, rayon = 300, haut = 300;
  const cam = { lacet: .5, tangage: .2, zoom: 1, cx: 0, cy: 0, cz: 0, px: 0, py: 0, vl: 0, vt: 0 };
  let cible = { zoom: 1, cx: 0, cy: 0, cz: 0, px: 0, py: 0, lacet: null };
  const etoiles = Array.from({ length: 150 }, (_, i) => ({ x: hasard('x' + i), y: hasard('y' + i), r: hasard('r' + i) * 1.3 + .3, p: hasard('p' + i) * .7 + .3 }));
  let sombre = true;
  const lueurs = new Map();
  const lireTheme = () => { sombre = window.ds.theme.reel() ? window.ds.theme.reel() === 'sombre' : matchMedia('(prefers-color-scheme: dark)').matches; lueurs.clear(); };
  lireTheme();
  const veille = new MutationObserver(lireTheme);
  veille.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const teinte = (t, l, a = 1) => `hsla(${t},${sombre ? 85 : 75}%,${l}%,${a})`;
  const encre = a => sombre ? `rgba(226,240,255,${a})` : `rgba(8,40,58,${a})`;
  function lueur(t) {
    if (!lueurs.has(t)) {
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const x = c.getContext('2d'), d = x.createRadialGradient(48, 48, 2, 48, 48, 48);
      d.addColorStop(0, teinte(t, sombre ? 65 : 45, sombre ? .75 : .4)); d.addColorStop(1, teinte(t, 50, 0));
      x.fillStyle = d; x.fillRect(0, 0, 96, 96);
      lueurs.set(t, c);
    }
    return lueurs.get(t);
  }

  function taille() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    L = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(L * dpr); canvas.height = Math.round(H * dpr);
  }
  const obs = new ResizeObserver(taille); obs.observe(canvas);

  const ajuste = () => Math.min(L / (rayon * 2 + 120), H / (haut * 2 + 110));
  function projeter(p) {
    const x = p.x - cam.cx, y = p.y - cam.cy, z = p.z - cam.cz;
    const cl = Math.cos(cam.lacet), sl = Math.sin(cam.lacet), ct = Math.cos(cam.tangage), st = Math.sin(cam.tangage);
    const X = x * cl - z * sl, Z = x * sl + z * cl;
    const Y = y * ct + Z * st, P = Z * ct - y * st;
    const f = mode === 'tout' ? F * 2 : F;
    const e = f / Math.max(120, f - P);
    const k = e * cam.zoom * ajuste();
    return { x: L / 2 + cam.px + X * k, y: H / 2 + cam.py + Y * k, e, k, P };
  }

  /* ---------- Contenu ---------- */
  function definir(liste, { vue = 'domaine', titres = {} } = {}) {
    const change = vue !== mode || liste.length !== noeuds.length || liste.some(n => !parCode.has(n.code));
    mode = vue; noms = titres;
    const anciens = parCode;
    noeuds = liste.map(n => ({ ...n, cible: anciens.get(n.code)?.cible, pos: anciens.get(n.code)?.pos, angle: anciens.get(n.code)?.angle, ne: anciens.get(n.code)?.ne }));
    parCode = new Map(noeuds.map(n => [n.code, n]));
    suivants = new Map(noeuds.map(n => [n.code, []]));
    for (const n of noeuds) for (const p of n.prerequis) suivants.get(p)?.push(n.code);
    if (change) {
      (mode === 'tout' ? placerTout : placerDomaine)(noeuds, parCode);
      rayon = Math.max(180, ...noeuds.map(n => Math.hypot(n.cible.x, n.cible.z)));
      haut = Math.max(150, ...noeuds.map(n => Math.abs(n.cible.y)));
      const t = performance.now();
      noeuds.forEach((n, i) => { n.pos = { x: 0, y: mode === 'tout' ? 0 : haut, z: 0 }; n.ne = t + i * (mode === 'tout' ? 4 : 55); });
      choisi = null; effets = [];
      cible = { zoom: 1, cx: 0, cy: 0, cz: 0, px: 0, py: 0, lacet: null };
      cam.zoom = .75;
    }
    return change;
  }
  function selectionner(code, voler = true) {
    choisi = code && parCode.has(code) ? code : null;
    const n = parCode.get(choisi);
    if (!n) { cible = { zoom: 1, cx: 0, cy: 0, cz: 0, px: 0, py: 0, lacet: null }; return; }
    if (voler) {
      let lacet = mode === 'tout' ? Math.atan2(n.cible.x, n.cible.z) : (n.angle ?? 0);
      lacet = cam.lacet + Math.atan2(Math.sin(lacet - cam.lacet), Math.cos(lacet - cam.lacet));
      cible = { zoom: Math.max(cam.zoom, mode === 'tout' ? 2.6 : 1.35), cx: n.cible.x, cy: n.cible.y, cz: n.cible.z, px: 0, py: 0, lacet };
    }
  }
  function celebrer(code) {
    const n = parCode.get(code);
    if (!n || calme()) return;
    const t = performance.now();
    effets.push({ type: 'onde', n, t });
    for (let i = 0; i < 70; i++) effets.push({ type: 'eclat', n, t, a: Math.random() * 7, v: 30 + Math.random() * 130, r: 1 + Math.random() * 2.4 });
  }

  /* ---------- Liens en surbrillance ---------- */
  function lignee(code) {
    const s = new Set([code]);
    const va = (c, f) => { for (const x of f(c) ?? []) if (!s.has(x)) { s.add(x); va(x, f); } };
    va(code, c => parCode.get(c)?.prerequis);
    for (const x of suivants.get(code) ?? []) s.add(x);
    return s;
  }

  /* ---------- Dessin ---------- */
  function dessiner(t) {
    if (mort) return;
    image = requestAnimationFrame(dessiner);
    if (!L) return taille();
    const doux = calme(), s = doux ? 0 : t / 1000;

    // caméra
    if (!glisse && !choisi && !survol && !doux) cam.lacet += mode === 'tout' ? .0009 : .0018;
    if (!glisse) { cam.lacet += cam.vl; cam.tangage = borne(cam.tangage + cam.vt, -.6, .9); cam.vl *= .93; cam.vt *= .9; }
    const k = doux ? 1 : .08;
    for (const c of ['zoom', 'cx', 'cy', 'cz', 'px', 'py']) cam[c] += (cible[c] - cam[c]) * k;
    if (cible.lacet !== null) { cam.lacet += (cible.lacet - cam.lacet) * k; if (Math.abs(cible.lacet - cam.lacet) < .01) cible.lacet = null; }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, L, H);
    for (const e of etoiles) {
      const x = ((e.x * L - cam.lacet * 90 * e.p) % L + L) % L, y = ((e.y * H - cam.tangage * 60 * e.p) % H + H) % H;
      g.fillStyle = encre((sombre ? .5 : .22) * e.p * (doux ? 1 : .75 + .25 * Math.sin(s * 1.7 + e.x * 30)));
      g.beginPath(); g.arc(x, y, e.r, 0, 7); g.fill();
    }

    const pret = [];
    for (const n of noeuds) {
      const a = doux ? 1 : borne((t - n.ne) / 800, 0, 1);
      const v = 1 + 2.2 * (a - 1) ** 3 + 1.2 * (a - 1) ** 2;       // léger dépassement
      for (const c of ['x', 'y', 'z']) n.pos[c] = a >= 1 ? n.pos[c] + (n.cible[c] - n.pos[c]) * .15 : n.cible[c] * v + (c === 'y' && mode !== 'tout' ? haut * (1 - v) : 0);
      n.a = a; n.s = projeter(n.pos);
      pret.push(n);
    }
    const actif = survol ?? choisi;
    const lie = actif ? lignee(actif) : null;
    const fort = n => !lie || lie.has(n.code);

    // liens
    for (const n of pret) for (const code of n.prerequis) {
      const p = parCode.get(code);
      if (!p || !n.a) continue;
      const a = p.s, b = n.s;
      const mx = (a.x + b.x) / 2 + (b.y - a.y) * .08, my = (a.y + b.y) / 2 - (b.x - a.x) * .08;
      const eclaire = lie && lie.has(n.code) && lie.has(p.code);
      const inter = mode === 'tout' && p.domaine !== n.domaine;
      let alpha = (lie ? (eclaire ? 1 : .07) : 1) * Math.min(a.e, b.e) * n.a * (n.plusTard ? .4 : 1) * (inter && !eclaire ? .35 : 1);
      const ouvert = p.etat === 'acquise' && (n.etat === 'acquise' || n.etat === 'cours');
      g.lineWidth = (eclaire ? 2.2 : ouvert ? 1.5 : 1) * Math.min(1.6, b.k + .4);
      g.strokeStyle = ouvert ? teinte(n.teinte, sombre ? 68 : 36, alpha * .75) : n.etat === 'portee' ? teinte(n.teinte, sombre ? 75 : 40, alpha * .55) : encre(alpha * .18);
      g.setLineDash(ouvert ? [] : n.etat === 'portee' ? [6, 7] : [2, 6]);
      g.lineDashOffset = n.etat === 'portee' ? -s * 18 : 0;
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(mx, my, b.x, b.y); g.stroke();
      if (ouvert && !doux && (eclaire || !lie) && (mode !== 'tout' || eclaire)) {
        const u = (s * .28 + hasard(n.code + p.code)) % 1, w = 1 - u;
        g.fillStyle = teinte(n.teinte, sombre ? 88 : 45, alpha);
        g.beginPath(); g.arc(w * w * a.x + 2 * w * u * mx + u * u * b.x, w * w * a.y + 2 * w * u * my + u * u * b.y, 2.2, 0, 7); g.fill();
      }
    }
    g.setLineDash([]);

    const pris = [];                                      // zones de texte déjà occupées
    // noms des domaines dans la galaxie
    if (mode === 'tout') {
      const groupes = new Map();
      for (const n of pret) { const x = groupes.get(n.domaine) ?? { x: 0, y: 0, z: 0, n: 0, t: n.teinte }; x.x += n.pos.x; x.y += n.pos.y; x.z += n.pos.z; x.n++; groupes.set(n.domaine, x); }
      g.textAlign = 'center';
      for (const [code, x] of groupes) {
        const p = projeter({ x: x.x / x.n, y: x.y / x.n - 62, z: x.z / x.n });
        g.font = `700 ${borne(12 * p.k + 4, 10, 20)}px Sora, system-ui, sans-serif`;
        g.fillStyle = teinte(x.t, sombre ? 80 : 30, borne((p.e - .6) * 1.6, .18, .95) * (lie ? .3 : 1));
        const nom = noms[code] ?? code, w = g.measureText(nom).width;
        let y = p.y;
        for (let i = 0; i < 5 && pris.some(b => p.x - w / 2 < b[2] && p.x + w / 2 > b[0] && y - 16 < b[3] && y + 4 > b[1]); i++) y -= 15;
        g.fillText(nom, p.x, y);
        pris.push([p.x - w / 2, y - 16, p.x + w / 2, y + 4]);
      }
    }

    // points, du plus loin au plus proche
    pret.sort((a, b) => a.s.P - b.s.P);
    for (const n of pret) {
      if (!n.a) continue;
      const p = n.s, base = mode === 'tout' ? 8 : 12;
      const r = n.r = Math.max(2.5, base * borne(p.k, .35, 2) * (n.etat === 'acquise' ? 1.15 : .95));
      const flou = (fort(n) ? 1 : .16) * borne((p.e - .55) * 2.2, .25, 1);
      g.globalAlpha = flou * (n.plusTard ? .5 : 1);
      if (n.etat === 'acquise' || n.etat === 'cours' || suggeres.has(n.code)) g.drawImage(lueur(n.teinte), p.x - r * 3, p.y - r * 3, r * 6, r * 6);
      g.beginPath(); g.arc(p.x, p.y, r, 0, 7);
      if (n.etat === 'acquise') {
        const d = g.createRadialGradient(p.x - r * .35, p.y - r * .35, r * .1, p.x, p.y, r);
        d.addColorStop(0, teinte(n.teinte, 97)); d.addColorStop(.45, teinte(n.teinte, sombre ? 70 : 48)); d.addColorStop(1, teinte(n.teinte, sombre ? 32 : 26));
        g.fillStyle = d; g.fill();
      } else {
        g.fillStyle = sombre ? '#081426' : '#f6fbff'; g.fill();
        g.lineWidth = Math.max(1, r * .18);
        g.strokeStyle = n.etat === 'verrou' || n.plusTard ? encre(.32) : teinte(n.teinte, sombre ? 70 : 36);
        if (n.plusTard) g.setLineDash([3, 3]);
        g.stroke(); g.setLineDash([]);
        if (n.etat === 'cours') {
          g.lineWidth = r * .3; g.strokeStyle = teinte(n.teinte, sombre ? 75 : 40);
          g.beginPath(); g.arc(p.x, p.y, r * .58, s * 2.4, s * 2.4 + 4); g.stroke();
        }
        if (n.etat === 'portee' && !n.plusTard) {
          const u = doux ? .4 : (s * .6 + hasard(n.code)) % 1;
          g.lineWidth = 1.2; g.strokeStyle = teinte(n.teinte, sombre ? 75 : 40, (1 - u) * .7);
          g.beginPath(); g.arc(p.x, p.y, r * (1.2 + u), 0, 7); g.stroke();
        }
      }
      if (suggeres.has(n.code) && n.code !== choisi) {
        g.strokeStyle = sombre ? '#fde68a' : '#b45309'; g.lineWidth = 1.8; g.setLineDash([4, 5]); g.lineDashOffset = -s * 14;
        g.beginPath(); g.arc(p.x, p.y, r + 9, 0, 7); g.stroke(); g.setLineDash([]);
      }
      if (n.code === choisi) {
        g.strokeStyle = teinte(n.teinte, sombre ? 85 : 30); g.lineWidth = 2;
        for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(p.x, p.y, r + 8, s * 1.3 + i * 2.094, s * 1.3 + i * 2.094 + 1.2); g.stroke(); }
      }
      g.globalAlpha = 1;
    }

    // noms : les importants d'abord, jamais les uns sur les autres
    g.textAlign = 'center';
    const rang = n => (n.code === actif ? 9 : 0) + (lie?.has(n.code) ? 4 : 0) + (suggeres.has(n.code) ? 3 : 0) + (n.etat === 'acquise' || n.etat === 'cours' ? 1 : 0) + n.s.e;
    for (const n of [...pret].sort((a, b) => rang(b) - rang(a))) {
      if (!n.a || !fort(n)) continue;
      const force = n.code === actif || lie?.has(n.code);
      if (mode === 'tout' && !force && cam.zoom < 1.7 && !suggeres.has(n.code) && n.etat !== 'acquise' && n.etat !== 'cours') continue;   // les noms apparaissent au zoom
      const corps = borne(11 * n.s.k + 3, 10.5, 16);
      g.font = `${n.code === actif ? 700 : 600} ${corps}px Inter, system-ui, sans-serif`;
      const w = g.measureText(n.nom).width + 6, x = n.s.x, y = n.s.y + n.r + corps + 3;
      const boite = [x - w / 2, y - corps, x + w / 2, y + 3];
      if (n.code !== actif && pris.some(b => boite[0] < b[2] && boite[2] > b[0] && boite[1] < b[3] && boite[3] > b[1])) continue;
      pris.push(boite);
      g.globalAlpha = borne((n.s.e - .55) * 2.4, .3, 1) * (n.plusTard ? .5 : 1) * n.a;
      g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = sombre ? 'rgba(4,10,22,.85)' : 'rgba(240,249,255,.9)';
      g.strokeText(n.nom, x, y);
      g.fillStyle = encre(n.etat === 'verrou' ? .6 : .96); g.fillText(n.nom, x, y);
      g.globalAlpha = 1;
    }

    // célébration
    effets = effets.filter(e => t - e.t < 1400);
    for (const e of effets) {
      const u = (t - e.t) / 1400, p = e.n.s;
      if (e.type === 'onde') for (let i = 0; i < 3; i++) {
        const v = u * 1.6 - i * .18;
        if (v > 0 && v < 1) { g.strokeStyle = teinte(e.n.teinte, sombre ? 80 : 40, 1 - v); g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, v * 190, 0, 7); g.stroke(); }
      } else {
        const d = e.v * (1 - (1 - u) ** 3);
        g.fillStyle = teinte(e.n.teinte, sombre ? 80 : 42, 1 - u);
        g.beginPath(); g.arc(p.x + Math.cos(e.a) * d, p.y + Math.sin(e.a) * d + u * u * 40, e.r * (1 - u * .5), 0, 7); g.fill();
      }
    }
  }

  /* ---------- Gestes ---------- */
  let glisse = null, doigts = new Map(), pince = 0;
  const ou = e => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const sous = p => {
    let mieux = null, d = 26;
    for (const n of noeuds) { if (!n.s) continue; const x = Math.hypot(n.s.x - p.x, n.s.y - p.y) - (n.r ?? 0) * .5; if (x < d) { d = x; mieux = n; } }
    return mieux;
  };
  // « vers » : point de l'écran qui doit rester sous le pointeur
  const zoomer = (f, vers) => {
    const z = borne(cible.zoom * f, .5, mode === 'tout' ? 6 : 3), r = z / cible.zoom;
    cible.zoom = z;
    const x = vers ? vers.x - L / 2 : 0, y = vers ? vers.y - H / 2 : 0;
    cible.px = x - (x - cible.px) * r; cible.py = y - (y - cible.py) * r;
  };
  const ecouteurs = {
    pointerdown(e) {
      canvas.setPointerCapture(e.pointerId);
      doigts.set(e.pointerId, ou(e));
      if (doigts.size === 2) { const [a, b] = [...doigts.values()]; pince = Math.hypot(a.x - b.x, a.y - b.y); glisse = null; return; }
      glisse = { ...ou(e), d: 0 }; cam.vl = cam.vt = 0; cible.lacet = null;
    },
    pointermove(e) {
      const p = ou(e);
      if (doigts.has(e.pointerId)) doigts.set(e.pointerId, p);
      if (doigts.size === 2) { const [a, b] = [...doigts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pince) zoomer(d / pince); pince = d; return; }
      if (glisse) {
        const dx = p.x - glisse.x, dy = p.y - glisse.y;
        glisse = { ...p, d: glisse.d + Math.abs(dx) + Math.abs(dy) };
        cam.lacet += dx * .006; cam.tangage = borne(cam.tangage + dy * .004, -.6, .9);
        cam.vl = dx * .002; cam.vt = dy * .001;
      } else if (e.pointerType === 'mouse' && !decor) {
        survol = sous(p)?.code ?? null;
        canvas.style.cursor = survol ? 'pointer' : 'grab';
      }
    },
    pointerup(e) {
      doigts.delete(e.pointerId);
      if (glisse && glisse.d < 8 && !decor) { const n = sous(ou(e)); selectionner(n?.code ?? null); auChoix(n?.code ?? null); }
      glisse = null; pince = 0;
    },
    pointercancel(e) { doigts.delete(e.pointerId); glisse = null; pince = 0; },
    pointerleave() { survol = null; },
  };
  for (const [n, f] of Object.entries(ecouteurs)) canvas.addEventListener(n, f);
  if (!decor) canvas.addEventListener('wheel', e => { e.preventDefault(); zoomer(Math.exp(-e.deltaY * .0013), ou(e)); }, { passive: false });
  image = requestAnimationFrame(dessiner);

  return {
    definir, selectionner, celebrer, zoomer,
    suggerer: codes => { suggeres = new Set(codes); },
    recentrer: () => { selectionner(null); cam.tangage = .2; },
    /** position à l'écran d'un point (utilisé par les tests) */
    position: code => parCode.get(code)?.s,
    detruire() { mort = true; cancelAnimationFrame(image); obs.disconnect(); veille.disconnect(); },
  };
}
