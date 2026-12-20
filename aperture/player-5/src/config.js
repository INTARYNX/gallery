// Configuration de la composition.
// Pour changer l'allure d'un rôle, il suffit de modifier cette liste :
// les identifiants doivent correspondre à des motifs enregistrés
// (voir src/motifs/index.js). Les motifs absents d'ici restent disponibles
// dans le registre mais ne sont jamais tirés.

export const ROLE_MOTIFS = {
  hero: ['cube', 'pyramid', 'sphere', 'surface', 'torus', 'aevum', 'fern'],
  support: ['grid', 'waves', 'diagonals', 'complexWaves', 'waveSpiral', 'surface', 'ectoplasm', 'corridor'],
  breath: ['grid']
};

// Héros « modèles 3D » : six objets en rotation sur un plateau tournant
// (src/motifs/models3d.js). Ils sont réservés aux graines qui commencent par
// MODEL_SEED_PREFIX, par exemple « m3d-4f2a ». Les ajouter à ROLE_MOTIFS.hero
// changerait le tirage de toutes les graines existantes, donc l'aspect des
// pièces déjà publiées : c'est exclu.
export const HERO_MODELS = ['viaduct', 'temple', 'colosseum', 'skull', 'apeSkull', 'alienSkull'];
export const MODEL_SEED_PREFIX = 'm3d-';

// Fréquence des modèles 3D : plafonnée à celle du cube. Les six modèles réunis
// ne sortent pas plus souvent que le cube seul, donc chacun est six fois plus
// rare que lui. Les graines « modèle » se prennent sur toutes les scènes, cube
// compris : avec n héros ordinaires, le cube sort alors (1 - p) / n, et la
// limite p <= (1 - p) / n donne p = 1 / (n + 1), soit un sur huit. On prend 80 %
// de cette limite : à la limite exacte, le hasard ferait parfois dépasser le
// cube. Le plafond suit la liste des héros.
export const MODEL_SHARE = 0.8 / (ROLE_MOTIFS.hero.length + 1);

// Générateurs : la source de hasard qui fonde toute la composition.
// Le Rorschach n'en est qu'un membre : la composition tire son générateur
// au sort à chaque graine. Pour ajouter une famille de hasard : créer
// src/generators/monGenerateur.js, l'importer dans src/generators/index.js,
// puis ajouter son identifiant ici.
export const GENERATORS = ['rorschach', 'flame', 'lights', 'aevum', 'columns'];

// Couche CRT « triad » : l'art traverse un masque triad et devient instable.
// Quand elle est active, elle remplace les scanlines et le bruit de postfx.
export const CRT = {
  enabled: true,
  maxSize: 900,        // plafond de la résolution de travail adaptative (utilisé seulement si workSize est absent)
  workSize: 1080,      // résolution de travail fixe, celle de la vidéo publiée : même nombre de cellules quel que soit l'écran
  pitch: 6,            // côté d'une cellule triad, en pixels de travail (1080 / 6 = 180 cellules par côté)
  fallbackSizes: [900, 720, 540], // résolutions de repli, une par une, si la page ne tient pas 25 images par seconde
  cellsAcross: 120,    // cellules triad par côté (cellules de 6 px sur un canevas de 720)
  maskChanges: 3,      // changements de masque par boucle (multiple de 3 : le masque revient au point de départ)
  brightnessCycles: 3, // oscillations de luminosité par boucle
  jitter: 8,           // secousses par boucle
  tears: 3,            // déchirures par boucle
  inverts: 1,          // inversions par boucle
  dim: 2,              // baisses de luminosité par boucle
  gain: 1.2,           // luminosité avant le masque : l'art est très sombre
  glow: 0.3,           // intensité du halo
  rollCrossings: 1     // traversées de l'écran par boucle pour la barre de roll (0 : pas de barre)
};

// Durée d'une boucle, en secondes : la page rejoue le même mouvement à
// l'identique, sans couture.
export const LOOP_SECONDS = 10;
