"""Consignes Canva des avatars v3 : grilles 3x3 (Canva limite le nombre d'images). python3 prompts.py [n]"""
import sys
STYLE = ("Strong funny hand-drawn French newspaper-style caricatures, big heads on small shoulders, never photorealistic: bold clean black outlines, "
 "cel shading, boldly exaggerated signature features, good-natured expressions, instantly recognizable. "
 "Head and shoulders, centered in each cell with margin around the head and hats, facing the viewer. No text, no letters, no frames.")
# Section Contes : personnages de contes du domaine public, dessins originaux (ni nom ni costume Disney)
STYLE_CONTES = ("Original stylized 3D animated family-movie characters: rounded heads, big expressive eyes, soft cinematic lighting, smooth detailed textures, "
 "charming expressions, original costume designs inspired by the classic illustrated storybooks, not resembling any existing film version. "
 "Head and shoulders, centered in each cell with margin around the head and hats, facing the viewer. No text, no letters, no frames.")
CONTES = [
("blanche-neige","Snow White from the Grimm tale, long wavy black hair with a small crown of white flowers, very pale skin, deep red velvet cloak, holding a red apple","mint"),
("cendrillon","Cinderella from the Perrault tale, auburn hair with a silver ribbon, soot smudge on her cheek, sparkling pale rose ball gown, holding a glass slipper","lavender"),
("belle","Beauty from the Beaumont tale, dark blonde braid, emerald green 18th-century dress, holding a red rose","coral"),
("bete","the Beast from the Beaumont tale, lion-like maned beast with small curved horns, kind eyes, burgundy brocade coat with lace jabot","slate"),
("petite-sirene","the Little Mermaid from the Andersen tale, long flowing sea-green hair with pearls and shells, high-necked top of silver scales","turquoise"),
("aladdin","Aladdin from the Arabian Nights, young man, curly black hair, orange turban, embroidered green tunic, holding a golden oil lamp","orange"),
("genie-lampe","a jolly genie coming out of a lamp, purple smoke body, big golden earrings, long braided white beard, jewelled turban","yellow"),
("peter-pan","Peter Pan from the Barrie novel, mischievous boy with messy red-brown hair, outfit of autumn leaves, holding a wooden flute","sky blue"),
("pinocchio","Pinocchio from the Collodi tale, wooden puppet boy, very long wooden nose, pointed paper hat, flowered paper jacket with a ruff","red"),
]
# K-pop : personnages inventés + folklore coréen (rien de « KPop Demon Hunters » : ni noms, ni coiffures, ni tenues)
KPOP = [
("kpop-hana","an original adult K-pop singer, wavy silver-blue bob, star face gems, white and gold stage jacket, holding a glowing microphone","magenta"),
("kpop-sora","an original adult K-pop singer, long straight emerald green hair with a fringe, black sequined stage outfit, holding a glowing fan","yellow"),
("kpop-mina","an original adult K-pop singer, short curly orange hair, big headphones, turquoise varsity jacket, winking","indigo"),
("kpop-demon","an original adult male pop star with small red demon horns, swept white hair, golden eyes, burgundy velvet suit, charming smirk","slate"),
("tigre","a funny chubby orange tiger wearing sunglasses and a gold chain, big goofy grin","mint"),
("gumiho","a playful nine-tailed white fox from Korean folklore, fluffy tails fanned behind, small pink flower on the ear","lavender"),
("dokkaebi","a jolly blue Korean goblin with a single horn, big fangs in a friendly smile, holding a spiked wooden club","coral"),
("lapin-lune","a cute moon rabbit from Korean folklore in a colourful hanbok jacket, big crescent moon behind","night blue"),
("dragon-coreen","a cheerful green Korean dragon with golden whiskers and small antlers, holding a glowing pearl","red"),
]
P = [ # (id, description, fond)
("johnny","Johnny Hallyday, French rocker, tousled dark-blond hair, pale blue eyes, goatee, weathered tanned face, black leather jacket, cross necklace","slate"),
("piaf","Edith Piaf, short curly auburn hair, high forehead, thin arched eyebrows, red lips, plain black dress","violet"),
("dalida","Dalida, very long wavy golden-blonde hair, dark eye makeup, sequined gold dress","pink"),
("mylene","Mylene Farmer, bright red hair in a loose updo, pale skin, delicate face, black high-collar outfit","slate"),
("mj","Michael Jackson, black fedora, long curly black strands, red and black jacket, one sparkling white glove","slate"),
("elvis","Elvis Presley, high black pompadour, long sideburns, white rhinestone jumpsuit with high collar","violet"),
("freddie","Freddie Mercury, short black hair, thick black moustache, yellow military-style jacket with buckles","yellow"),
("claude-francois","Claude Francois, French disco singer, 1970s blond feathered bowl haircut, sequined blue suit with wide collar","orange"),
("aznavour","Charles Aznavour, elderly French-Armenian singer, short grey hair, thick dark eyebrows, expressive eyes, black suit","lavender"),
("brel","Jacques Brel, long face, big toothy smile, prominent teeth, dark hair combed aside, dark suit and tie, sweating stage look","grey"),
("celine-dion","Celine Dion, long honey-brown hair, long face, strong nose, radiant smile, glittering silver gown","magenta"),
("goldman","Jean-Jacques Goldman, 1980s French singer, dark curly hair, thin face, long nose, shy smile, leather jacket over white t-shirt","blue"),
("mozart","Wolfgang Amadeus Mozart, white powdered wig, red coat with gold trim, lace jabot","lavender"),
("beethoven","Ludwig van Beethoven, wild grey hair, stern frown, red scarf, dark coat","slate"),
("bach","Johann Sebastian Bach, large curly white baroque wig, full cheeks, double chin, dark buttoned coat","yellow"),
("verdi","Giuseppe Verdi, black top hat, full grey beard, white silk scarf","purple"),
("vivaldi","Antonio Vivaldi, long curly auburn wig, red robe, open white shirt, holding a violin","red"),
("debussy","Claude Debussy, black wavy hair over a bulging forehead, short black pointed beard and moustache, brown suit","turquoise"),
("ravel","Maurice Ravel, thin angular face, neat grey hair, long nose, elegant suit, bow tie and pocket square","sky blue"),
("berlioz","Hector Berlioz, huge mane of wild reddish hair, aquiline nose, sideburns, black cravat","red"),
("satie","Erik Satie, bowler hat, pince-nez glasses, pointed goatee, stiff collar, umbrella","grey"),
("degaulle","General Charles de Gaulle, long face, very large nose, small moustache, kepi with two stars, khaki uniform","olive green"),
("mitterrand","Francois Mitterrand, balding with thin grey hair, sharp thin lips, wide black felt hat, red scarf, dark coat","pink"),
("veil","Simone Veil, brown hair pulled back in a chignon, light eyes, dignified smile, Chanel-style suit, pearl necklace","coral"),
("merkel","Angela Merkel, short blonde-brown bob, coloured blazer, amber necklace, hands in a diamond shape","grey"),
("obama","Barack Obama, short greying hair, prominent ears, wide smile, navy suit, blue tie","slate"),
("trump","Donald Trump, swept golden-blond hair, orange tan, pursed lips, navy suit, long red tie","sky blue"),
("sarkozy","Nicolas Sarkozy, dark hair, bushy arched eyebrows, long nose, smirk, navy suit","blue"),
("hollande","Francois Hollande, round face, thin dark receding hair, rimless rectangular glasses, small smile, navy suit, crooked tie","magenta"),
("giscard","Valery Giscard d'Estaing, tall bald dome with thin side hair, long aristocratic face, grey suit","sky blue"),
("chirac","Jacques Chirac, slicked-back dark hair, long face, long nose, big grin, dark suit, holding an apple","blue"),
("macron","Emmanuel Macron, brown side-parted hair, blue eyes, gap-toothed smile, slim navy suit","blue"),
("lepen","Marine Le Pen, straight shoulder-length blonde hair, strong jaw, smile, navy blazer","grey"),
("melenchon","Jean-Luc Melenchon, grey hair, thin rectangular glasses, animated speaking expression, dark worker-style jacket, red tie","red"),
("jesus","Jesus of Nazareth in classical painting style features, long brown hair, beard, gentle look, white robe, soft halo","pale yellow"),
("cleopatre","Cleopatra, black straight bob with gold beads, cobra headband, dramatic kohl eyes, gold collar","turquoise"),
("cesar","Julius Caesar, laurel wreath, short receding hair, lined face, aquiline nose, white toga with red drape","lavender"),
("charlemagne","Charlemagne, imperial jewelled crown, long white beard, blue cloak with gold fleur-de-lis","blue"),
("jeanne","Joan of Arc, short brown bob, shining plate armour, white banner","sky blue"),
("louis14","Louis XIV, enormous dark curly wig, thin moustache, blue fleur-de-lis mantle with ermine, lace cravat","gold"),
("napoleon","Napoleon Bonaparte, black bicorne hat with cockade, forelock, hand in waistcoat, dark blue uniform with epaulettes","slate"),
("marie-antoinette","Marie Antoinette, towering powdered hair with ostrich feathers, rosy cheeks, pink silk dress with lace","salmon"),
("einstein","Albert Einstein, wild white hair, bushy moustache, sticking out his tongue, grey sweater","mint"),
("armstrong","Neil Armstrong, short blond hair, boyish smile, white Apollo spacesuit with helmet off, Moon behind","night blue"),
("vercingetorix","Vercingetorix, Gallic chief, long blond hair, long drooping moustache, winged bronze helmet, gold torc","mint"),
("hugo","Victor Hugo, thick white hair, full white beard, heavy tired eyes, black coat","indigo"),
("pasteur","Louis Pasteur, short grey beard, small black skullcap, lab coat, holding a glass flask","yellow"),
("curie","Marie Curie, frizzy greying hair in a bun, serious look, black high-collar dress, glowing green test tube","lavender"),
("defunes","Louis de Funes, bald with side hair, huge comic grimace, wide furious eyes, big nose, blue French gendarme uniform and kepi","coral"),
("bardot","Brigitte Bardot, 1960s voluminous blonde beehive hair, black eyeliner, pouty lips, gingham top with modest neckline","pink"),
("omarsy","Omar Sy, French Black actor, huge contagious laugh, shaved head, short beard, smart jacket","green"),
("chaplin","Charlie Chaplin as the Tramp, bowler hat, toothbrush moustache, dark eyes, cane","grey"),
("marilyn","Marilyn Monroe, short platinum curls, red lips, beauty mark, sparkling earrings, white dress with modest neckline","magenta"),
("schwarzy","Arnold Schwarzenegger, square jaw, short brown hair, black sunglasses, black leather jacket","slate"),
("mrbean","Mr Bean, raised eyebrows, goofy bulging-eyed face, brown tweed jacket, red tie, small teddy bear","mint"),
("gabin","Jean Gabin, older French actor, silver hair, square stern face, flat cap, turtleneck and coat","grey"),
("bourvil","Bourvil, French comedian, naive toothy smile, big nose, hair combed onto forehead, beret","mint"),
("deneuve","Catherine Deneuve, elegant blonde swept-back hair, refined features, black dress, pearl earrings","pink"),
("reno","Jean Reno, small round dark sunglasses, black beanie, stubble, large nose, dark coat","slate"),
("patate","a funny potato character with round glasses, moustache and a leaf sprout on top","salmon"),
("chat-cool","a cool ginger cat with black sunglasses and a leather jacket","lavender"),
("robot","a cheerful retro metal robot with glowing blue eyes and an antenna","blue"),
("alien","a friendly green alien with big black eyes and two antennae","slate"),
("licorne","a cute white unicorn with a rainbow mane and golden horn","pale yellow"),
("boule-disco","a sparkling disco ball character with sunglasses and a big smile","indigo"),
]
# Moins de cases si la dernière grille est incomplète
G = [P[i:i+9] for i in range(0, len(P), 9)]
POS = ["top left","top center","top right","middle left","center","middle right","bottom left","bottom center","bottom right"]
def prompt(g, style=STYLE):
    if len(g) == 9: tete, pos = "A 3 by 3 grid of nine separate square portraits", POS
    else: tete, pos = f"A single row of {len(g)} separate square portraits side by side", ["left","right"]
    return tete + ", exactly equal cells, no gaps, each on its own plain solid background. " + " ".join(
        f"{pos[i].capitalize()}: {d}, {f} background." for i,(_,d,f) in enumerate(g)) + " " + style
if __name__ == "__main__":
    if sys.argv[1:] == ["contes"]: print(prompt(CONTES, STYLE_CONTES))
    elif sys.argv[1:] == ["kpop"]: print(prompt(KPOP, STYLE_CONTES))
    elif len(sys.argv) > 1: print(prompt(G[int(sys.argv[1])]))
    else: print(len(P), len(G), [[x[0] for x in g] for g in G])
