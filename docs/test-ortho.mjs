// Tests unitaires de l'orthographe souple (P25), sans navigateur : node docs/test-ortho.mjs
// Blind test (TCLP.fuzzy, TCLP.inText) et mot à mot (TCLP.compare avec les dictionnaires de dico/). Textes inventés, aucune parole protégée.
import { readFileSync } from 'node:fs';
const lire = f => readFileSync(new URL('../' + f, import.meta.url));
globalThis.fetch = async f => { const b = lire(f); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const TCLP = new Function(lire('js/common.js') + '\n' + lire('js/dico.js') + '\nreturn TCLP;')();
let n = 0, fails = 0;
const test = (nom, obtenu, voulu) => { n++; if (obtenu !== voulu) { fails++; console.log('  ✗ ' + nom + ' : ' + obtenu + ' au lieu de ' + voulu); } };

console.log('Blind test, réponses écrites');
const F = (g, t, voulu, artiste) => test((artiste ? 'artiste ' : 'titre ') + '« ' + g + ' » pour « ' + t + ' »', TCLP.fuzzy(g, t, !!artiste), voulu);
[ // français
  ['desenchantee', 'Désenchantée'], ['dézenchanté', 'Désenchantée'], ['AVENTURIER', "L'Aventurier"], ['laventurier', "L'Aventurier"], ['voyaje voyage', 'Voyage voyage'],
  ['les lac du conemara', 'Les Lacs du Connemara'], ['jour un', 'Jour 1'], ['jour 1', 'Jour 1'], ['mille neuf cent quatre-vingt', '1980'], ['toi et moi', 'Toi & Moi'], ['resiste', 'Résiste'],
  // anglais
  ['bohemian rapsody', 'Bohemian Rhapsody'], ['7 nation army', 'Seven Nation Army'], ['song two', 'Song 2'], ['chanson', 'Song 2 / Chanson'], ['final countdown', 'The Final Countdown'],
  ['nothing compares to you', 'Nothing Compares 2 U'], ["i've had the time of my life", "(I've Had) The Time of My Life"], ['the time of my life', "(I've Had) The Time of My Life"],
  ['mambo number five', 'Mambo No. 5'], ['smels like teen spirit', 'Smells Like Teen Spirit'], ['dont stop beleiving', "Don't Stop Believin'"], ['twenty four k magic', '24K Magic'],
  // portugais
  ['garagem da vizinha', 'A Garagem da Vizinha'], ['bicho', 'O Bicho'], ['bacalau a portuguesa', 'Bacalhau à Portuguesa'], ['poe a mao na cabecinha', 'Põe a Mão na Cabecinha'], ['eu tenho 2 amores', 'Eu tenho dois amores']
].forEach(([g, t]) => F(g, t, true));
[['song three', 'Song 2'], ['song 3', 'Song 2'], ['1981', '1980'], ['mille neuf cent quatre-vingt-un', '1980'], ['jour 2', 'Jour 1'], ['jour', 'Jour 1'], ['6 nation army', 'Seven Nation Army'], ['', 'Zen'], ['le', 'Le Sud'],
  ['belle', 'Zen'], ['hello', 'Halo'], ['last chance', 'Last Dance'], ['sous le pont', 'Sous le vent'], ['marie', 'Petite Marie'], ['baile de inverno', 'Baile de Verão']].forEach(([g, t]) => F(g, t, false));
[['goldman', 'Jean-Jacques Goldman'], ['jean jaques goldmann', 'Jean-Jacques Goldman'], ['celine dion', 'Céline Dion et Jean-Jacques Goldman'], ['mickael jakson', 'Michael Jackson'], ['earth wind and fire', 'Earth, Wind & Fire'],
  ['guns and roses', "Guns N' Roses"], ['rianna', 'Rihanna'], ['carapatos', 'Os Carrapatos'], ['tony careira', 'Tony Carreira'], ['u2', 'U2']].forEach(([g, t]) => F(g, t, true, true));
[['michael bolton', 'Michael Jackson'], ['dion et garou', 'Céline Dion'], ['zazie', 'Zaz'], ['jean', 'JJ Cale'], ['quim', 'Emanuel']].forEach(([g, t]) => F(g, t, false, true));

console.log('Blind test, dictée');
const V = (x, t, voulu, artiste) => test('entendu « ' + x + ' » pour « ' + t + ' »', TCLP.inText(x, t, !!artiste), voulu);
V('je crois que c est words de f r david', 'Words', true); V('euh seven nation army', 'Seven Nation Army', true); V('euh 7 nation army des white stripes', 'Seven Nation Army', true);
V('song 2 de blur', 'Song 2', true); V('c est song two', 'Song 2', true); V('c est song three', 'Song 2', false); V('mille neuf cent quatre vingt', '1980', true); V('en 1980 de obispo', '1980', true); V('en 1990 de obispo', '1980', false);
V('é o bicho do iran costa', 'O Bicho', true); V('words par indochine', 'Indochine', true, true); V('je ne sais pas', 'Zen', false); V('rien du tout', 'Désenchantée', false);

console.log('TCLP, mot à mot');
await TCLP.dico.charger();
test('dictionnaires chargés', Object.keys(TCLP.dico.mots).sort().join(), 'en,fr,pt');
const C = (p, t, lang, voulu, dico = TCLP.dico.mots) => { const r = TCLP.compare(p, t, { lang, dico });
  test('[' + lang + '] « ' + p + ' » pour « ' + t + ' »', r.win, voulu);
  test('  une case par mot : « ' + p + ' » / « ' + t + ' »', TCLP.tokens(t).every((w, i) => r.words[i] && r.words[i].truth === w), true); };
// justes : accents, ponctuation, fautes, lettres doublées, apostrophes, « & », chiffres
[["je n'ai pas oublié ta voix", "Je n'ai pas oublié ta voix !", 'fr'], ['je n ai pas oublier', "je n'ai pas oublier", 'fr'], ['jai pas oublié', "j'ai pas oublié", 'fr'], ['aujourdui tu mapelles', "aujourd'hui tu m'appelles", 'fr'],
  ['tu mapeles toujour', "tu m'appelles toujours", 'fr'], ['la maizon bleue', 'la maison bleue', 'fr'], ['toi & moi', 'toi et moi', 'fr'], ['toi et moi', 'toi & moi', 'fr'], ['les 22 marins', 'les vingt-deux marins', 'fr'], ['vingt deux marins', '22 marins', 'fr'],
  ['aujourd hui', "aujourd'hui", 'fr'], ['mon coeur', 'mon cœur', 'fr'], ['tujours seul', 'toujours seul', 'fr'],
  ['dont cry my freind', "don't cry my friend", 'en'], ['i beleive in tomorow', 'I believe in tomorrow', 'en'], ['you & me', 'you and me', 'en'], ['seven days', '7 days', 'en'], ['im waiting', "I'm waiting", 'en'],
  ['o meu coracão', 'o meu coração', 'pt'], ['tenho saudadess tuas', 'tenho saudades tuas', 'pt'], ['tu & eu', 'tu e eu', 'pt'], ['dois amores', '2 amores', 'pt'], ['a minha cabeçinia', 'a minha cabecinha', 'pt']
].forEach(([p, t, l]) => C(p, t, l, true));
// faux : un autre mot qui existe, mot manquant ou en trop, mauvais nombre
[["je n'ai pas oublié ta voie", "je n'ai pas oublié ta voix", 'fr'], ['la raison bleue', 'la maison bleue', 'fr'], ['je chanterais', 'je chanterai', 'fr'], ['la vis', "l'avis", 'fr'], ['des astres', 'désastres', 'fr'], ['maria', 'marie', 'fr'],
  ['toi', 'toi et moi', 'fr'], ['toi et moi encore', 'toi et moi', 'fr'], ['les 23 marins', 'les vingt-deux marins', 'fr'], ['ma', 'ta', 'fr'], ['', 'ta voix', 'fr'], ['my lover', 'my love', 'fr'],
  ['i loved you', 'I love you', 'en'], ['my heard', 'my heart', 'en'], ['the night', 'the light', 'en'], ['wont cry', "don't cry", 'en'],
  ['a minha mãe', 'a minha mão', 'pt'], ['eu queria', 'eu queira', 'pt'], ['o meu canto', 'o meu conto', 'pt']
].forEach(([p, t, l]) => C(p, t, l, false));
// dictionnaires absents (réseau coupé) : aucune faute de frappe acceptée, le reste marche
C('la maizon', 'la maison', 'fr', false, {}); C('la vis', "l'avis", 'fr', false, {}); C('jai 22 ans', "j'ai vingt-deux ans", 'fr', true, {}); C('Ça marche', 'ca marche !', 'fr', true, {});
test('un mot faux reste rouge seul', TCLP.compare('la raison bleue', 'la maison bleue', { lang: 'fr', dico: TCLP.dico.mots }).words.map(r => +r.ok).join(''), '101');
test('mots en trop à la fin', TCLP.compare('la maison bleue là', 'la maison bleue', { lang: 'fr', dico: TCLP.dico.mots }).words[3].truth, '');
console.log(fails ? 'ÉCHECS : ' + fails + ' sur ' + n : 'TOUT OK (' + n + ' vérifications)'); process.exit(fails ? 1 : 0);
