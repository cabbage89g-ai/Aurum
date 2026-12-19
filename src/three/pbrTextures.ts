import * as THREE from 'three';

export type PbrMaterialKey =
  | 'coastalLimestone'
  | 'weatheredLimewash'
  | 'agedTimber'
  | 'terracottaTile'
  | 'agedIron'
  | 'ochrePlaster'
  | 'wornStonePaving'
  | 'cobbleYard'
  | 'fabricIndigo'
  | 'fabricTerracotta'
  | 'fabricCream'
  | 'layeredBasalt'
  | 'mossyBasalt'
  | 'carvedRuinStone'
  | 'barkRoot'
  | 'ledgerWood'
  | 'brass'
  | 'plasterInterior'
  | 'urnClay'
  | 'mossGround';

export interface PbrMaterialLibrary {
  materials: Record<PbrMaterialKey, THREE.MeshStandardMaterial>;
  textures: THREE.Texture[];
  resolution: number;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a tileable tangent-space normal map from a grayscale height canvas.
 * Runs at `normalRes` (capped at 512 for speed during preview or 1024 on 2K export)
 * so UI remains snappy while still delivering crisp micro-relief.
 */
function heightToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAnisotropy: number,
  normalSize: number,
): THREE.CanvasTexture {
  const work = document.createElement('canvas');
  work.width = normalSize;
  work.height = normalSize;
  const wctx = work.getContext('2d')!;
  wctx.drawImage(heightCanvas, 0, 0, normalSize, normalSize);
  const src = wctx.getImageData(0, 0, normalSize, normalSize).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = normalSize;
  outCanvas.height = normalSize;
  const octx = outCanvas.getContext('2d')!;
  const out = octx.createImageData(normalSize, normalSize);
  const d = out.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % normalSize) + normalSize) % normalSize;
    const wy = ((y % normalSize) + normalSize) % normalSize;
    return src[(wy * normalSize + wx) * 4] / 255;
  };

  for (let y = 0; y < normalSize; y++) {
    for (let x = 0; x < normalSize; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const u = sample(x, y - 1);
      const dn = sample(x, y + 1);
      const dx = (l - r) * strength;
      const dy = (u - dn) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const idx = (y * normalSize + x) * 4;
      d[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  octx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function wrapDraw(
  ctx: CanvasRenderingContext2D,
  size: number,
  drawFn: (ox: number, oy: number) => void,
) {
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      ctx.save();
      ctx.translate(ox * size, oy * size);
      drawFn(ox, oy);
      ctx.restore();
    }
  }
}

function addMottling(
  ctx: CanvasRenderingContext2D,
  hctx: CanvasRenderingContext2D | null,
  size: number,
  seed: number,
  count: number,
  lightRgba: string,
  darkRgba: string,
  minR: number,
  maxR: number,
) {
  const rand = mulberry32(seed);
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = (minR + rand() * (maxR - minR)) * size;
    const isLight = rand() > 0.48;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, isLight ? lightRgba : darkRgba);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);

    if (hctx) {
      const hg = hctx.createRadialGradient(x, y, 0, x, y, r);
      hg.addColorStop(0, isLight ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)');
      hg.addColorStop(1, 'rgba(128,128,128,0)');
      hctx.fillStyle = hg;
      hctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
}

