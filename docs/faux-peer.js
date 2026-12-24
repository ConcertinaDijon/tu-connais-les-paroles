// Faux PeerJS pour les tests sans serveur : les pages d'un même contexte se parlent par BroadcastChannel.
(() => {
  const bus = new BroadcastChannel('faux-peer'), peers = new Map(), conns = new Map();
  const emit = (o, ev, x) => (o._h[ev] || []).forEach(f => f(x));
  class O { constructor() { this._h = {}; } on(e, f) { (this._h[e] = this._h[e] || []).push(f); return this; } once(e, f) { return this.on(e, f); } off() {} }
  class Conn extends O {
    constructor(id, me, peer) { super(); this.id = id; this.me = me; this.peer = peer; this.open = false; this.metadata = {}; conns.set(id + me, this); }
    send(d) { bus.postMessage({ k: 'data', to: this.peer, id: this.id, d: JSON.parse(JSON.stringify(d)) }); }
    close() { this.open = false; }
  }
  window.Peer = class extends O {
    constructor(id) { super(); this.id = typeof id === 'string' ? id : 'p' + Math.random().toString(36).slice(2); this.open = false; this.destroyed = false; this.disconnected = false; peers.set(this.id, this);
      setTimeout(() => { this.open = true; emit(this, 'open', this.id); }, 30); }
    connect(to) { const c = new Conn(Math.random().toString(36).slice(2), this.id, to); bus.postMessage({ k: 'connect', to, from: this.id, id: c.id }); return c; }
    destroy() { this.destroyed = true; } reconnect() {} disconnect() {}
  };
  bus.onmessage = ({ data: m }) => {
    const p = peers.get(m.to); if (!p || p.destroyed) return;
    if (m.k === 'connect') { const c = new Conn(m.id, m.to, m.from); emit(p, 'connection', c); setTimeout(() => { c.open = true; emit(c, 'open'); bus.postMessage({ k: 'opened', to: m.from, id: m.id }); }, 20); return; }
    const c = conns.get(m.id + m.to); if (!c) return;
    if (m.k === 'opened') { c.open = true; emit(c, 'open'); } else emit(c, 'data', m.d);
  };
})();
