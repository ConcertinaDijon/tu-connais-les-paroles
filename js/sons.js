/* Sons de la TV.
   TCLP.sons.play(kind, ctx, vol) : vol = 0 à 1, facultatif ; kind = good | bad (effets de réponse) | buzzer (P17) | temps (P14) | tic | tac (5 dernières secondes) | applause | rires | huees | tambour | suspense | fanfare | ohnon | bisou | trombone | prout | peutetre | klaxon | woohoo | paillettes | colere | calimero | what (P35) | ding (mot juste au TCLP, P24). Aucun son ne dépasse 3 s (MAX_S).
   Les sons listés dans FICHIERS sont de vrais enregistrements libres de droits (CC0, sources dans sons/SOURCES.md), choisis par LiLoo ;
   les autres sont synthétisés en WebAudio. Si un fichier ne se charge pas (hors ligne, navigateur ancien), la synthèse prend le relais.
   TCLP.sons.preload(ctx) charge les fichiers (appelé au premier son ; docs/sons-wav.mjs l'attend avant de rendre).
   Fonctionne aussi avec un OfflineAudioContext (docs/sons-wav.mjs fabrique des .wav pour écouter les sons hors de la TV). */
(() => {
  let C = null;
  const audioCtx = () => C;
  let buzzWave = null, harpe = null, claps = null, noiseBuf = null;      // caches liés au contexte audio
  // Buzzer de mauvaise réponse : très grave (74 Hz) et rugueux, un coup bref puis un long qui faiblit.
  // BUZZ = force de chaque harmonique, mesurée sur le son modèle choisi par LiLoo (aucun fichier audio dans le dépôt).
  const BUZZ = [100,53,69,23,98,26,7,44,88,56,57,96,84,35,20,70,76,53,21,46,29,22,18,46,54,21,15,47,6,30,35,66,53,51,47,23,34,34,25,50,
    19,30,53,15,18,48,50,24,73,16,19,16,19,14,69,20,19,5,8,28,8,24,28,4,28,13,14,34,15,17,56,40,19,13,11,28,9,11,16,16];
  function buzz(t0, dur, vol, fin) {          // fin = volume à la fin, par rapport au début (0 à 1)
    const c = audioCtx(); if (!c) return;
    if (!buzzWave) {
      const re = new Float32Array(BUZZ.length + 1), im = new Float32Array(BUZZ.length + 1);
      BUZZ.forEach((a, i) => { const ph = Math.PI * i * i / BUZZ.length; re[i + 1] = a * Math.cos(ph); im[i + 1] = a * Math.sin(ph); });
      buzzWave = c.createPeriodicWave(re, im);
    }
    const o = c.createOscillator(), g = c.createGain();
    o.setPeriodicWave(buzzWave); o.frequency.value = 74;
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(vol * fin, t0 + dur - 0.025); g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  // Bonne réponse : une montée de harpe, un « wow ! » de public et quelques applaudissements (tout est synthétisé)
  function wow(t0) {
    const c = audioCtx(); if (!c) return;
    const sortie = c.createGain();
    sortie.gain.setValueAtTime(0.0001, t0); sortie.gain.linearRampToValueAtTime(1.7, t0 + 0.16);
    sortie.gain.setValueAtTime(1.7, t0 + 0.55); sortie.gain.exponentialRampToValueAtTime(0.001, t0 + 1.05);
    sortie.connect(c.destination);
    // deux « formants » qui glissent ou → a → ou : c'est ce qui fait entendre « wow » [début, milieu, fin, volume]
    const voix = c.createGain();
    [[320, 800, 380, 1.5], [650, 1250, 720, 1.1]].forEach(([a, b, z, vol]) => {
      const f = c.createBiquadFilter(), g = c.createGain();
      f.type = 'bandpass'; f.Q.value = 5; g.gain.value = vol;
      f.frequency.setValueAtTime(a, t0); f.frequency.exponentialRampToValueAtTime(b, t0 + 0.38);
      f.frequency.exponentialRampToValueAtTime(z, t0 + 1.0);
      voix.connect(f); f.connect(g); g.connect(sortie);
    });
    [131, 156, 196, 233, 262, 311, 349].forEach((freq, i) => {      // sept personnes, pas tout à fait ensemble
      const o = c.createOscillator(), g = c.createGain(), d = t0 + (i % 3) * 0.03;
      o.type = 'sawtooth'; g.gain.value = 0.09; o.detune.value = (i % 2 ? 1 : -1) * 4 * i;
      o.frequency.setValueAtTime(freq * 0.88, d); o.frequency.exponentialRampToValueAtTime(freq * 1.18, d + 0.4);
      o.frequency.exponentialRampToValueAtTime(freq * 0.92, d + 1.0);
      o.connect(g); g.connect(voix); o.start(d); o.stop(t0 + 1.1);
    });
  }
  // Harpe : montée rapide de cordes pincées qui résonnent ensemble (calculée une fois)
  function harp(t0) {
    const c = audioCtx(); if (!c) return;
    if (!harpe) {
      const sr = c.sampleRate, dur = 1.9;
      harpe = c.createBuffer(1, Math.round(sr * dur), sr);
      const x = harpe.getChannelData(0);
      [261.63, 329.63, 392, 523.25, 659.25, 783.99, 1046.5].forEach((f, n) => {       // do mi sol do mi sol do
        const d = Math.round(sr * n * 0.06);
        for (let k = 1; k <= 7; k++) {            // les harmoniques aiguës s'éteignent plus vite : timbre de corde pincée
          const a = Math.sin(k * Math.PI / 5) / Math.pow(k, 1.5), tau = 0.65 / Math.pow(k, 0.9), w = 2 * Math.PI * f * k / sr;
          for (let i = 0; d + i < x.length; i++) x[d + i] += a * Math.sin(w * i) * Math.exp(-i / (sr * tau)) * Math.min(1, i / (sr * 0.003));
        }
      });
      normaliser(x, 0.9, sr);
    }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = harpe; g.gain.value = 0.6; s.connect(g); g.connect(c.destination); s.start(t0);
  }
  function normaliser(x, pic, sr) {               // volume maximal fixé, fin adoucie
    let m = 0; for (let i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i]));
    const fin = sr * 0.25;
    for (let i = 0; i < x.length; i++) x[i] *= (pic / (m || 1)) * Math.min(1, (x.length - i) / fin);
  }
  // Applaudissements : une trentaine de personnes, chacune avec le timbre de ses mains et son rythme, dans une salle
  function applause(t0) {
    const c = audioCtx(); if (!c) return;
    if (!claps) {
      const sr = c.sampleRate, dur = 1.9;
      claps = c.createBuffer(1, Math.round(sr * dur), sr);
      const x = claps.getChannelData(0);
      for (let p = 0; p < 32; p++) {
        const f = 700 + Math.random() * 1800, r = Math.exp(-Math.PI * f / (1.6 * sr)), a1 = 2 * r * Math.cos(2 * Math.PI * f / sr);
        const loin = 0.25 + Math.random() * 0.75, rythme = 0.19 + Math.random() * 0.09;
        for (let t = Math.random() * 0.25; t < dur - 0.3; t += rythme * (0.9 + Math.random() * 0.2)) {
          const force = loin * (0.7 + Math.random() * 0.3) * Math.min(1, t / 0.3 + 0.35) * Math.min(1, (dur - t) / 0.8);
          const i0 = Math.round(t * sr), tau = sr * (0.002 + Math.random() * 0.003);
          let y1 = 0, y2 = 0;                     // un claquement = souffle très bref qui résonne (la paume des mains)
          for (let i = 0; i < sr * 0.04 && i0 + i < x.length; i++) {
            const y = (Math.random() * 2 - 1) * Math.exp(-i / tau) + a1 * y1 - r * r * y2;
            y2 = y1; y1 = y;
            x[i0 + i] += y * force * (1 - r);
          }
        }
      }
      // l'écho de la salle : quelques réflexions qui lient les claquements entre eux
      for (const [ms, k] of [[17, .35], [29, .3], [43, .25], [61, .2], [89, .15]]) {
        const d = Math.round(sr * ms / 1000);
        for (let i = x.length - 1; i >= d; i--) x[i] += x[i - d] * k;
      }
      normaliser(x, 0.9, sr);
    }
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = claps; g.gain.value = 0.75; s.connect(g); g.connect(c.destination); s.start(t0);
  }
  function victoire(t0) {
    harp(t0); wow(t0 + .45); applause(t0 + .7);
  }
  function noise(c) {
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  // Foule de voix : n oscillateurs « gorge » passés dans des formants (voyelle), avec glissement de hauteur
  // form = [[fréquence début, fréquence fin, Q, gain]], pitch = [rapport début, milieu, fin], env(g, t0, i) = enveloppe d'une voix
  function crowd(c, t0, dur, { n, f0, spread, form, pitch, amp, env, wave }) {
    const out = c.createGain(); out.gain.value = amp; out.connect(c.destination);
    const bus = c.createGain();
    for (const [fa, fb, q, g] of form) {
      const bp = c.createBiquadFilter(), gg = c.createGain(); bp.type = 'bandpass'; bp.Q.value = q; gg.gain.value = g;
      bp.frequency.setValueAtTime(fa, t0); bp.frequency.exponentialRampToValueAtTime(fb, t0 + dur * .8);
      bus.connect(bp); bp.connect(gg); gg.connect(out);
    }
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(), g = c.createGain(), f = f0 * (1 + rnd(-spread, spread)), d = t0 + rnd(0, .12);
      o.type = wave || 'sawtooth';
      o.frequency.setValueAtTime(f * pitch[0], d); o.frequency.exponentialRampToValueAtTime(f * pitch[1], d + dur * .4); o.frequency.exponentialRampToValueAtTime(f * pitch[2], t0 + dur);
      g.gain.value = 0; env(g, d, i);
      o.connect(g); g.connect(bus); o.start(d); o.stop(t0 + dur + .1);
    }
  }
  const swell = (a, s, r, dur, peak = .12) => (g, d) => { g.gain.setValueAtTime(0.0001, d); g.gain.linearRampToValueAtTime(peak, d + a); g.gain.setValueAtTime(peak, d + a + s); g.gain.linearRampToValueAtTime(0.0001, d + Math.min(dur, a + s + r)); };
  const SFX = {
    applause: (c, t) => { applause(t); applause(t + .9); },
    ding: (c, t) => {                                       // mot juste (P24) : petite clochette, partiels inharmoniques
      const out = c.createGain(); out.gain.value = .5; out.connect(c.destination);
      [[1, .6, .8], [2.76, .22, .45], [5.4, .1, .2]].forEach(([r, v, d]) => {
        const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1568 * r;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
        o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02);
      });
    },
    bisou: (c, t) => {                                      // secours : petit « smack » (souffle aspiré puis claquement)
      const n = noise(c), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(1500, t); bp.frequency.exponentialRampToValueAtTime(3500, t + .16);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .14); g.gain.linearRampToValueAtTime(1.6, t + .155); g.gain.exponentialRampToValueAtTime(0.001, t + .24);
      n.connect(bp); bp.connect(g); g.connect(c.destination); n.start(t); n.stop(t + .26);
    },
    rires: (c, t) => crowd(c, t, 2.2, { n: 9, f0: 210, spread: .45, form: [[800, 700, 5, 1.3], [1250, 1100, 6, .8]], pitch: [1.1, 1, .85], amp: 3.4,
      env: g => { const d0 = t + rnd(0, .25), step = rnd(.15, .21); for (let k = 0, tt = d0; tt < t + 2; k++, tt += step * rnd(.9, 1.1)) { const p = .14 * Math.max(.25, 1 - k * .07); g.gain.setTargetAtTime(p, tt, .008); g.gain.setTargetAtTime(0.0001, tt + .07, .025); } } }),
    huees: (c, t) => crowd(c, t, 2.1, { n: 12, f0: 115, spread: .35, form: [[300, 280, 4, 1.6], [750, 650, 6, .6]], pitch: [1, 1.03, .82], amp: 1.8, env: swell(.35, 1.1, .6, 2.1) }),
    ohnon: (c, t) => crowd(c, t, 1.7, { n: 10, f0: 190, spread: .4, form: [[500, 400, 5, 1.4], [850, 750, 6, .7]], pitch: [1.18, 1.05, .72], amp: 1.8, env: swell(.12, .7, .8, 1.7) }),
    tambour: (c, t) => {                                    // roulement de caisse claire qui monte, puis cymbale + grosse caisse
      const out = c.createGain(); out.gain.value = .36; out.connect(c.destination);
      const n = noise(c), bp = c.createBiquadFilter(), g = c.createGain(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = .8;
      n.connect(bp); bp.connect(g); g.connect(out); g.gain.value = 0;
      for (let tt = 0, k = 0; tt < 1.65; tt += .045, k++) { const p = .12 + .55 * (tt / 1.65); g.gain.setValueAtTime(p * rnd(.8, 1), t + tt); g.gain.setTargetAtTime(p * .15, t + tt + .005, .012); }
      g.gain.setValueAtTime(0, t + 1.67); n.start(t); n.stop(t + 3);
      const cy = noise(c), hp = c.createBiquadFilter(), cg = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 5000;
      cy.connect(hp); hp.connect(cg); cg.connect(out); cg.gain.setValueAtTime(0.0001, t); cg.gain.setValueAtTime(.7, t + 1.7); cg.gain.exponentialRampToValueAtTime(0.001, t + 2.95); cy.start(t); cy.stop(t + 3);
      const k = c.createOscillator(), kg = c.createGain(); k.frequency.setValueAtTime(110, t + 1.7); k.frequency.exponentialRampToValueAtTime(45, t + 2.05);
      kg.gain.setValueAtTime(0.0001, t); kg.gain.setValueAtTime(1, t + 1.7); kg.gain.exponentialRampToValueAtTime(0.001, t + 2.35); k.connect(kg); kg.connect(out); k.start(t); k.stop(t + 2.45);
    },
    suspense: (c, t) => {                                   // cordes graves dissonantes, trémolo, crescendo
      const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1600, t + 2.6);
      out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(2.4, t + 2.4); out.gain.linearRampToValueAtTime(0.0001, t + 2.9);
      const trem = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 9; lg.gain.value = .5; trem.gain.value = .5;
      lfo.connect(lg); lg.connect(trem.gain); lfo.start(t); lfo.stop(t + 2.95);
      out.connect(lp); lp.connect(trem); trem.connect(c.destination);
      [55, 58.27, 82.41, 87.31, 116.54].forEach(f => [-7, 0, 7].forEach(dt => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt; g.gain.value = .06; o.connect(g); g.connect(out); o.start(t); o.stop(t + 2.95); }));
    },
    fanfare: (c, t) => {                                    // cuivres : ta-ta-ta-taaa (sol sol sol do)
      const out = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; out.gain.value = 1.6; out.connect(lp); lp.connect(c.destination);
      [[0, .13, 392], [.17, .13, 392], [.34, .13, 392], [.51, 1, 523.25]].forEach(([d, len, f]) => [1, 1.26, 1.5].forEach(r => {
        const o = c.createOscillator(), g = c.createGain(), s0 = t + d; o.type = 'sawtooth'; o.frequency.value = f * r;
        g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(.16, s0 + .025); g.gain.setValueAtTime(.13, s0 + len - .03); g.gain.linearRampToValueAtTime(0.0001, s0 + len + .06);
        o.connect(g); g.connect(out); o.start(s0); o.stop(s0 + len + .1);
      }));
    },
    buzzer: (c, t) => {                                     // buzz d'un joueur (P17) : « ding-ding » vif de jeu télévisé
      const out = c.createGain(); out.gain.value = .55; out.connect(c.destination);
      [[0, 1318.5], [.16, 1760]].forEach(([d, f]) => [1, 2.01].forEach((r, k) => {
        const o = c.createOscillator(), g = c.createGain(), s0 = t + d; o.type = k ? 'sine' : 'triangle'; o.frequency.value = f * r;
        g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(k ? .12 : .5, s0 + .008); g.gain.exponentialRampToValueAtTime(0.001, s0 + .6);
        o.connect(g); g.connect(out); o.start(s0); o.stop(s0 + .65);
      }));
    },
    temps: (c, t) => {                                      // temps écoulé (P14, puis 01/01/2027) : un seul biiiip ; l'urgence est donnée avant par le tic-tac
      const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 660;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(.17, t + .01); g.gain.setValueAtTime(.15, t + .78); g.gain.linearRampToValueAtTime(0.0001, t + .8);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .82);
    },
    tic: (c, t) => toc(c, t, 1900),                         // horloge des 5 dernières secondes (demande de LiLoo, 01/01/2027)
    tac: (c, t) => toc(c, t, 1250),
    trombone: (c, t) => {                                   // trombone triste : wah wah wah waaah
      const out = c.createGain(); out.gain.value = .95; out.connect(c.destination);
      [[0, .45, 233.08], [.5, .45, 220], [1, .45, 207.65], [1.5, 1.1, 196]].forEach(([d, len, f], i) => {
        const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), s0 = t + d; o.type = 'sawtooth'; o.frequency.value = f;
        lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(350, s0); lp.frequency.linearRampToValueAtTime(1400, s0 + .12); lp.frequency.linearRampToValueAtTime(500, s0 + len);
        if (i === 3) { const v = c.createOscillator(), vg = c.createGain(); v.frequency.value = 6; vg.gain.value = 6; v.connect(vg); vg.connect(o.frequency); v.start(s0 + .3); v.stop(s0 + len); }
        g.gain.setValueAtTime(0.0001, s0); g.gain.linearRampToValueAtTime(.5, s0 + .05); g.gain.linearRampToValueAtTime(0.0001, s0 + len);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(s0); o.stop(s0 + len + .05);
      });
    },
    // Secours des réactions de P35, si le fichier manque
    prout: (c, t) => glisse(c, t, 'sawtooth', [[0, 95], [.25, 70], [.55, 88], [.9, 48]], .5, 420, 26),
    peutetre: (c, t) => glisse(c, t, 'triangle', [[0, 190], [.35, 175], [.6, 200], [1, 260]], .5, 700),
    klaxon: (c, t) => { [0, .28].forEach((d, i) => [370, 466].forEach(f => glisse(c, t + d, 'square', [[0, f], [i ? .5 : .18, f]], .16, 2200))); },
    woohoo: (c, t) => { glisse(c, t, 'triangle', [[0, 330], [.3, 520]], .5, 1500); glisse(c, t + .36, 'triangle', [[0, 520], [.25, 880], [.8, 620]], .5, 1800); },
    paillettes: (c, t) => { for (let i = 0; i < 16; i++) glisse(c, t + i * .09, 'sine', [[0, 1400 + (i * 367) % 1900], [.35, 1400 + (i * 367) % 1900]], .16, 9000); },
    colere: (c, t) => glisse(c, t, 'sawtooth', [[0, 85], [.5, 130], [1.1, 75]], .6, 900, 32),
    calimero: (c, t) => { [[0, 620, 520], [.35, 560, 470], [.7, 520, 380]].forEach(([d, a, z]) => glisse(c, t + d, 'triangle', [[0, a], [.3, z]], .4, 1600)); },
    what: (c, t) => { glisse(c, t, 'sawtooth', [[0, 180], [.2, 170]], .4, 900); glisse(c, t + .3, 'sawtooth', [[0, 190], [.45, 390]], .45, 1300); }
  };
  // Battement d'horloge : un claquement de bois très bref, avec un peu de corps dans le grave
  function toc(c, t, f) {
    [[f, .9, .05, 'triangle'], [f * 2.3, .35, .02, 'square'], [f / 4, .5, .07, 'sine']].forEach(([h, v, d, type]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(h, t); o.frequency.exponentialRampToValueAtTime(h * .7, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + .002); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + .01);
    });
  }
  // Une note qui suit des points [seconde, fréquence], filtrée ; trem = tremblement (Hz)
  function glisse(c, t, type, pts, vol, coupe, trem) {
    const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(), fin = pts[pts.length - 1][0];
    o.type = type; o.frequency.setValueAtTime(pts[0][1], t); pts.slice(1).forEach(([d, f]) => o.frequency.exponentialRampToValueAtTime(f, t + d));
    lp.type = 'lowpass'; lp.frequency.value = coupe; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + .02);
    g.gain.setValueAtTime(vol, t + fin * .7); g.gain.linearRampToValueAtTime(0.0001, t + fin);
    if (trem) { const l = c.createOscillator(), lg = c.createGain(), v = c.createGain(); l.type = 'square'; l.frequency.value = trem; lg.gain.value = .45; v.gain.value = .55; l.connect(lg); lg.connect(v.gain); o.connect(lp); lp.connect(v); v.connect(g); l.start(t); l.stop(t + fin + .05); }
    else { o.connect(lp); lp.connect(g); }
    g.connect(c.destination); o.start(t); o.stop(t + fin + .05);
  }
  // Enregistrements : kind -> fichier (dans sons/). Volume déjà égalisé à l'export (ffmpeg loudnorm), VOL_FICHIER ajuste l'ensemble.
  const FICHIERS = { applause: 'applause.mp3', rires: 'rires.mp3', huees: 'huees.mp3', tambour: 'tambour.mp3', suspense: 'suspense.mp3', fanfare: 'fanfare.mp3', ohnon: 'ohnon.mp3', bisou: 'bisou.mp3', jingle: 'jingle.mp3',
    prout: 'prout.mp3', peutetre: 'peutetre.mp3', klaxon: 'klaxon.mp3', woohoo: 'woohoo.mp3', paillettes: 'paillettes.mp3', colere: 'colere.mp3', calimero: 'calimero.mp3', what: 'what.mp3' };
  const VOL_FICHIER = .9, MAX_S = 3;
  let bufs = {}, bufsCtx = null, chargement = null;
  const decoder = (ctx, a) => new Promise((ok, ko) => { const p = ctx.decodeAudioData(a, ok, ko); if (p && p.catch) p.catch(ko); });
  const charger = (ctx, k) => fetch(new URL('sons/' + FICHIERS[k], location.href)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then(a => decoder(ctx, a)).then(b => { if (bufsCtx === ctx) bufs[k] = b; })
    .catch(e => console.warn('son ' + k + ' non chargé, synthèse à la place', e));
  function preload(ctx) {
    if (!ctx) return Promise.resolve();
    if (bufsCtx === ctx && chargement) return chargement;
    bufsCtx = ctx; bufs = {}; persoBufs = {}; Object.keys(perso).forEach(k => decoderPerso(ctx, k));
    chargement = Promise.all(Object.keys(FICHIERS).map(k => charger(ctx, k)));
    return chargement;
  }
  /* Sons enregistrés par LiLoo (P35) : {kind: 'data:audio/…;base64,…'}, envoyés par la télécommande, jamais écrits dans le dépôt.
     Ils passent avant le fichier d'origine ; un enregistrement illisible par ce navigateur est ignoré. */
  let perso = {}, persoBufs = {};
  const octets = url => { const b = atob(url.slice(url.indexOf(',') + 1)), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
  function decoderPerso(ctx, k) {
    const src = perso[k];
    return Promise.resolve().then(() => decoder(ctx, octets(src))).then(b => { if (bufsCtx === ctx && perso[k] === src) persoBufs[k] = b; }).catch(e => console.warn('enregistrement ' + k + ' illisible, son d\'origine', e));
  }
  function setPerso(map) {
    perso = {}; persoBufs = {};
    for (const [k, v] of Object.entries(map || {})) if (FICHIERS[k] && /^data:audio\//.test(v)) perso[k] = v;
    return bufsCtx ? Promise.all(Object.keys(perso).map(k => decoderPerso(bufsCtx, k))) : Promise.resolve();
  }
  // Téléphone d'un joueur (P36) : ne charge que le son demandé, puis le joue. src = enregistrement de LiLoo, ou rien
  async function jouerSeul(kind, ctx, src) {
    if (!FICHIERS[kind] && !SFX[kind]) return;
    if (bufsCtx !== ctx) { bufsCtx = ctx; bufs = {}; persoBufs = {}; perso = {}; chargement = Promise.resolve(); }
    if (src && /^data:audio\//.test(src)) { if (perso[kind] !== src || !persoBufs[kind]) { perso[kind] = src; delete persoBufs[kind]; await decoderPerso(ctx, kind); } }
    else { delete perso[kind]; delete persoBufs[kind]; }
    if (!persoBufs[kind] && FICHIERS[kind] && !bufs[kind]) await charger(ctx, kind);
    play(kind, ctx);
  }
  function jouerFichier(ctx, b, t) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = VOL_FICHIER;
    s.connect(g); g.connect(ctx.destination); s.start(t);
    if (b.duration > MAX_S + .1) {                        // fichier remplacé par un son trop long : coupé en fondu à 3 s
      g.gain.setValueAtTime(VOL_FICHIER, t + MAX_S - .5); g.gain.linearRampToValueAtTime(0.0001, t + MAX_S); s.stop(t + MAX_S);
    }
  }
  // vol (0 à 1, facultatif) : volume de ce son. Les synthèses se branchent sur c.destination : on leur donne un contexte dont la sortie est réglée.
  function regle(ctx, vol) {
    const g = ctx.createGain(); g.gain.value = Math.max(0, Math.min(1, vol)); g.connect(ctx.destination);
    return new Proxy(ctx, { get: (o, k) => { if (k === 'destination') return g; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; } });
  }
  function play(kind, ctx, vol) {
    if (!ctx) return;
    if (ctx !== C) { C = ctx; buzzWave = harpe = claps = noiseBuf = null; }
    if (bufsCtx !== ctx) preload(ctx);
    const t = ctx.currentTime + 0.05, reel = ctx;
    try {
      if (vol != null && vol < 1) C = ctx = regle(ctx, vol);
      if ((persoBufs[kind] || bufs[kind]) && bufsCtx === reel) jouerFichier(ctx, persoBufs[kind] || bufs[kind], t);
      else if (kind === 'good') victoire(t);
      else if (kind === 'bad') { buzz(t, .135, .6, .9); buzz(t + .17, .53, .65, .45); }     // bê ... bêêêê
      else if (kind === 'jingle') SFX.fanfare(ctx, t);                                    // secours si jingle.mp3 manque
      else if (SFX[kind]) SFX[kind](ctx, t);
    } catch (e) { console.warn(e); } finally { C = reel; }
  }
  TCLP.sons = { play, preload, setPerso, jouerSeul, perso: () => Object.keys(persoBufs), loaded: k => !!bufs[k] && !!bufsCtx, fichiers: () => Object.assign({}, FICHIERS), has: k => k === 'good' || k === 'bad' || !!SFX[k], kinds: () => ['good', 'bad', ...Object.keys(SFX)] };
})();