function finalizeColorTex(c: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

function finalizeDataTex(c: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = maxAniso;
  t.needsUpdate = true;
  return t;
}

interface TextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function buildAshlarStone(
  size: number,
  normalSize: number,
  maxAniso: number,
  opts: {
    seed: number;
    baseHex: string;
    mortarHex: string;
    rows: number;
    cols: number;
    palette: string[];
    normalStrength: number;
    roughMin: number;
    roughMax: number;
    mossAmount?: number;
  },
): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(opts.seed);

  ctx.fillStyle = opts.mortarHex;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#383838';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, size, size);

  const rowH = size / opts.rows;
  const colW = size / opts.cols;
  const gap = Math.max(2, size * 0.008);

  for (let row = 0; row < opts.rows; row++) {
    const offset = row % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= opts.cols; col++) {
      const bx = col * colW + offset;
      const by = row * rowH;
      const bw = colW - gap;
      const bh = rowH - gap;
      const tone = opts.palette[Math.floor(rand() * opts.palette.length)];
      const hVal = Math.floor(155 + rand() * 75);
      const rVal = Math.floor((opts.roughMin + rand() * (opts.roughMax - opts.roughMin)) * 255);

      ctx.fillStyle = tone;
      ctx.fillRect(bx + gap * 0.5, by + gap * 0.5, bw, bh);

      // Subtle bevel edge
      ctx.strokeStyle = 'rgba(255,250,240,0.14)';
      ctx.lineWidth = Math.max(1, size * 0.003);
      ctx.strokeRect(bx + gap * 0.65, by + gap * 0.65, bw - gap * 0.3, bh - gap * 0.3);

      // Chisel speckling
      for (let s = 0; s < 14; s++) {
        const sx = bx + gap * 0.5 + rand() * bw;
        const sy = by + gap * 0.5 + rand() * bh;
        const sr = (0.008 + rand() * 0.025) * colW;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(20,18,14,0.08)';
        ctx.fillRect(sx, sy, sr * 2.2, sr);
      }

      hctx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hctx.fillRect(bx + gap * 0.5, by + gap * 0.5, bw, bh);

      rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rctx.fillRect(bx + gap * 0.5, by + gap * 0.5, bw, bh);

      // Optional restrained moss clinging to horizontal mortar seams
      if (opts.mossAmount && rand() < opts.mossAmount) {
        const mx = bx + rand() * bw * 0.7;
        const mw = bw * (0.25 + rand() * 0.4);
        const mh = gap * (1.8 + rand() * 2.5);
        ctx.fillStyle = 'rgba(63, 99, 54, 0.55)';
        ctx.fillRect(mx, by + bh - mh * 0.3, mw, mh);
        rctx.fillStyle = 'rgb(235,235,235)';
        rctx.fillRect(mx, by + bh - mh * 0.3, mw, mh);
      }
    }
  }

  addMottling(ctx, hctx, size, opts.seed + 99, 90, 'rgba(255,248,232,0.07)', 'rgba(30,28,22,0.09)', 0.05, 0.22);

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, opts.normalStrength, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildPlaster(
  size: number,
  normalSize: number,
  maxAniso: number,
  opts: {
    seed: number;
    baseColor: string;
    lightTint: string;
    darkTint: string;
    streakColor: string;
    roughBase: number;
    normalStrength: number;
  },
): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(opts.seed);

  ctx.fillStyle = opts.baseColor;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#888888';
  hctx.fillRect(0, 0, size, size);
  const rb = Math.round(opts.roughBase * 255);
  rctx.fillStyle = `rgb(${rb},${rb},${rb})`;
  rctx.fillRect(0, 0, size, size);

  addMottling(ctx, hctx, size, opts.seed + 11, 140, opts.lightTint, opts.darkTint, 0.04, 0.24);

  // Subtle trowel arcs
  ctx.lineWidth = Math.max(2, size * 0.008);
  hctx.lineWidth = Math.max(2, size * 0.008);
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = (0.04 + rand() * 0.12) * size;
    const a0 = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,250,240,0.06)' : 'rgba(60,42,24,0.06)';
    ctx.beginPath();
    ctx.arc(x, y, rad, a0, a0 + 0.9);
    ctx.stroke();

    hctx.strokeStyle = rand() > 0.5 ? 'rgba(200,200,200,0.16)' : 'rgba(90,90,90,0.16)';
    hctx.beginPath();
    hctx.arc(x, y, rad, a0, a0 + 0.9);
    hctx.stroke();
  }

  // Gentle vertical weather streaks (salt/rain wash)
  for (let i = 0; i < 24; i++) {
    const sx = rand() * size;
    const sw = (0.01 + rand() * 0.05) * size;
    const sh = (0.25 + rand() * 0.6) * size;
    const g = ctx.createLinearGradient(sx, 0, sx, sh);
    g.addColorStop(0, opts.streakColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, sw, sh);
  }

  // Fine sand grain
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = Math.max(1, size * 0.002);
    hctx.fillStyle = rand() > 0.5 ? 'rgba(230,230,230,0.2)' : 'rgba(60,60,60,0.2)';
    hctx.fillRect(x, y, s, s);
    const rv = Math.round((opts.roughBase + (rand() - 0.5) * 0.18) * 255);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, s * 2, s * 2);
  }

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, opts.normalStrength, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildTimber(
  size: number,
  normalSize: number,
  maxAniso: number,
  opts: {
    seed: number;
    palette: string[];
    planks: number;
    roughBase: number;
    normalStrength: number;
    grainColor: string;
  },
): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(opts.seed);

  const plankW = size / opts.planks;
  ctx.fillStyle = '#241810';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#303030';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e8e8e8';
  rctx.fillRect(0, 0, size, size);

  for (let p = 0; p < opts.planks; p++) {
    const px = p * plankW;
    const gap = Math.max(1.5, size * 0.004);
    ctx.fillStyle = opts.palette[Math.floor(rand() * opts.palette.length)];
    ctx.fillRect(px + gap * 0.5, 0, plankW - gap, size);

    const hv = Math.floor(150 + rand() * 55);
    hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hctx.fillRect(px + gap * 0.5, 0, plankW - gap, size);

    const rv = Math.floor((opts.roughBase + (rand() - 0.5) * 0.14) * 255);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(px + gap * 0.5, 0, plankW - gap, size);

    // Longitudinal grain lines
    const grainLines = 22;
    for (let g = 0; g < grainLines; g++) {
      const gx = px + gap + rand() * (plankW - gap * 2);
      const amp = (0.01 + rand() * 0.03) * plankW;
      const freq = (1 + Math.floor(rand() * 3)) * Math.PI * 2;
      const phase = rand() * Math.PI * 2;
      ctx.strokeStyle = opts.grainColor;
      ctx.globalAlpha = 0.08 + rand() * 0.16;
      ctx.lineWidth = Math.max(1, size * 0.002);
      ctx.beginPath();
      hctx.strokeStyle = rand() > 0.5 ? 'rgba(90,90,90,0.3)' : 'rgba(210,210,210,0.22)';
      hctx.lineWidth = Math.max(1, size * 0.002);
      hctx.beginPath();
      for (let sy = 0; sy <= size; sy += size / 24) {
        const wave = Math.sin((sy / size) * freq + phase) * amp;
        if (sy === 0) {
          ctx.moveTo(gx + wave, sy);
          hctx.moveTo(gx + wave, sy);
        } else {
          ctx.lineTo(gx + wave, sy);
          hctx.lineTo(gx + wave, sy);
        }
      }
      ctx.stroke();
      hctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Cross-butt seam
    const buttY = rand() * size;
    ctx.fillStyle = 'rgba(24,16,10,0.65)';
    ctx.fillRect(px, buttY, plankW, gap);
    hctx.fillStyle = '#383838';
    hctx.fillRect(px, buttY, plankW, gap);
  }

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, opts.normalStrength, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildTerracottaTiles(size: number, normalSize: number, maxAniso: number): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(4109);

  const cols = 12;
  const rows = 8;
  const cw = size / cols;
  const rh = size / rows;
  const palette = ['#a85234', '#b45c3c', '#98472c', '#bd6845', '#8f442a', '#a3573b'];

  ctx.fillStyle = '#4e271a';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#303030';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = row * rh;
      const base = palette[Math.floor(rand() * palette.length)];

      // Barrel curvature gradient
      const cg = ctx.createLinearGradient(x, y, x + cw, y);
      cg.addColorStop(0, '#5f2f1e');
      cg.addColorStop(0.28, base);
      cg.addColorStop(0.55, '#cb744f');
      cg.addColorStop(0.82, base);
      cg.addColorStop(1, '#55281a');
      ctx.fillStyle = cg;
      ctx.fillRect(x, y, cw, rh - size * 0.006);

      // Overlap shadow at bottom edge
      const sg = ctx.createLinearGradient(0, y + rh * 0.72, 0, y + rh);
      sg.addColorStop(0, 'rgba(20,8,4,0)');
      sg.addColorStop(1, 'rgba(20,8,4,0.52)');
      ctx.fillStyle = sg;
      ctx.fillRect(x, y + rh * 0.72, cw, rh * 0.28);

      const hg = hctx.createLinearGradient(x, y, x + cw, y);
      hg.addColorStop(0, '#323232');
      hg.addColorStop(0.5, '#f0f0f0');
      hg.addColorStop(1, '#323232');
      hctx.fillStyle = hg;
      hctx.fillRect(x, y, cw, rh - size * 0.008);

      const rv = Math.floor((0.66 + (rand() - 0.5) * 0.16) * 255);
      rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rctx.fillRect(x, y, cw, rh);
    }
  }

  addMottling(ctx, null, size, 4221, 70, 'rgba(235,210,180,0.08)', 'rgba(35,20,14,0.12)', 0.04, 0.18);

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, 4.2, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildCobble(
  size: number,
  normalSize: number,
  maxAniso: number,
  seed: number,
  palette: string[],
  grout: string,
  count: number,
): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(seed);

  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#3c3c3c';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ececec';
  rctx.fillRect(0, 0, size, size);

  const cells = Math.round(Math.sqrt(count));
  const cell = size / cells;

  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const cx = (col + 0.5 + (rand() - 0.5) * 0.22) * cell;
      const cy = (row + 0.5 + (rand() - 0.5) * 0.22) * cell;
      const w = cell * (0.78 + rand() * 0.14);
      const hh = cell * (0.74 + rand() * 0.16);
      const color = palette[Math.floor(rand() * palette.length)];
      const hv = Math.floor(165 + rand() * 70);
      const rv = Math.floor((0.68 + rand() * 0.22) * 255);
      const rad = Math.min(w, hh) * 0.18;

      wrapDraw(ctx, size, () => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, cy - hh / 2, w, hh, rad);
        ctx.fill();
      });
      wrapDraw(hctx, size, () => {
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.beginPath();
        hctx.roundRect(cx - w / 2, cy - hh / 2, w, hh, rad);
        hctx.fill();
      });
      wrapDraw(rctx, size, () => {
        rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
        rctx.beginPath();
        rctx.roundRect(cx - w / 2, cy - hh / 2, w, hh, rad);
        rctx.fill();
      });
    }
  }

  addMottling(ctx, hctx, size, seed + 51, 80, 'rgba(255,246,228,0.06)', 'rgba(28,24,18,0.08)', 0.05, 0.2);

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, 3.6, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildFabricAwning(
  size: number,
  normalSize: number,
  maxAniso: number,
  stripeA: string,
  stripeB: string,
): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);

  const stripes = 8;
  const sw = size / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * sw, 0, sw, size);
  }
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  // Subtle linen weave
  const step = Math.max(4, Math.floor(size / 128));
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    ctx.fillRect(0, y, size, 1);
    hctx.fillStyle = 'rgba(200,200,200,0.18)';
    hctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(x, 0, 1, size);
    hctx.fillStyle = 'rgba(80,80,80,0.18)';
    hctx.fillRect(x, 0, 1, size);
  }

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, 1.3, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildAgedIron(size: number, normalSize: number, maxAniso: number): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);
  const rand = mulberry32(9901);

  ctx.fillStyle = '#2d3135';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#808080';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#707070';
  rctx.fillRect(0, 0, size, size);

  addMottling(ctx, hctx, size, 9912, 110, 'rgba(130,136,142,0.12)', 'rgba(92,56,36,0.16)', 0.03, 0.16);
  for (let i = 0; i < 60; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = (0.04 + rand() * 0.12) * size;
    rctx.fillStyle = rand() > 0.5 ? 'rgba(165,165,165,0.22)' : 'rgba(65,65,65,0.22)';
    rctx.fillRect(x, y, w, Math.max(2, size * 0.01));
  }

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, 1.8, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

