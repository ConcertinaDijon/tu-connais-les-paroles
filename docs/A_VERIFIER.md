# Ce qui doit être vérifié (pas encore testé en conditions réelles)

Le bac à sable de développement n'avait accès ni à YouTube ni au serveur public PeerJS : ces points sont **à tester par LiLoo** (ou une prochaine session avec accès).

- [ ] **Lecture YouTube** sur l'écran TV (chargement, lecture, pause, avance, volume, début à un temps donné). Code écrit selon la doc de l'API IFrame, jamais exécuté.
- [ ] **Bouton « Tester les vidéos »** de la télécommande (lecteur caché, muet) : détecte-t-il bien les vidéos non intégrables (erreurs 101/150) sur mobile ?
- [ ] **Serveur public PeerJS (0.peerjs.com)** : connexion TV ↔ téléphone sur le même Wi-Fi, puis avec le téléphone en 4G/5G (WebRTC peut échouer derrière certains réseaux sans serveur TURN).
- [ ] **Freebox Pop (Android TV)** : un navigateur du Play Store (TV Bro ou autre) ouvre-t-il `tv.html` ? Le bouton Démarrer est-il cliquable à la télécommande Freebox ? La vidéo YouTube intégrée se lit-elle ? Le plein écran marche-t-il ?
- [ ] **Cast d'un onglet Chrome** (PC → Freebox Pop via Chromecast intégré) : décalage son/image acceptable ?
- [ ] Synchronisation des paroles avec une vraie vidéo YouTube et un vrai `.lrc` (le décalage ±0,25 s suffit-il ?).
- [ ] Arrêt automatique NOPLP avec une vraie vidéo (précision ~0,15 s ; la lecture YouTube peut s'arrêter un peu après).
- [ ] Hébergement GitHub Pages ou Netlify : chemins relatifs, QR code qui pointe vers la bonne adresse.
- [ ] Affichage de la télécommande sur différents téléphones (Android Chrome, iPhone Safari).
- [ ] Publicités YouTube : comportement du masque blind test pendant une pub (la pub pourrait être visible/masquée).
