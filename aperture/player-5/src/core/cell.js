import { withAlpha } from './color.js';
import { getMotif } from './registry.js';
import { drawBackground } from '../motifs/backgrounds.js';
import { ROLE_MOTIFS } from '../config.js';

const TAU = Math.PI * 2;

// Une cellule = un rectangle de la composition et son état d'animation.
// Elle ne sait pas dessiner elle-même : elle demande un motif au registre
// et se contente de le placer, de l'animer et de l'estomper près du Rorschach.
//
// Tout est périodique : chaque mouvement accomplit un nombre entier de tours
// par boucle, si bien que la boucle se referme sans couture.

export class Cell {
  constructor(rect, role, rng, loopSeconds, heroModel = null) {
    this.x = rect.x;
    this.y = rect.y;
    this.w = rect.w;
    this.h = rect.h;
    this.role = role;
    this.motif = null;
    this.loopSeconds = loopSeconds;

    // Nombre de tours par boucle, par mouvement. L'entier est ce qui garantit
    // que la cellule se retrouve exactement dans le même état à la fin.
    this.phaseCycles = rng.int(1, 2);
    this.phaseSpeed = (TAU * this.phaseCycles) / loopSeconds;
    this.morphCycles = rng.int(1, 2);
    this.morphSpeed = (TAU * this.morphCycles) / loopSeconds;

    const speedMode = rng.next();
    const cycles = speedMode < 0.3 ? 0 : speedMode < 0.6 ? 1 : 2;
    this.rotCyclesX = cycles ? rng.int(1, cycles) : 0;
    this.rotCyclesY = cycles ? rng.int(1, cycles) : 0;
    this.rotCyclesZ = cycles ? rng.int(1, cycles) : 0;
    this.rotSpeedX = (TAU * this.rotCyclesX) / loopSeconds;
    this.rotSpeedY = (TAU * this.rotCyclesY) / loopSeconds;
    this.rotSpeedZ = (TAU * this.rotCyclesZ) / loopSeconds;

    this.rotX0 = rng.range(0, TAU);
    this.rotY0 = rng.range(0, TAU);
    this.rotZ0 = rng.range(0, TAU);

    // Rotations propres aux motifs, qui en ont besoin d'une leurre :
    // elles tournent elles aussi un nombre entier de tours par boucle.
    this.spinCycles1 = rng.int(-1, 1);
    this.spinCycles2 = rng.int(-1, 1);
    this.spinSpeed1 = (TAU * this.spinCycles1) / loopSeconds;
    this.spinSpeed2 = (TAU * this.spinCycles2) / loopSeconds;
    this.spinOffset1 = rng.range(0, TAU);
    this.spinOffset2 = rng.range(0, TAU);

    this.zoom = 1;
    this.hasZoom = !rng.chance(0.3);
    this.zoomIntensity = this.hasZoom ? rng.range(0.3, 1.2) : 0;
    this.pulseSpeed1 = (TAU * rng.int(1, 3)) / loopSeconds;
    this.pulseSpeed2 = (TAU * rng.int(1, 3)) / loopSeconds;

    this.morphPhase = 0;

    this.hasBackground = !rng.chance(0.3);
    this.bgType = rng.int(0, 2);
    this.colorScheme = 'primary';

    // Les cellules avaient des décalages verticaux : le motif se téléportait,
    // puis revenait d'un coup. Ils sont supprimés, mais leurs tirages restent,
    // pour qu'une graine donne toujours la même composition.
    const unused = rng.int(0, 2);
    for (let i = 0; i < unused * 3; i++) rng.next();

    this.applyRole(rng, heroModel);
  }