function buildCarvedRuinBand(size: number, normalSize: number, maxAniso: number): TextureSet {
  const [c, ctx] = makeCanvas(size);
  const [h, hctx] = makeCanvas(size);
  const [r, rctx] = makeCanvas(size);

  ctx.fillStyle = '#4e524e';
  ctx.fillRect(0, 0, size, size);
  hctx.fillStyle = '#7a7a7a';
  hctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  // Geometric stepped-fret carved band (abstract, zero legible text or logos)
  const units = 8;
  const uw = size / units;
  ctx.strokeStyle = '#363a35';
  ctx.lineWidth = Math.max(4, size * 0.015);
  hctx.strokeStyle = '#2a2a2a';
  hctx.lineWidth = Math.max(4, size * 0.015);

  for (let i = 0; i < units; i++) {
    const x = i * uw;
    const pad = uw * 0.14;
    ctx.strokeRect(x + pad, size * 0.18, uw - pad * 2, size * 0.64);
    ctx.strokeRect(x + pad * 1.9, size * 0.34, uw - pad * 3.8, size * 0.32);

    hctx.strokeRect(x + pad, size * 0.18, uw - pad * 2, size * 0.64);
    hctx.strokeRect(x + pad * 1.9, size * 0.34, uw - pad * 3.8, size * 0.32);
  }
  addMottling(ctx, hctx, size, 7721, 90, 'rgba(130,136,120,0.09)', 'rgba(26,30,24,0.12)', 0.04, 0.2);

  return {
    map: finalizeColorTex(c, maxAniso),
    normalMap: heightToNormalTexture(h, 3.8, maxAniso, normalSize),
    roughnessMap: finalizeDataTex(r, maxAniso),
  };
}

