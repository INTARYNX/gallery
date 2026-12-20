// Magasin des nuages de points des modèles 3D (viaduc, temple, colisée,
// crânes). Les fichiers de src/models/data/ s'y enregistrent à leur
// chargement ; le décodage ne se fait qu'à la première utilisation.
//
// Les données sont lourdes (de 260 Ko à 1 Mo par modèle) : le navigateur ne
// charge que celui dont la graine a besoin (voir main.js), les outils Node
// les chargent tous (tools/render.mjs).

const raw = new Map();
const decoded = new Map();

export function registerModelData(id, body) {
  raw.set(id, body);
}

export function hasModelData(id) {
  return raw.has(id);
}

function base64ToBytes(text) {
  if (typeof atob === 'function') {
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return Uint8Array.from(Buffer.from(text, 'base64'));
}

// Modèle décodé : positions centrées sur la boite englobante, normales
// unitaires, albédo, occlusion ambiante et drapeau émissif.
export function getModel(id) {
  let model = decoded.get(id);
  if (model) return model;
  const body = raw.get(id);
  if (!body) throw new Error('Modèle 3D non chargé : ' + id);

  const { count, format, min, max } = body;
  const bytes = base64ToBytes(body.data);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const center = [0, 1, 2].map((a) => (min[a] + max[a]) / 2);
  const span = [0, 1, 2].map((a) => (max[a] - min[a]) || 1);

  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  const albedo = new Float32Array(count);
  const ao = new Float32Array(count);
  const emissive = new Uint8Array(count);
  let radius = 0;

  for (let i = 0; i < count; i++) {
    const o = i * format;
    for (let a = 0; a < 3; a++) {
      pos[i * 3 + a] = min[a] + view.getUint16(o + a * 2, true) / 65535 * span[a] - center[a];
    }
    radius = Math.max(radius, Math.hypot(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));

    // Normale : projection octaédrique sur deux octets.
    const u = bytes[o + 6] / 255 * 2 - 1;
    const v = bytes[o + 7] / 255 * 2 - 1;
    let nx = u, ny = v, nz = 1 - Math.abs(u) - Math.abs(v);
    if (nz < 0) {
      nx = (1 - Math.abs(v)) * (u >= 0 ? 1 : -1);
      ny = (1 - Math.abs(u)) * (v >= 0 ? 1 : -1);
    }
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm[i * 3] = nx / l;
    nrm[i * 3 + 1] = ny / l;
    nrm[i * 3 + 2] = nz / l;

    const flags = bytes[o + 8];
    ao[i] = (flags & 15) / 15;
    emissive[i] = (flags & 16) ? 1 : 0;
    albedo[i] = bytes[o + 9] / 255 * 1.25;
  }

  model = { id, count, pos, nrm, albedo, ao, emissive, radius, step: body.step, sun: body.sun, pitch: body.pitch };
  decoded.set(id, model);
  return model;
}
