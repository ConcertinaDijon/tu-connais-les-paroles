/* Tableau souvenir de la soirée : dessiné sur place (canvas), sans rien envoyer sur Internet. Utilisé par les joueurs et l'animateur.
   fin = {at, nom, date, sub, rows: [{id, pseudo, avatar, score, sc, rang}], prix: [{ico, t, qui, v}], chiffres: [texte], equipes: [{nom, score}]} (finVue dans js/animateur/sessions.js).
   creer(fin, src(row), type) → adresse data: ('url') ou fichier ('image', 'pdf') ; depuis(adresse, type) → fichier ; partager(fichier) → message. */
window.TCLP_SOUVENIR = (function () {
  const W = 1080, M = 60, POLICE = 'system-ui,-apple-system,"Segoe UI",Roboto,"Noto Color Emoji",sans-serif';
  const charge = u => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = u; });
  const pts = n => String(Math.round((n || 0) * 10) / 10).replace('.', ',');

  async function dessine(fin, src) {
    const im = new Map(await Promise.all(fin.rows.map(async r => [r.id, await charge(src(r))])));
    const top = fin.rows.slice(0, 3), reste = fin.rows.slice(3), lp = Math.ceil(fin.prix.length / 2);
    const eqs = (fin.equipes || []).length > 1 ? '👥 ' + fin.equipes.map(t => t.nom + ' ' + pts(t.score)).join(' · ') : '';
    const H = 300 + (top.length ? 470 : 0) + reste.length * 84 + (reste.length ? 30 : 0) + (lp ? 80 + lp * 170 : 0) + 170 + (eqs ? 56 : 0);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), f = g.createLinearGradient(0, 0, W, H);
    f.addColorStop(0, '#3b1a6e'); f.addColorStop(.5, '#1b1236'); f.addColorStop(1, '#5a1648'); g.fillStyle = f; g.fillRect(0, 0, W, H);
    ['#ff5cae', '#2fd8f5', '#ffb627', '#a98bff', '#2ee88f'].forEach((k, j) => { g.fillStyle = k; g.globalAlpha = .55; for (let i = 0; i < 12; i++) g.fillRect((i * 97 + j * 53) % W, (i * 41 + j * 29) % 250, 12, 12); g.globalAlpha = 1; });
    // texte réduit (puis coupé) pour tenir dans la largeur
    const txt = (t, x, y, taille, { gras = 700, coul = '#fff', al = 'left', max = W - 2 * M } = {}) => {
      t = String(t); g.textAlign = al; g.fillStyle = coul;
      do { g.font = `${gras} ${taille}px ${POLICE}`; } while (g.measureText(t).width > max && (taille -= 2) > 18);
      if (g.measureText(t).width > max) { while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1); t += '…'; }
      g.fillText(t, x, y);
    };
    const boite = (x, y, w, h, coul) => { const r = 24; g.fillStyle = coul; g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.fill(); };
    const rond = (r, x, y, d, bord) => { const i = im.get(r.id); g.save(); g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.fillStyle = '#fff'; g.fill(); g.clip(); if (i) g.drawImage(i, x - d / 2, y - d / 2, d, d); g.restore(); if (bord) { g.lineWidth = 8; g.strokeStyle = bord; g.beginPath(); g.arc(x, y, d / 2, 0, 7); g.stroke(); } };
    const jour = TCLP.dateFr(fin.date || fin.at);
    txt('🎤 Tu connais les paroles ?', W / 2, 90, 44, { al: 'center', coul: '#ffd166' });
    txt('Merci à toutes et à tous !', W / 2, 175, 70, { al: 'center', gras: 900 });
    txt(fin.nom ? fin.nom + ' · ' + jour : 'Soirée du ' + jour + (fin.sub ? ' · ' + fin.sub : ''), W / 2, 235, 34, { al: 'center', gras: 500, coul: '#e4dcf7' });
    let y = 290;
    if (top.length) {
      const col = ['#ffd166', '#d5dbe6', '#e0975a'], med = ['🥇', '🥈', '🥉'], X = top.length === 1 ? [W / 2] : top.length === 2 ? [350, 730] : [W / 2, 220, 860];
      top.forEach((r, i) => { const d = i ? 200 : 260, yy = y + 150 + (i ? 45 : 0), k = Math.min(r.rang, 3) - 1; rond(r, X[i], yy, d, col[k]);
        txt(med[k] + ' ' + r.pseudo, X[i], yy + d / 2 + 56, 42, { al: 'center', gras: 900, max: 310 }); txt(pts(r.score) + (r.score > 1 ? ' points' : ' point'), X[i], yy + d / 2 + 104, 38, { al: 'center', coul: '#ffd166' }); });
      y += 470;
    }
    reste.forEach(r => { boite(M, y, W - 2 * M, 72, 'rgba(255,255,255,.1)'); txt(r.rang + '.', M + 24, y + 48, 32, { coul: '#e4dcf7', max: 60 }); rond(r, M + 116, y + 36, 58);
      txt(r.pseudo, M + 164, y + 48, 34, { max: 330 }); if (r.sc) txt(`🎧 ${pts(r.sc.blind)}   📝 ${pts(r.sc.lyrics)}   🎤 ${pts(r.sc.karaoke)}`, 800, y + 47, 27, { al: 'right', gras: 500, coul: '#e4dcf7', max: 330 });
      txt(pts(r.score) + (r.score > 1 ? ' pts' : ' pt'), W - M - 24, y + 48, 34, { al: 'right', coul: '#ffd166', max: 170 }); y += 84; });
    if (reste.length) y += 30;
    if (lp) {
      txt('🏅 Les meilleurs de la soirée', W / 2, y + 44, 42, { al: 'center', gras: 900 }); y += 80;
      const w = (W - 2 * M - 24) / 2;
      fin.prix.forEach((p, i) => { const x = M + (i % 2) * (w + 24), yy = y + Math.floor(i / 2) * 170; boite(x, yy, w, 150, 'rgba(255,255,255,.12)');
        txt(p.ico, x + 24, yy + 92, 56); txt(p.t, x + 110, yy + 44, 26, { gras: 600, coul: '#ffd166', max: w - 130 }); txt(p.qui, x + 110, yy + 88, 36, { gras: 900, max: w - 130 }); txt(p.v, x + 110, yy + 126, 24, { gras: 500, coul: '#e4dcf7', max: w - 130 }); });
      y += lp * 170;
    }
    if (eqs) { txt(eqs, W / 2, y + 56, 34, { al: 'center', coul: '#ffd166' }); y += 56; }
    txt(fin.chiffres.join(' · '), W / 2, y + 60, 32, { al: 'center' });
    txt('À bientôt pour une nouvelle soirée ! 🎶', W / 2, y + 115, 32, { al: 'center', gras: 500, coul: '#e4dcf7' });
    return c.toDataURL('image/jpeg', .88);
  }

  const octets = u => Uint8Array.from(atob(u.split(',')[1]), x => x.charCodeAt(0));
  // PDF d'une page contenant l'image (format A4 en largeur, hauteur suivant l'image)
  function pdf(jpg, w, h) {
    const enc = new TextEncoder(), bouts = [], pos = []; let n = 0;
    const met = x => { const b = typeof x === 'string' ? enc.encode(x) : x; bouts.push(b); n += b.length; };
    const PW = 595, PH = Math.round(PW * h / w), page = `q ${PW} 0 0 ${PH} 0 0 cm /I Do Q`;
    met('%PDF-1.4\n');
    const obj = (i, t, flux) => { pos[i] = n; met(`${i} 0 obj\n${t}\n`); if (flux) { met('stream\n'); met(flux); met('\nendstream\n'); } met('endobj\n'); };
    obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
    obj(3, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>`);
    obj(4, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>`, jpg);
    obj(5, `<</Length ${page.length}>>`, page);
    const x = n;
    met('xref\n0 6\n0000000000 65535 f \n' + [1, 2, 3, 4, 5].map(i => String(pos[i]).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
    return new Blob(bouts, { type: 'application/pdf' });
  }
  async function depuis(u, type) {
    const j = octets(u);
    if (type !== 'pdf') return new File([j], 'souvenir-soiree.jpg', { type: 'image/jpeg' });
    const i = await charge(u); return new File([pdf(j, i.naturalWidth, i.naturalHeight)], 'souvenir-soiree.pdf', { type: 'application/pdf' });
  }
  async function creer(fin, src, type) {
    if (!fin.rows.length) throw new Error('aucun joueur à afficher');
    const u = await dessine(fin, src); return type === 'url' ? u : depuis(u, type);
  }
  // Menu de partage du téléphone quand il accepte les fichiers, sinon téléchargement
  async function partager(f) {
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: 'Souvenir de la soirée' }); return '✓ C\'est fait.'; }
      catch (e) { if (e.name === 'AbortError') return ''; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return '✓ Enregistré dans les téléchargements : ' + f.name;
  }
  return { creer, depuis, partager };
})();