export function createPbrMaterialLibrary(
  resolution: number,
  maxAnisotropy: number,
): PbrMaterialLibrary {
  const normalSize = Math.min(resolution, 512);
  const textures: THREE.Texture[] = [];

  const track = (set: TextureSet) => {
    textures.push(set.map, set.normalMap, set.roughnessMap);
    return set;
  };

  const mkMat = (
    set: TextureSet,
    opts: {
      roughness?: number;
      metalness?: number;
      normalScale?: number;
      side?: THREE.Side;
      name: string;
    },
  ) => {
    const m = new THREE.MeshStandardMaterial({
      name: opts.name,
      color: 0xffffff,
      map: set.map,
      normalMap: set.normalMap,
      normalScale: new THREE.Vector2(opts.normalScale ?? 1.0, opts.normalScale ?? 1.0),
      roughnessMap: set.roughnessMap,
      roughness: opts.roughness ?? 1.0,
      metalness: opts.metalness ?? 0.04,
      side: opts.side ?? THREE.FrontSide,
    });
    return m;
  };

  const limestoneSet = track(
    buildAshlarStone(resolution, normalSize, maxAnisotropy, {
      seed: 1001,
      baseHex: '#d5c7ad',
      mortarHex: '#8d806a',
      rows: 6,
      cols: 4,
      palette: ['#d6c7ab', '#cbb99b', '#dfd2ba', '#c4b192', '#d0c0a5'],
      normalStrength: 3.1,
      roughMin: 0.78,
      roughMax: 0.94,
    }),
  );

  const limewashSet = track(
    buildPlaster(resolution, normalSize, maxAnisotropy, {
      seed: 1021,
      baseColor: '#cfc3ae',
      lightTint: 'rgba(248,242,230,0.12)',
      darkTint: 'rgba(102,90,72,0.16)',
      streakColor: 'rgba(92,80,62,0.2)',
      roughBase: 0.9,
      normalStrength: 1.8,
    }),
  );

  const ochreSet = track(
    buildPlaster(resolution, normalSize, maxAnisotropy, {
      seed: 2041,
      baseColor: '#c98b4b',
      lightTint: 'rgba(246,204,142,0.14)',
      darkTint: 'rgba(118,68,28,0.15)',
      streakColor: 'rgba(92,58,28,0.14)',
      roughBase: 0.86,
      normalStrength: 1.8,
    }),
  );

  const interiorPlasterSet = track(
    buildPlaster(Math.min(resolution, 1024), normalSize, maxAnisotropy, {
      seed: 2081,
      baseColor: '#d8cfc0',
      lightTint: 'rgba(252,248,238,0.1)',
      darkTint: 'rgba(128,118,100,0.08)',
      streakColor: 'rgba(110,98,80,0.08)',
      roughBase: 0.9,
      normalStrength: 1.0,
    }),
  );

  const agedTimberSet = track(
    buildTimber(resolution, normalSize, maxAnisotropy, {
      seed: 3001,
      palette: ['#5f432b', '#523822', '#6b4b30', '#4a321f', '#63452d'],
      planks: 6,
      roughBase: 0.78,
      normalStrength: 2.6,
      grainColor: '#26170c',
    }),
  );

  const ledgerWoodSet = track(
    buildTimber(Math.min(resolution, 1024), normalSize, maxAnisotropy, {
      seed: 3051,
      palette: ['#6e4126', '#613820', '#7a4a2c'],
      planks: 4,
      roughBase: 0.44,
      normalStrength: 1.6,
      grainColor: '#2c170a',
    }),
  );

  const terracottaSet = track(buildTerracottaTiles(resolution, normalSize, maxAnisotropy));

  const ironSet = track(buildAgedIron(Math.min(resolution, 1024), normalSize, maxAnisotropy));

  const pavingSet = track(
    buildCobble(resolution, normalSize, maxAnisotropy, 5001, ['#c8b99f', '#bba98c', '#d1c4ac', '#afa086', '#c2b298'], '#7d715c', 36),
  );

  const cobbleYardSet = track(
    buildCobble(resolution, normalSize, maxAnisotropy, 5051, ['#8b857b', '#7b756c', '#989187', '#716c64'], '#4c4943', 64),
  );

  const basaltSet = track(
    buildAshlarStone(resolution, normalSize, maxAnisotropy, {
      seed: 6001,
      baseHex: '#484c4a',
      mortarHex: '#252826',
      rows: 5,
      cols: 3,
      palette: ['#4b4f4d', '#3e4240', '#555956', '#444845', '#50534f'],
      normalStrength: 4.2,
      roughMin: 0.8,
      roughMax: 0.96,
      mossAmount: 0.14,
    }),
  );

  const mossyBasaltSet = track(
    buildAshlarStone(resolution, normalSize, maxAnisotropy, {
      seed: 6101,
      baseHex: '#434843',
      mortarHex: '#243022',
      rows: 5,
      cols: 4,
      palette: ['#454a44', '#3c413b', '#4d524b', '#3f453e'],
      normalStrength: 4.2,
      roughMin: 0.82,
      roughMax: 0.97,
      mossAmount: 0.55,
    }),
  );

  const carvedSet = track(buildCarvedRuinBand(Math.min(resolution, 1024), normalSize, maxAnisotropy));

  const barkSet = track(
    buildTimber(Math.min(resolution, 1024), normalSize, maxAnisotropy, {
      seed: 7001,
      palette: ['#4a3c2f', '#3c3025', '#544535'],
      planks: 3,
      roughBase: 0.9,
      normalStrength: 3.4,
      grainColor: '#1e1610',
    }),
  );

  const fabricIndigoSet = track(buildFabricAwning(Math.min(resolution, 1024), normalSize, maxAnisotropy, '#2e4e6e', '#e7dcc8'));
  const fabricTerraSet = track(buildFabricAwning(Math.min(resolution, 1024), normalSize, maxAnisotropy, '#a64d36', '#ebe0cc'));
  const fabricCreamSet = track(buildFabricAwning(Math.min(resolution, 1024), normalSize, maxAnisotropy, '#cbb284', '#eee6d6'));

  const urnClaySet = track(
    buildPlaster(Math.min(resolution, 512), Math.min(normalSize, 256), maxAnisotropy, {
      seed: 8001,
      baseColor: '#a46445',
      lightTint: 'rgba(220,160,120,0.12)',
      darkTint: 'rgba(72,38,24,0.16)',
      streakColor: 'rgba(60,36,20,0.12)',
      roughBase: 0.78,
      normalStrength: 1.4,
    }),
  );

  const mossGroundSet = track(
    buildPlaster(Math.min(resolution, 512), Math.min(normalSize, 256), maxAnisotropy, {
      seed: 8081,
      baseColor: '#3f5a38',
      lightTint: 'rgba(104,132,74,0.2)',
      darkTint: 'rgba(26,38,22,0.22)',
      streakColor: 'rgba(30,44,24,0.08)',
      roughBase: 0.95,
      normalStrength: 2.2,
    }),
  );

  const brassMat = new THREE.MeshStandardMaterial({
    name: 'mat_aged_brass',
    color: 0xc29c56,
    metalness: 0.86,
    roughness: 0.28,
  });

  const materials: Record<PbrMaterialKey, THREE.MeshStandardMaterial> = {
    coastalLimestone: mkMat(limestoneSet, { name: 'mat_coastal_limestone', normalScale: 0.95 }),
    weatheredLimewash: mkMat(limewashSet, { name: 'mat_weathered_limewash', normalScale: 0.55 }),
    agedTimber: mkMat(agedTimberSet, { name: 'mat_aged_timber', normalScale: 0.85 }),
    terracottaTile: mkMat(terracottaSet, { name: 'mat_terracotta_tile', normalScale: 1.1, side: THREE.DoubleSide }),
    agedIron: mkMat(ironSet, { name: 'mat_aged_iron', metalness: 0.78, roughness: 0.58, normalScale: 0.65 }),
    ochrePlaster: mkMat(ochreSet, { name: 'mat_ochre_plaster', normalScale: 0.65 }),
    wornStonePaving: mkMat(pavingSet, { name: 'mat_worn_stone_paving', normalScale: 0.9 }),
    cobbleYard: mkMat(cobbleYardSet, { name: 'mat_cobble_loading_yard', normalScale: 0.95 }),
    fabricIndigo: mkMat(fabricIndigoSet, { name: 'mat_fabric_awning_indigo', normalScale: 0.45, side: THREE.DoubleSide }),
    fabricTerracotta: mkMat(fabricTerraSet, { name: 'mat_fabric_awning_terracotta', normalScale: 0.45, side: THREE.DoubleSide }),
    fabricCream: mkMat(fabricCreamSet, { name: 'mat_fabric_awning_cream', normalScale: 0.45, side: THREE.DoubleSide }),
    layeredBasalt: mkMat(basaltSet, { name: 'mat_layered_basalt', normalScale: 1.1 }),
    mossyBasalt: mkMat(mossyBasaltSet, { name: 'mat_mossy_basalt', normalScale: 1.15 }),
    carvedRuinStone: mkMat(carvedSet, { name: 'mat_carved_ruin_stone', normalScale: 1.0 }),
    barkRoot: mkMat(barkSet, { name: 'mat_exposed_root', normalScale: 1.05 }),
    ledgerWood: mkMat(ledgerWoodSet, { name: 'mat_ledger_wood', normalScale: 0.5 }),
    brass: brassMat,
    plasterInterior: mkMat(interiorPlasterSet, { name: 'mat_plaster_interior', normalScale: 0.4 }),
    urnClay: mkMat(urnClaySet, { name: 'mat_urn_clay', normalScale: 0.65, side: THREE.DoubleSide }),
    mossGround: mkMat(mossGroundSet, { name: 'mat_moss_patch', normalScale: 0.8 }),
  };

  return {
    materials,
    textures,
    resolution,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => m.dispose());
    },
  };
}
