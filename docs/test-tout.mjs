// Lanceur commun des tests de bout en bout (docs/test-e2e*.mjs), un par un (port 9000 partagé).
// Prérequis : `npm i playwright-core peer` à la racine du dépôt (dossier node_modules/, ignoré par git), Chrome
// dans /usr/bin/google-chrome. Le lanceur démarre lui-même le serveur web (8080) et, pour les tests qui ne le
// font pas, le serveur PeerJS local (9000).
// Usage : node docs/test-tout.mjs            → tous les tests
//         node docs/test-tout.mjs ortho      → orthographe seule (1 s, sans navigateur)
//         node docs/test-tout.mjs quiz media → seulement ceux dont le nom contient « quiz » ou « media »
// Les tests marqués MANUEL (micro réel, appareil réel) sont ignorés.
import { spawn } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const docs = path.dirname(fileURLToPath(import.meta.url));
const racine = path.dirname(docs);
const DUREE_MAX = 6 * 60 * 1000;      // au-delà, le test est arrêté et compté en échec
const MANUEL = ['test-e2e-chrome-micro.mjs'];   // demande un vrai micro

const filtres = process.argv.slice(2);
const tests = readdirSync(docs).filter(f => /^test-(e2e.*|ortho)\.mjs$/.test(f) && !MANUEL.includes(f))
  .filter(f => !filtres.length || filtres.some(x => f.includes(x))).sort();

// Photo factice utilisée par test-e2e-joueurs (photo du joueur).
const photo = '/tmp/photo-test.jpg';
if (!existsSync(photo)) writeFileSync(photo, Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64'));

const attendre = ms => new Promise(r => setTimeout(r, ms));
const web = spawn('python3', ['-m', 'http.server', '8080', '--bind', '127.0.0.1'], { cwd: racine, stdio: 'ignore' });
await attendre(800);

let peer = null;
const peerOn = () => new Promise(r => {
  peer = spawn('node', ['-e', "import('peer').then(({PeerServer})=>PeerServer({port:9000,path:'/',host:'127.0.0.1'},()=>console.log('up')))"],
    { cwd: racine, stdio: ['ignore', 'pipe', 'inherit'] });
  peer.stdout.once('data', () => r());
});
const peerOff = async () => { if (peer) { peer.kill(); peer = null; await attendre(400); } };

const resultats = [];
for (const f of tests) {
  const autonome = readFileSync(path.join(docs, f), 'utf8').includes('PeerServer');
  if (!autonome) await peerOn();
  const t0 = Date.now();
  const code = await new Promise(r => {
    let sortie = '';
    const p = spawn('node', [path.join(docs, f)], { cwd: racine });
    p.stdout.on('data', d => sortie += d); p.stderr.on('data', d => sortie += d);
    const minuteur = setTimeout(() => { sortie += '\n[arrêté : trop long]'; p.kill('SIGKILL'); }, DUREE_MAX);
    p.on('close', c => {
      clearTimeout(minuteur);
      // Un test qui écrit « ÉCHEC » / « FAIL » / « KO » sans code de sortie compte aussi comme échec.
      const ko = c !== 0 || /(^|\s)(ÉCHECS? |ECHEC\b|FAIL\b)/m.test(sortie);
      if (ko) console.log('---- ' + f + '\n' + sortie.split('\n').slice(-25).join('\n'));
      r(ko ? (c || 1) : 0);
    });
  });
  await peerOff();
  const s = Math.round((Date.now() - t0) / 1000);
  resultats.push([f, code]);
  console.log((code ? '✗ ' : '✓ ') + f + ' (' + s + ' s)');
}
web.kill();
const ko = resultats.filter(r => r[1]);
console.log('\n' + (resultats.length - ko.length) + '/' + resultats.length + ' tests réussis' + (ko.length ? ' ; échecs : ' + ko.map(r => r[0]).join(', ') : ''));
process.exit(ko.length ? 1 : 0);
