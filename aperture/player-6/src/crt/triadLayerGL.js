import { makeTile, MASK_KINDS } from './triadMask.js';
import { createInstability } from './instability.js';

// Couche CRT « triad » sur la carte graphique : même image que triadLayer.js,
// mais le masque, la rémanence et l'assemblage sont des shaders. La version
// CPU reste celle des outils de capture (vidéo publiée) et du repli.

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Masque + phosphore. La ligne 0 des textures est le haut de l'image.
const TRIAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uCells;
uniform sampler2D uTile;    // R intensité, G ambiance, B canal ; un masque par bloc
uniform sampler2D uPersist;
uniform int uPs, uRes, uKind, uTearHeight;
uniform bool uStagX, uStagY, uInvert;
uniform ivec2 uJitter;
uniform float uTearY, uBright;
uniform int uTearShift;
uniform vec3 uDecay;
out vec4 outColor;

int fdiv(int a, int b) { return a >= 0 ? a / b : -((-a + b - 1) / b); }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int half_ = uPs / 2;
  int y = px.y - uJitter.y;
  int cy = fdiv(y, uPs);
  float top = float(cy * uPs + uJitter.y);
  int x = px.x - uJitter.x;
  if (uStagX && (cy & 1) == 1) x -= half_;
  if (uTearY >= 0.0 && top > uTearY && top < uTearY + float(uTearHeight)) x -= uTearShift;
  int cx = fdiv(x, uPs);
  if (uStagY && (cx & 1) == 1) { y -= half_; cy = fdiv(y, uPs); }

  vec3 lit = vec3(0.0);
  if (cx >= 0 && cy >= 0 && cx < uRes && cy < uRes) {
    vec3 c = floor(texelFetch(uCells, ivec2(cx, cy), 0).rgb * 255.0 + 0.5);
    if (uInvert) c = 255.0 - c;
    c = min(vec3(255.0), c * uBright);
    vec3 t = texelFetch(uTile, ivec2(x - cx * uPs, y - cy * uPs + uKind * uPs), 0).rgb;
    int chan = int(t.b);
    vec3 weight = vec3(t.g);
    if (chan == 0) weight.r += t.r;
    else if (chan == 1) weight.g += t.r;
    else if (chan == 2) weight.b += t.r;
    lit = min(vec3(255.0), floor(c * weight + 0.5));
  }
  vec3 old = floor(texelFetch(uPersist, px, 0).rgb * 255.0 + 0.5);
  outColor = vec4(max(lit, floor(old * uDecay)) / 255.0, 1.0);
}`;

// Assemblage : rémanence, masque, halo, barre de roll, vignette.
const COMPOSE = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uTriad;
uniform sampler2D uGhost;
uniform float uSize, uGhostAlpha, uGlow, uRoll;
out vec4 outColor;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  vec3 c = texelFetch(uTriad, px, 0).rgb;
  if (uGhostAlpha > 0.0) c += texelFetch(uGhost, px, 0).rgb * uGhostAlpha;
  c = min(c, 1.0);
  c = min(c + textureLod(uTriad, gl_FragCoord.xy / uSize, 3.0).rgb * uGlow, 1.0);
  float bar = 1.0 - abs(gl_FragCoord.y - uRoll) / (uSize * 0.18);
  c = min(c + max(bar, 0.0) * 0.07, 1.0);
  float d = distance(gl_FragCoord.xy, vec2(uSize * 0.5));
  c *= 1.0 - 0.5 * clamp((d - uSize * 0.35) / (uSize * 0.39), 0.0, 1.0);
  outColor = vec4(c, 1.0);
}`;

