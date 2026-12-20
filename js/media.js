/* Stockage local des fichiers audio/vidéo importés (IndexedDB) + envoi téléphone → TV.
   Utilisé par la télécommande (garde une copie pour pouvoir réenvoyer) et par la TV (lecture).
   Les fichiers ne quittent jamais le réseau local : ni serveur, ni export JSON. */
TCLP.media = (() => {
  const DB = 'tclp-media', STORE = 'files';
  const CHUNK = 48 * 1024;                 // taille d'un morceau envoyé par PeerJS
  const MAX = 300 * 1024 * 1024;           // taille maximale acceptée par fichier (octets)
  let dbp = null;
  const db = () => dbp || (dbp = new Promise((ok, ko) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error);
  }));
  const tx = (mode, fn) => db().then(d => new Promise((ok, ko) => {
    const t = d.transaction(STORE, mode), out = fn(t.objectStore(STORE));
    t.oncomplete = () => ok(out && 'result' in out ? out.result : undefined); t.onerror = () => ko(t.error); t.onabort = () => ko(t.error);
  }));
  const put = (id, blob) => tx('readwrite', s => { s.put(blob, id); });
  const get = id => tx('readonly', s => s.get(id));
  const del = id => tx('readwrite', s => { s.delete(id); });
  const keys = () => tx('readonly', s => s.getAllKeys());

  const isVideo = f => /^video\//.test(f.type) || /\.(mp4|m4v|webm|mov|mkv)$/i.test(f.name || '');
  const kindOf = f => (isVideo(f) ? 'video' : 'audio');

  /* Envoie un blob par une connexion PeerJS, avec contrôle du débit. onProgress(octetsEnvoyés). */
  async function sendBlob(conn, id, blob, meta, onProgress) {
    conn.send({ t: 'mediaStart', id, name: meta.name, mime: blob.type || meta.mime || '', size: blob.size });
    const dc = conn.dataChannel;
    for (let off = 0; off < blob.size; off += CHUNK) {
      if (!conn.open) throw new Error('connexion perdue');
      const buf = await blob.slice(off, off + CHUNK).arrayBuffer();
      while (dc && dc.bufferedAmount > 1024 * 1024) await new Promise(r => setTimeout(r, 30));
      conn.send({ t: 'mediaChunk', id, off, buf });
      if (onProgress && (off / CHUNK) % 20 === 0) onProgress(off);
    }
    conn.send({ t: 'mediaEnd', id });
    if (onProgress) onProgress(blob.size);
  }

  return { put, get, del, keys, kindOf, sendBlob, MAX, CHUNK };
})();
