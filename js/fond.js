/* Minuteries à l'heure quand l'onglet de l'animateur est en arrière-plan (il joue dans un autre onglet).
   Un onglet caché voit ses minuteries ralenties par le navigateur : chacune est donc doublée par un Web Worker,
   qui n'est pas ralenti. La première des deux qui sonne exécute la fonction, une seule fois.
   À charger avant les autres scripts. Sans Worker, les minuteries du navigateur restent telles quelles.
   Limite : un onglet entièrement suspendu par le système (Safari iPhone) n'exécute rien, Worker compris. */
(() => {
  let w;
  try {
    const code = 'const t={};onmessage=e=>{const[op,id,ms,rep]=e.data;if(op==="stop"){clearTimeout(t[id]);delete t[id];return}' +
      't[id]=(rep?setInterval:setTimeout)(()=>{if(!rep)delete t[id];postMessage(id)},ms)}';
    w = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
  } catch (e) { return; }
  const natif = { setTimeout: window.setTimeout.bind(window), setInterval: window.setInterval.bind(window), clear: window.clearTimeout.bind(window) };
  const actives = new Map();
  let suivant = 1e9;                                     // loin des identifiants du navigateur
  function sonne(id) {
    const m = actives.get(id); if (!m) return;
    if (m.rep) {                                         // répétition : la 2e sonnerie du même tour est ignorée
      const t = performance.now(); if (t - m.dernier < m.ms * 0.7) return; m.dernier = t;
    } else arrete(id);
    m.f(...m.args);
  }
  function arrete(id) {
    const m = actives.get(id); if (!m) return natif.clear(id);
    actives.delete(id); natif.clear(m.n); w.postMessage(['stop', id]);
  }
  function cree(rep, f, ms, args) {
    if (typeof f !== 'function') return (rep ? natif.setInterval : natif.setTimeout)(f, ms, ...args);
    const id = suivant++; ms = Math.max(Number(ms) || 0, rep ? 10 : 0);
    const m = { f, args, ms, rep, dernier: performance.now() };
    actives.set(id, m);
    m.n = (rep ? natif.setInterval : natif.setTimeout)(() => sonne(id), ms);
    w.postMessage(['start', id, ms, rep]);
    return id;
  }
  w.onmessage = e => sonne(e.data);
  window.setTimeout = (f, ms, ...args) => cree(false, f, ms, args);
  window.setInterval = (f, ms, ...args) => cree(true, f, ms, args);
  window.clearTimeout = window.clearInterval = arrete;
})();
