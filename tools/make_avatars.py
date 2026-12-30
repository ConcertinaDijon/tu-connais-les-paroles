#!/usr/bin/env python3
"""Liste des avatars de l'appli : vérifie que chaque image existe et génère js/avatars.js.
Usage : python3 tools/make_avatars.py   (depuis n'importe où)
Les images avatars/*.webp (320×320) viennent de Canva : voir docs/AVATARS.md et tools/avatars_canva/."""
import json, os, sys

# (identifiant = nom du fichier, nom affiché) par catégorie, dans l'ordre d'affichage. Ne jamais réutiliser un ancien identifiant.
AVATARS = {
 "Chanteurs": [
  ("johnny", "Johnny Hallyday"),
  ("piaf", "Édith Piaf"),
  ("dalida", "Dalida"),
  ("mylene", "Mylène Farmer"),
  ("mj", "Michael Jackson"),
  ("elvis", "Elvis Presley"),
  ("freddie", "Freddie Mercury"),
  ("claude-francois", "Claude François"),
  ("aznavour", "Charles Aznavour"),
  ("brel", "Jacques Brel"),
  ("celine-dion", "Céline Dion"),
  ("goldman", "Jean-Jacques Goldman"),
 ],
 "Compositeurs classiques": [
  ("mozart", "Mozart"),
  ("beethoven", "Beethoven"),
  ("bach", "Jean-Sébastien Bach"),
  ("verdi", "Giuseppe Verdi"),
  ("vivaldi", "Antonio Vivaldi"),
  ("debussy", "Claude Debussy"),
  ("ravel", "Maurice Ravel"),
  ("berlioz", "Hector Berlioz"),
  ("satie", "Erik Satie"),
 ],
 "Hommes et femmes politiques": [
  ("degaulle", "Charles de Gaulle"),
  ("mitterrand", "François Mitterrand"),
  ("veil", "Simone Veil"),
  ("merkel", "Angela Merkel"),
  ("obama", "Barack Obama"),
  ("trump", "Donald Trump"),
  ("hollande", "François Hollande"),
  ("giscard", "Valéry Giscard d'Estaing"),
  ("lepen", "Marine Le Pen"),
  ("chirac", "Jacques Chirac"),
  ("macron", "Emmanuel Macron"),
  ("sarkozy", "Nicolas Sarkozy"),
  ("melenchon", "Jean-Luc Mélenchon"),
 ],
 "Personnages historiques": [
  ("jesus", "Jésus de Nazareth"),
  ("cleopatre", "Cléopâtre"),
  ("cesar", "Jules César"),
  ("charlemagne", "Charlemagne"),
  ("jeanne", "Jeanne d'Arc"),
  ("louis14", "Louis XIV"),
  ("napoleon", "Napoléon"),
  ("marie-antoinette", "Marie-Antoinette"),
  ("einstein", "Albert Einstein"),
  ("armstrong", "Neil Armstrong"),
  ("vercingetorix", "Vercingétorix"),
  ("hugo", "Victor Hugo"),
  ("pasteur", "Louis Pasteur"),
  ("curie", "Marie Curie"),
 ],
 "Acteurs et actrices": [
  ("defunes", "Louis de Funès"),
  ("bardot", "Brigitte Bardot"),
  ("omarsy", "Omar Sy"),
  ("chaplin", "Charlie Chaplin"),
  ("marilyn", "Marilyn Monroe"),
  ("schwarzy", "Arnold Schwarzenegger"),
  ("mrbean", "Mr. Bean"),
  ("gabin", "Jean Gabin"),
  ("bourvil", "Bourvil"),
  ("deneuve", "Catherine Deneuve"),
  ("reno", "Jean Reno"),
 ],
 "Avatars humoristiques": [
  ("patate", "Monsieur Patate"),
  ("chat-cool", "Le Chat cool"),
  ("robot", "Le Robot rigolo"),
  ("alien", "L'Extraterrestre"),
  ("licorne", "La Licorne"),
  ("boule-disco", "La Boule disco"),
 ],
 "Contes et K-pop": [
  ("blanche-neige", "Blanche-Neige"),
  ("cendrillon", "Cendrillon"),
  ("belle", "La Belle"),
  ("bete", "La Bête"),
  ("petite-sirene", "La Petite Sirène"),
  ("aladdin", "Aladdin"),
  ("genie-lampe", "Le Génie"),
  ("peter-pan", "Peter Pan"),
  ("pinocchio", "Pinocchio"),
  ("kpop-hana", "Hana (K-pop)"),
  ("kpop-sora", "Sora (K-pop)"),
  ("kpop-mina", "Mina (K-pop)"),
  ("kpop-demon", "Le Chanteur démon"),
  ("tigre", "Le Tigre rigolo"),
  ("gumiho", "Le Renard à neuf queues"),
  ("dokkaebi", "Le Lutin coréen"),
  ("lapin-lune", "Le Lapin de lune"),
  ("dragon-coreen", "Le Dragon"),
 ],
}
# anciens identifiants (v1) -> nouveaux
ALIASES = {"king": "elvis", "moonwalker": "mj", "general": "degaulle", "pucelle": "jeanne", "roi-soleil": "louis14", "empereur": "napoleon", "genie": "einstein", "president": "patate", "presidente": "patate"}

def main():
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
    L = [{'id': i, 'name': n, 'cat': c} for c, l in AVATARS.items() for i, n in l]
    manque = [a['id'] for a in L if not os.path.exists(os.path.join(root, 'avatars', a['id'] + '.webp'))]
    if manque: sys.exit('Images absentes de avatars/ : ' + ', '.join(manque))
    js = ('/* Généré par tools/make_avatars.py : ne pas modifier à la main. */\n'
          'const TCLP_AVATARS = ' + json.dumps(L, ensure_ascii=False, indent=1) + ';\n'
          'const TCLP_AVATAR_CATS = ' + json.dumps(list(AVATARS), ensure_ascii=False) + ';\n'
          'const TCLP_AVATAR_ALIASES = ' + json.dumps(ALIASES) + ';\n'
          '// identifiant valide d\'un avatar dessiné (anciens identifiants convertis, inconnu -> patate)\n'
          'const avatarId = id => { id = TCLP_AVATAR_ALIASES[id] || id; return TCLP_AVATARS.some(a => a.id === id) ? id : "patate"; };\n'
          'const avatarUrl = id => "avatars/" + avatarId(id) + ".webp";\n'
          '// source d\'image d\'un joueur : sa photo (data:image/jpeg) s\'il en a une, sinon son avatar dessiné\n'
          'const avatarSrc = (avatar, photo) => (avatar === "photo" && photo) ? photo : avatarUrl(avatar === "photo" ? "patate" : avatar);\n')
    open(os.path.join(root, 'js', 'avatars.js'), 'w', encoding='utf-8').write(js)
    print(len(L), 'avatars')

if __name__ == '__main__': main()