// Copie à l'écran : la ligne 0 des textures passe en haut.
const SCREEN = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uImage;
uniform int uHeight;
out vec4 outColor;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  outColor = texelFetch(uImage, ivec2(px.x, uHeight - 1 - px.y), 0);
}`;

const DECAY = [239 / 256, 230 / 256, 222 / 256]; // voir phosphor.js

function buildProgram(gl, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error('shader: ' + gl.getAttachedShaders(program).map((s) => gl.getShaderInfoLog(s)).join(' ')
      + gl.getProgramInfoLog(program));
  }
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i).name;
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

export function createTriadLayerGL({ gl, size, cellSize, config, mask = 0, loopSeconds = 10 }) {
  const S = size;
  const ps = cellSize;
  const res = S / ps;
  const triad = buildProgram(gl, TRIAD);
  const compose = buildProgram(gl, COMPOSE);
  const screen = buildProgram(gl, SCREEN);
  gl.bindVertexArray(gl.createVertexArray());
  gl.disable(gl.BLEND);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  function texture(internal, w, h, format, type, data, levels = 1) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, levels, internal, w, h);
    if (data) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_NEAREST : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, levels > 1 ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }

  function target(levels) {
    const tex = texture(gl.RGBA8, S, S, gl.RGBA, gl.UNSIGNED_BYTE, null, levels);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
    return { tex, fbo };
  }

  const tiles = MASK_KINDS.map((kind) => makeTile(ps, kind));
  const tileData = new Float32Array(ps * ps * MASK_KINDS.length * 4);
  tiles.forEach((tile, k) => {
    for (let i = 0; i < ps * ps; i++) {
      tileData.set([tile.sw[i], tile.amb[i], tile.chan[i], 1], (k * ps * ps + i) * 4);
    }
  });
  const tileTex = texture(gl.RGBA32F, ps, ps * MASK_KINDS.length, gl.RGBA, gl.FLOAT, tileData);
  const cellsTex = texture(gl.RGB8, res, res, gl.RGB, gl.UNSIGNED_BYTE, null);
  let persist = [target(4), target(4)]; // niveau 3 : l'image réduite 8 fois, pour le halo
  let image = [target(1), target(1)];
  let instability = null;
  let shown = null;

  function bind(unit, tex, location) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(location, unit);
  }

  function reset() {
    gl.clearColor(0, 0, 0, 1);
    for (const t of [...persist, ...image]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }

  return {
    size: S,
    cells: res,

    // Nouvelle composition : tube propre, incidents datés par la graine.
    load(seed) {
      instability = createInstability(config, mask, loopSeconds, seed);
      shown = null;
      reset();
    },

    // cells : l'art réduit en cellules. ticks : temps écoulé depuis l'image
    // précédente, en 1/60 s, pour que les traînées durent autant à toute cadence.
    render(cells, loopT, ticks = 1) {
      const state = instability.update(S, loopT);
      const tile = tiles[MASK_KINDS.indexOf(state.kind)];
      gl.viewport(0, 0, S, S);

      if (cells !== shown) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, cellsTex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, res, res, gl.RGB, gl.UNSIGNED_BYTE, cells);
        shown = cells;
      }

      let u = triad.uniforms;
      gl.useProgram(triad.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, persist[1].fbo);
      bind(0, cellsTex, u.uCells);
      bind(1, tileTex, u.uTile);
      bind(2, persist[0].tex, u.uPersist);
      gl.uniform1i(u.uPs, ps);
      gl.uniform1i(u.uRes, res);
      gl.uniform1i(u.uKind, MASK_KINDS.indexOf(state.kind));
      gl.uniform1i(u.uTearHeight, Math.max(1, Math.round(30 * S / 720)));
      gl.uniform1i(u.uStagX, tile.stagX ? 1 : 0);
      gl.uniform1i(u.uStagY, tile.stagY ? 1 : 0);
      gl.uniform1i(u.uInvert, state.invert ? 1 : 0);
      gl.uniform2i(u.uJitter, state.jx | 0, state.jy | 0);
      gl.uniform1f(u.uTearY, state.tearY);
      gl.uniform1i(u.uTearShift, state.tearShift | 0);
      gl.uniform1f(u.uBright, state.brightness * config.gain);
      gl.uniform3f(u.uDecay, DECAY[0] ** ticks, DECAY[1] ** ticks, DECAY[2] ** ticks);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      persist = [persist[1], persist[0]];

      u = compose.uniforms;
      gl.useProgram(compose.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, image[1].fbo);
      bind(0, persist[0].tex, u.uTriad);
      gl.generateMipmap(gl.TEXTURE_2D);
      bind(1, image[0].tex, u.uGhost);
      gl.uniform1f(u.uSize, S);
      gl.uniform1f(u.uGhostAlpha, state.ghostAlpha);
      gl.uniform1f(u.uGlow, config.glow);
      gl.uniform1f(u.uRoll, state.roll);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      image = [image[1], image[0]];

      gl.useProgram(screen.program);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      bind(0, image[0].tex, screen.uniforms.uImage);
      gl.uniform1i(screen.uniforms.uHeight, S);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
