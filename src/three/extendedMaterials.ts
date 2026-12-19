import * as THREE from 'three';

export interface ExtendedMaterials {
  beachSand: THREE.MeshStandardMaterial;
  seaWater: THREE.MeshStandardMaterial;
  whiteStucco: THREE.MeshStandardMaterial;
  tealTrim: THREE.MeshStandardMaterial;
  slateRoof: THREE.MeshStandardMaterial;
  asphaltRoad: THREE.MeshStandardMaterial;
  sidewalkConcrete: THREE.MeshStandardMaterial;
  cooledLava: THREE.MeshStandardMaterial;
  obsidianStone: THREE.MeshStandardMaterial;
  goldMetal: THREE.MeshStandardMaterial;
  copperPatina: THREE.MeshStandardMaterial;
  emeraldFoliage: THREE.MeshStandardMaterial;
  glassPane: THREE.MeshStandardMaterial;
  paintedHullBlue: THREE.MeshStandardMaterial;
  paintedHullRed: THREE.MeshStandardMaterial;
  rubberTire: THREE.MeshStandardMaterial;
  poolWater: THREE.MeshStandardMaterial;
  seaFoam: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeHeightCanvas(
  size: number,
  seed: number,
  mode: 'grain' | 'ripples' | 'slate' | 'stucco' | 'lava' | 'concrete',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const u = x / size;
      const v = y / size;
      let h = 128;
      if (mode === 'ripples') {
        h = 128
          + Math.sin(v * Math.PI * 12 + Math.sin(u * Math.PI * 4) * 1.4) * 46
          + Math.sin(u * Math.PI * 8 + v * Math.PI * 6) * 26
          + (rand() - 0.5) * 10;
      } else if (mode === 'slate') {
        const row = Math.floor(v * 8);
        const seamY = (v * 8) % 1;
        const seamX = ((u * 4 + (row % 2) * 0.5) % 1);
        h = (seamY < 0.08 || seamX < 0.04) ? 55 : 145 + (rand() - 0.5) * 35;
      } else if (mode === 'concrete') {
        const joint = (u % 0.5) < 0.015 || (v % 0.5) < 0.015;
        h = joint ? 40 : 140 + (rand() - 0.5) * 28;
      } else if (mode === 'stucco') {
        h = 128 + Math.sin(u * 24 + v * 12) * 14 + Math.cos(u * 10 - v * 28) * 14 + (rand() - 0.5) * 32;
      } else if (mode === 'lava') {
        h = 128 + Math.sin(u * 18) * Math.cos(v * 18) * 42 + (rand() - 0.5) * 52;
      } else {
        h = 128 + (rand() - 0.5) * 44;
      }
      const val = Math.max(0, Math.min(255, Math.round(h)));
      img.data[idx] = val;
      img.data[idx + 1] = val;
      img.data[idx + 2] = val;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const size = heightCanvas.width;
  const hctx = heightCanvas.getContext('2d')!;
  const src = hctx.getImageData(0, 0, size, size).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = size;
  outCanvas.height = size;
  const octx = outCanvas.getContext('2d')!;
  const dst = octx.createImageData(size, size);

  const sample = (x: number, y: number) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return src[(wy * size + wx) * 4] / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      const idx = (y * size + x) * 4;
      dst.data[idx] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  octx.putImageData(dst, 0, 0);
  return outCanvas;
}

function makeNoiseCanvas(
  size: number,
  seed: number,
  baseRgb: [number, number, number],
  delta: number,
  streakMode: 'none' | 'horizontal' | 'cracks' | 'slate' | 'concrete' = 'none',
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowDrift = streakMode === 'horizontal' ? Math.sin(v * Math.PI * 10) * delta * 0.72 : 0;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;
      let mod = 0;
      if (streakMode === 'slate') {
        const row = Math.floor(v * 8);
        const sy = (v * 8) % 1;
        const sx = (u * 4 + (row % 2) * 0.5) % 1;
        mod = (sy < 0.08 || sx < 0.04) ? -22 : ((row % 3) - 1) * 6;
      } else if (streakMode === 'concrete') {
        const joint = (u % 0.5) < 0.015 || (v % 0.5) < 0.015;
        mod = joint ? -24 : 0;
      }
      const n = (rand() - 0.5) * delta * 2 + rowDrift + mod;
      img.data[idx] = Math.max(0, Math.min(255, Math.round(baseRgb[0] + n)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.round(baseRgb[1] + n)));
      img.data[idx + 2] = Math.max(0, Math.min(255, Math.round(baseRgb[2] + n)));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (streakMode === 'cracks') {
    ctx.strokeStyle = 'rgba(235,96,34,0.58)';
    ctx.lineWidth = Math.max(1.5, size * 0.01);
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 7; j++) {
        cx += (rand() - 0.5) * size * 0.25;
        cy += (rand() - 0.5) * size * 0.25;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
  }
  return c;
}

export function createExtendedMaterials(resolution = 512, maxAniso = 2): ExtendedMaterials {
  const texSize = Math.min(resolution, 512);
  const textures: THREE.Texture[] = [];

  const registerTex = (canvas: HTMLCanvasElement, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  const mkTex = (
    name: string,
    seed: number,
    rgb: [number, number, number],
    delta: number,
    streakMode: 'none' | 'horizontal' | 'cracks' | 'slate' | 'concrete',
    roughness: number,
    metalness = 0.04,
    normalMode?: 'grain' | 'ripples' | 'slate' | 'stucco' | 'lava' | 'concrete',
    normalStrength = 1.6,
    extra?: Partial<THREE.MeshStandardMaterialParameters>,
  ) => {
    const map = registerTex(makeNoiseCanvas(texSize, seed, rgb, delta, streakMode), true);
    let normalMap: THREE.Texture | undefined;
    if (normalMode) {
      normalMap = registerTex(makeNormalFromHeight(makeHeightCanvas(Math.min(texSize, 256), seed + 50, normalMode), normalStrength), false);
    }
    return new THREE.MeshStandardMaterial({
      name,
      map,
      ...(normalMap ? { normalMap, normalScale: new THREE.Vector2(0.55, 0.55) } : {}),
      roughness,
      metalness,
      ...extra,
    });
  };

  const waterNormal = registerTex(makeNormalFromHeight(makeHeightCanvas(256, 808, 'ripples'), 2.2), false);

  const mats: Omit<ExtendedMaterials, 'dispose'> = {
    beachSand: mkTex('mat_beach_sand', 111, [216, 194, 152], 16, 'horizontal', 0.9, 0.02, 'ripples', 1.25),
    seaWater: new THREE.MeshStandardMaterial({
      name: 'mat_sea_water',
      color: 0x1e6b85,
      normalMap: waterNormal,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    poolWater: new THREE.MeshStandardMaterial({
      name: 'mat_pool_water',
      color: 0x2ba0b8,
      normalMap: waterNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.08,
      metalness: 0.06,
      transparent: true,
      opacity: 0.8,
    }),
    seaFoam: new THREE.MeshStandardMaterial({
      name: 'mat_sea_foam',
      color: 0xeaf4f7,
      roughness: 0.72,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    }),
    whiteStucco: mkTex('mat_white_stucco', 222, [224, 217, 204], 11, 'none', 0.88, 0.02, 'stucco', 1.1),
    tealTrim: mkTex('mat_coastal_teal_trim', 333, [50, 110, 122], 12, 'horizontal', 0.48, 0.08, 'grain', 0.9),
    slateRoof: mkTex('mat_slate_roof', 444, [62, 70, 80], 14, 'slate', 0.68, 0.12, 'slate', 2.2, {
      side: THREE.DoubleSide,
    }),
    asphaltRoad: mkTex('mat_asphalt_road', 555, [56, 60, 66], 16, 'none', 0.9, 0.03, 'grain', 1.5),
    sidewalkConcrete: mkTex('mat_sidewalk_concrete', 666, [172, 166, 156], 12, 'concrete', 0.84, 0.03, 'concrete', 1.6),
    cooledLava: mkTex('mat_cooled_lava', 777, [44, 40, 42], 18, 'cracks', 0.88, 0.08, 'lava', 2.6),
    obsidianStone: mkTex('mat_obsidian_stone', 888, [30, 33, 40], 10, 'none', 0.28, 0.26, 'stucco', 1.0),
    goldMetal: new THREE.MeshStandardMaterial({
      name: 'mat_gold_artifact',
      color: 0xdcb454,
      metalness: 0.94,
      roughness: 0.18,
    }),
    copperPatina: mkTex('mat_copper_patina', 999, [72, 130, 116], 16, 'none', 0.46, 0.64, 'stucco', 1.35),
    emeraldFoliage: mkTex('mat_emerald_foliage', 1011, [48, 96, 52], 24, 'none', 0.82, 0.02, 'grain', 1.4, {
      side: THREE.DoubleSide,
    }),
    glassPane: new THREE.MeshStandardMaterial({
      name: 'mat_architectural_glass',
      color: 0x355e75,
      roughness: 0.09,
      metalness: 0.36,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    paintedHullBlue: new THREE.MeshStandardMaterial({
      name: 'mat_painted_hull_blue',
      color: 0x2a5476,
      roughness: 0.34,
      metalness: 0.22,
    }),
    paintedHullRed: new THREE.MeshStandardMaterial({
      name: 'mat_painted_hull_red',
      color: 0x9b3e30,
      roughness: 0.38,
      metalness: 0.18,
    }),
    rubberTire: new THREE.MeshStandardMaterial({
      name: 'mat_rubber_tire',
      color: 0x1e2126,
      roughness: 0.9,
      metalness: 0.04,
    }),
  };

  return {
    ...mats,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(mats).forEach((m) => m.dispose());
    },
  };
}
