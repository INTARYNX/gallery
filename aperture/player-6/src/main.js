import { CRT } from './config.js';

// Point d'entrée : choisit le mode de rendu selon l'URL.
//   page normale : player/live.js, l'art est calculé hors de la page et mis en
//                  cache, la couche CRT tourne sur la carte graphique
//   ?manual=1    : player/direct.js, une image à la fois, pour la capture
// Les paramètres d'URL sont décrits dans ces deux fichiers.

const manual = new URLSearchParams(window.location.search).has('manual');
await import(manual || !CRT.enabled ? './player/direct.js' : './player/live.js');
