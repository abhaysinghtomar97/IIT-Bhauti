import * as THREE from 'three';

export const M = {};
export const TEX = {};

const TEX_LIST = {
  asphalt: ['asphalt_c.jpg', 'asphalt_n.jpg'],
  brick: ['brick_c.jpg', 'brick_n.jpg'],
  concrete: ['concrete_c.jpg', 'concrete_n.jpg'],
  grass: ['grass_c.jpg', 'grass_n.jpg'],
  plaster: ['plaster_c.jpg', 'plaster_n.jpg'],
  wood: ['wood_c.jpg', 'wood_n.jpg'],
  stone: ['stone_c.jpg', 'stone_n.jpg'],
  dust: ['dust_c.jpg', 'dust_n.jpg'],
  cobble: ['cobble_c.jpg', 'cobble_n.jpg'],
  bark: ['bark_c.jpg', 'bark_n.jpg'],
};

function configure(tex, isColor, aniso) {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

export async function loadMaterials(renderer) {
  const loader = new THREE.TextureLoader();
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const jobs = [];
  for (const [key, [colorFile, normalFile]] of Object.entries(TEX_LIST)) {
    jobs.push(
      loader.loadAsync(`/textures/${colorFile}`).then((t) => {
        TEX[key + '_c'] = configure(t, true, aniso);
      })
    );
    jobs.push(
      loader.loadAsync(`/textures/${normalFile}`).then((t) => {
        TEX[key + '_n'] = configure(t, false, aniso);
      })
    );
  }
  await Promise.all(jobs);

  const std = (opts) => new THREE.MeshStandardMaterial(opts);
  const mapped = (key, opts = {}) =>
    std({
      map: TEX[key + '_c'],
      normalMap: TEX[key + '_n'],
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.9,
      metalness: 0.0,
      ...opts,
    });

  // Ground & surfaces
  M.asphalt = mapped('asphalt', { roughness: 0.94, color: 0x9c9c9c });
  M.asphaltDark = mapped('asphalt', { roughness: 0.9, color: 0x707070 });
  M.sidewalk = mapped('concrete', { roughness: 0.92, color: 0xd6cec0 });
  M.concrete = mapped('concrete', { roughness: 0.9, color: 0xd9d4ca });
  M.concreteDark = mapped('concrete', { roughness: 0.92, color: 0x9a948a });
  M.brick = mapped('brick', { roughness: 0.93 });
  M.brickWarm = mapped('brick', { roughness: 0.93, color: 0xffe0c8 });
  M.brickDark = mapped('brick', { roughness: 0.93, color: 0xbfa69a });
  M.plaster = mapped('plaster', { roughness: 0.95, color: 0xf2ede3 });
  M.grass = mapped('grass', { roughness: 1.0, color: 0xc4d6a4 });
  M.dust = mapped('dust', { roughness: 1.0, color: 0xe3c8a0 });
  M.cobble = mapped('cobble', { roughness: 0.95, color: 0xcfc8bd });
  M.stone = mapped('stone', { roughness: 0.95, color: 0xd8d2c8 });
  M.wood = mapped('wood', { roughness: 0.82, color: 0xe7d3b8 });
  M.woodDark = mapped('wood', { roughness: 0.8, color: 0x9b7a58 });
  M.bark = mapped('bark', { roughness: 0.95 });
  M.roof = std({ color: 0x3a4350, roughness: 0.62, metalness: 0.25 });
  M.roofRed = std({ color: 0x8a4635, roughness: 0.8 });

  // Man-made flat colors
  M.metal = std({ color: 0x4a5058, roughness: 0.45, metalness: 0.65 });
  M.metalDark = std({ color: 0x23272c, roughness: 0.5, metalness: 0.6 });
  M.metalLight = std({ color: 0xa9b1b8, roughness: 0.35, metalness: 0.7 });
  M.white = std({ color: 0xefe9dd, roughness: 0.8 });
  M.black = std({ color: 0x15171a, roughness: 0.7 });
  M.red = std({ color: 0xc23a2c, roughness: 0.75 });
  M.maroon = std({ color: 0x7e2230, roughness: 0.75 });
  M.yellow = std({ color: 0xf2c230, roughness: 0.7 });
  M.green = std({ color: 0x2e7d4f, roughness: 0.75 });
  M.greenDark = std({ color: 0x1f5236, roughness: 0.75 });
  M.orange = std({ color: 0xf26b1d, roughness: 0.7 });
  M.blue = std({ color: 0x1f5fbf, roughness: 0.75 });
  M.pink = std({ color: 0xff6fa5, roughness: 0.7 });
  M.cream = std({ color: 0xf6e7c8, roughness: 0.85 });
  M.courtGreen = std({ color: 0x2c6e55, roughness: 0.92 });
  M.courtBlue = std({ color: 0x2a5b8f, roughness: 0.92 });
  M.lineWhite = std({ color: 0xf2f0e8, roughness: 0.85 });

  // Glass & lights
  M.glass = std({ color: 0x16242f, roughness: 0.14, metalness: 0.55 });
  M.glassBlue = std({ color: 0x1d3a4d, roughness: 0.12, metalness: 0.6 });
  M.windowGlow = std({
    color: 0x2b2418,
    emissive: 0xffb24d,
    emissiveIntensity: 0.05,
    roughness: 0.3,
    metalness: 0.2,
  });
  M.windowDim = std({
    color: 0x101a22,
    emissive: 0x2c3d52,
    emissiveIntensity: 0.02,
    roughness: 0.25,
    metalness: 0.4,
  });
  M.lampGlow = std({
    color: 0xfff1cf,
    emissive: 0xffc46b,
    emissiveIntensity: 0.1,
    roughness: 0.4,
  });
  M.sunPanel = std({ color: 0x1b2f55, roughness: 0.25, metalness: 0.7 });
  M.waterBlue = std({ color: 0x2a6f8f, roughness: 0.2, metalness: 0.3 });
  M.peach = std({ color: 0xe9c9a8, roughness: 0.85 });
  M.sand = std({ color: 0xd9b98a, roughness: 1.0 });

  // Foliage (low-poly tinted greens)
  M.leafDark = std({ color: 0x274d2b, roughness: 1.0, flatShading: true });
  M.leafMid = std({ color: 0x35683a, roughness: 1.0, flatShading: true });
  M.leafLight = std({ color: 0x4f8a48, roughness: 1.0, flatShading: true });
  M.leafGolden = std({ color: 0x8a7a34, roughness: 1.0, flatShading: true });

  return M;
}

const _boxCache = new Map();

/**
 * Scale BoxGeometry UVs to world meters so that a shared material tiles at
 * a consistent physical size (tile = meters per texture repeat).
 */
export function worldUVBox(geo, w, h, d, tile = 1) {
  const uv = geo.attributes.uv;
  const dims = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, (uv.getX(idx) * dims[f][0]) / tile, (uv.getY(idx) * dims[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

export function worldUVPlane(geo, w, h, tile = 1) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  }
  uv.needsUpdate = true;
  return geo;
}

export function boxGeo(w, h, d, tile = 1) {
  const key = `${w}|${h}|${d}|${tile}`;
  if (!_boxCache.has(key)) {
    _boxCache.set(key, worldUVBox(new THREE.BoxGeometry(w, h, d), w, h, d, tile));
  }
  return _boxCache.get(key);
}

/** Add a textured box positioned by its CENTER. */
export function addBox(parent, w, h, d, mat, x, y, z, opts = {}) {
  const { tile = 0, cast = true, receive = true, rotY = 0, rotX = 0, rotZ = 0, name = '' } = opts;
  const geo = tile ? boxGeo(w, h, d, tile) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, rotY, rotZ);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** Add a textured plane. Default orientation faces +Z. */
export function addPlane(parent, w, h, mat, x, y, z, opts = {}) {
  const { tile = 0, rotY = 0, rotX = 0, rotZ = 0, receive = true, cast = false, name = '' } = opts;
  const geo = tile ? worldUVPlane(new THREE.PlaneGeometry(w, h), w, h, tile) : new THREE.PlaneGeometry(w, h);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, rotY, rotZ);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

const flatCache = new Map();
export function flatMat(color, roughness = 0.85, metalness = 0, extra = {}) {
  const key = `${color}|${roughness}|${metalness}|${JSON.stringify(extra)}`;
  if (!flatCache.has(key)) {
    flatCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  }
  return flatCache.get(key);
}
