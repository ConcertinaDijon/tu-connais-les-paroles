/* Généré par tools/make_avatars.py : ne pas modifier à la main. */
const TCLP_AVATARS = [
 {
  "id": "king",
  "name": "Le King du rock",
  "cat": "Chanteurs"
 },
 {
  "id": "diva",
  "name": "La Diva",
  "cat": "Chanteurs"
 },
 {
  "id": "moonwalker",
  "name": "Le Moonwalker",
  "cat": "Chanteurs"
 },
 {
  "id": "rappeur",
  "name": "Le Rappeur",
  "cat": "Chanteurs"
 },
 {
  "id": "punkette",
  "name": "La Punkette",
  "cat": "Chanteurs"
 },
 {
  "id": "crooner",
  "name": "Le Crooner",
  "cat": "Chanteurs"
 },
 {
  "id": "president",
  "name": "Le Président",
  "cat": "Politiques"
 },
 {
  "id": "presidente",
  "name": "La Présidente",
  "cat": "Politiques"
 },
 {
  "id": "general",
  "name": "Le Général",
  "cat": "Politiques"
 },
 {
  "id": "maire",
  "name": "Le Maire",
  "cat": "Politiques"
 },
 {
  "id": "revolutionnaire",
  "name": "Le Révolutionnaire",
  "cat": "Politiques"
 },
 {
  "id": "candidat",
  "name": "Le Candidat",
  "cat": "Politiques"
 },
 {
  "id": "empereur",
  "name": "L'Empereur",
  "cat": "Personnages historiques"
 },
 {
  "id": "cleopatre",
  "name": "La Reine du Nil",
  "cat": "Personnages historiques"
 },
 {
  "id": "roi-soleil",
  "name": "Le Roi Soleil",
  "cat": "Personnages historiques"
 },
 {
  "id": "pucelle",
  "name": "La Guerrière d'Orléans",
  "cat": "Personnages historiques"
 },
 {
  "id": "cesar",
  "name": "Le Conquérant romain",
  "cat": "Personnages historiques"
 },
 {
  "id": "genie",
  "name": "Le Génie farceur",
  "cat": "Personnages historiques"
 },
 {
  "id": "sorcier",
  "name": "L'Apprenti sorcier",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "pirate",
  "name": "Le Pirate",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "chevalier-laser",
  "name": "Le Chevalier de l'espace",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "agent-secret",
  "name": "L'Agent secret",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "super-heros",
  "name": "Le Super-héros",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "ogre",
  "name": "L'Ogre au grand cœur",
  "cat": "Cinéma & dessins animés"
 },
 {
  "id": "patate",
  "name": "Monsieur Patate",
  "cat": "Avatars humoristiques"
 },
 {
  "id": "chat-cool",
  "name": "Le Chat cool",
  "cat": "Avatars humoristiques"
 },
 {
  "id": "robot",
  "name": "Le Robot rigolo",
  "cat": "Avatars humoristiques"
 },
 {
  "id": "alien",
  "name": "L'Extraterrestre",
  "cat": "Avatars humoristiques"
 },
 {
  "id": "licorne",
  "name": "La Licorne",
  "cat": "Avatars humoristiques"
 },
 {
  "id": "boule-disco",
  "name": "La Boule disco",
  "cat": "Avatars humoristiques"
 }
];
const TCLP_AVATAR_CATS = ["Chanteurs", "Politiques", "Personnages historiques", "Cinéma & dessins animés", "Avatars humoristiques"];
const avatarUrl = id => "avatars/" + (TCLP_AVATARS.some(a => a.id === id) ? id : "patate") + ".svg";
const avatarName = id => (TCLP_AVATARS.find(a => a.id === id) || {}).name || "";