  // Le rôle décide du motif, de la couleur et du fond.
  applyRole(rng, heroModel = null) {
    const candidates = ROLE_MOTIFS[this.role] || ROLE_MOTIFS.support;
    this.motif = getMotif(rng.pick(candidates));
    if (typeof this.motif.init === 'function') {
      this.motif.init(this, rng);
    }

    if (this.role === 'hero') {
      // Sujet principal : volume 3D en rotation, couleur d'accent.
      this.colorScheme = 'accent';
      this.hasBackground = true;
      this.rotCyclesX = 2;
      this.rotCyclesY = 2;
      this.rotCyclesZ = 2;
      this.rotSpeedX = (TAU * this.rotCyclesX) / this.loopSeconds;
      this.rotSpeedY = (TAU * this.rotCyclesY) / this.loopSeconds;
      this.rotSpeedZ = (TAU * this.rotCyclesZ) / this.loopSeconds;
      // Graine « modèle 3D » : le héros est l'objet demandé. Le tirage du
      // motif d'origine a déjà eu lieu, le flux de hasard reste donc le même.
      if (heroModel) this.motif = getMotif(heroModel);
    } else if (this.role === 'support') {
      // Motif complémentaire, couleur secondaire.
      this.colorScheme = 'secondary';
      this.hasBackground = rng.chance(0.5);
    } else {
      // Zone de respiration : presque vide, juste le fond architectural.
      this.colorScheme = 'primary';
      this.hasBackground = true;
      this.bgType = rng.int(0, 2);
    }
  }

  // loopT : temps écoulé dans la boucle, en secondes.
  // Tout est déduit de loopT : à la fin de la boucle, l'image est donc
  // exactement celle du début, la couture est invisible.
  update(loopT) {
    this.phase = this.phaseSpeed * loopT;
    // Le compteur repart à zéro à chaque boucle : la fin et le début se
    // rejoignent, quel que soit le nombre de secondes.
    this.glitchTime = Math.floor(loopT * 60) % Math.round(this.loopSeconds * 60);
    this.rotX = this.rotX0 + this.rotSpeedX * loopT;
    this.rotY = this.rotY0 + this.rotSpeedY * loopT;
    this.rotZ = this.rotZ0 + this.rotSpeedZ * loopT;
    this.spinPhase1 = this.spinOffset1 + this.spinSpeed1 * loopT;
    this.spinPhase2 = this.spinOffset2 + this.spinSpeed2 * loopT;
    this.morphPhase = this.morphSpeed * loopT;

    if (this.hasZoom) {
      this.pulsePhase1 = this.pulseSpeed1 * loopT;
      this.pulsePhase2 = this.pulseSpeed2 * loopT;
      const pulse1 = Math.sin(this.pulsePhase1) * 0.5 + 0.5;
      const pulse2 = Math.cos(this.pulsePhase2) * 0.5 + 0.5;
      this.zoom = 1 - this.zoomIntensity * 0.4
        + pulse1 * this.zoomIntensity * 0.4
        + pulse2 * this.zoomIntensity * 0.6;
    }
  }

  // env = { palette, zones, fx }
  draw(ctx, env) {
    ctx.save();
    ctx.translate(this.x + this.w / 2, this.y + this.h / 2);

    // Pas de fond noir : la cellule reste transparente pour laisser voir le Rorschach.
    if (this.hasBackground) {
      drawBackground(ctx, this, env.palette);
    }

    const alpha = 0.3 + (Math.sin(this.phase) * 0.5 + 0.5) * 0.4;
    const baseColor = env.palette[this.colorScheme];

    // Plus la cellule est proche du Rorschach, plus elle s'estompe.
    const centerX = this.x + this.w / 2;
    const centerY = this.y + this.h / 2;
    let minDist = Infinity;
    for (const zone of env.zones) {
      const dx = centerX - zone.x;
      const dy = centerY - zone.y;
      minDist = Math.min(minDist, Math.sqrt(dx * dx + dy * dy) / zone.radius);
    }

    const proximityFade = Math.min(1, minDist * 0.5);
    const adjustedAlpha = alpha * 0.15 * (0.2 + proximityFade * 0.8);

    ctx.strokeStyle = withAlpha(baseColor, adjustedAlpha);
    ctx.lineWidth = 1;

    this.motif.draw(ctx, this, env);

    ctx.restore();
  }
}
