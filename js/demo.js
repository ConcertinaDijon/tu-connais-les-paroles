/* Données de démonstration : chansons du domaine public, sans vidéo (les paroles défilent avec l'horloge interne).
   Ajoutez vos propres liens YouTube pour le karaoké et le blind test. */
const TCLP_DEMO = {
  karaoke: [],
  blind: [],
  lyrics: [
    {
      id: 'demo-lune', title: 'Au clair de la lune', artist: 'Traditionnel', yt: '', start: 0, offset: 0, hideIndex: 5,
      lrc: `[ti:Au clair de la lune]
[00:01.00]Au clair de la lune
[00:04.00]Mon ami Pierrot
[00:07.00]Prête-moi ta plume
[00:10.00]Pour écrire un mot
[00:13.00]Ma chandelle est morte
[00:16.00]Je n'ai plus de feu
[00:19.00]Ouvre-moi ta porte
[00:22.00]Pour l'amour de Dieu`
    },
    {
      id: 'demo-jacques', title: 'Frère Jacques', artist: 'Traditionnel', yt: '', start: 0, offset: 0, hideIndex: null,
      lrc: `Frère Jacques, frère Jacques
Dormez-vous ? Dormez-vous ?
Sonnez les matines, sonnez les matines
Ding, daing, dong ! Ding, daing, dong !`
    }
  ],
  teams: [{ name: 'Équipe 1', score: 0 }, { name: 'Équipe 2', score: 0 }]
};
