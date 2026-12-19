import * as THREE from 'three';

/**
 * Deterministic pseudo-random helper so every exported GLB and rebuild
 * produces identical realistic organic silhouettes.
 */
function seededRand(seed: number): () => number {
  let s = (Math.floor(seed * 9973) + 1234567) >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Smooth low-frequency pseudo-noise displacement for rocky facets & cliffs.
 */
function hash3(x: number, y: number, z: number, seed: number): number {
  const n = Math.sin(x * 1.73 + y * 2.41 + z * 1.97 + seed * 3.13) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

/**
 * Creates a stratified, weathered boulder with flat sedimentary bottom & sculpted facets.
 * Pivot sits at bottom-center (Y = 0).
 */
export function createOrganicBoulder(
  name: string,
  radius: number,
  heightScale: number,
  material: THREE.Material,
  seed = 1,
  detail = 2,
): THREE.Mesh {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Layered geological strata + faceted angular noise
    const strata = Math.sin(y * (4.2 / Math.max(0.4, radius)) + seed) * 0.11;
    const coarse = hash3(Math.round(x * 1.2), Math.round(y * 1.6), Math.round(z * 1.2), seed) * 0.16;
    const scale = 1 + strata + coarse;
    x *= scale * 1.08;
    z *= scale * 0.96;
    y *= heightScale * (1 + coarse * 0.35);
    // Flatten underside slightly so rock grounds solidly
    if (y < -radius * heightScale * 0.45) {
      y = -radius * heightScale * 0.45;
    }
    pos.setXYZ(i, x, y + radius * heightScale * 0.45, z);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a sculptural stratified cliff massif from overlapping weathered rock slabs,
 * stepped horizontal ledges, and corner boulders — never a sharp plain box.
 */
export function createStratifiedCliffBlock(
  name: string,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  material: THREE.Material,
  accentMat?: THREE.Material,
  seed = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rand = seededRand(seed);
  const w = Math.max(0.6, maxX - minX);
  const h = Math.max(0.6, maxY - minY);
  const d = Math.max(0.6, maxZ - minZ);
  const cx = (minX + maxX) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  // Build 3 stepped sedimentary strata layers, subtly displaced & tapered upward
  const layers = 3;
  for (let l = 0; l < layers; l++) {
    const t0 = l / layers;
    const t1 = (l + 1) / layers;
    const lh = (t1 - t0) * h + 0.18;
    const shrink = 1 - t0 * 0.14;
    const geo = new THREE.BoxGeometry(w * shrink, lh, d * shrink, 4, 2, 4);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const isBottom = l === 0 && y < -lh * 0.42;
      const edge = Math.abs(x) / (w * shrink * 0.5) > 0.72 || Math.abs(z) / (d * shrink * 0.5) > 0.72;
      if (edge && !isBottom) {
        const disp = hash3(x * 0.6, y * 0.9 + l * 3, z * 0.6, seed + l * 7) * 0.36;
        x += Math.sign(x) * disp * 0.55;
        z += Math.sign(z) * disp * 0.55;
      }
      if (y > lh * 0.35) {
        // Gentle sloped irregular crest on top layer
        y += hash3(x * 0.4, 0.5, z * 0.4, seed + l * 11) * (l === layers - 1 ? 0.38 : 0.16);
      }
      pos.setXYZ(i, x, y, z);
    }
    geo.computeVertexNormals();
    const layerMesh = new THREE.Mesh(geo, l === layers - 1 && accentMat ? accentMat : material);
    layerMesh.name = `${name}_strata_${l + 1}`;
    layerMesh.position.set(
      cx + (rand() - 0.5) * 0.25,
      minY + t0 * h + lh * 0.5 - 0.04,
      cz + (rand() - 0.5) * 0.25,
    );
    layerMesh.castShadow = true;
    layerMesh.receiveShadow = true;
    g.add(layerMesh);
  }

  // Anchor rubble & corner talus boulders along base perimeter
  const boulderCount = Math.min(6, Math.max(3, Math.floor((w + d) / 5.5)));
  for (let b = 0; b < boulderCount; b++) {
    const r = 0.65 + rand() * 0.75;
    const bx = cx + (rand() - 0.5) * (w * 0.95);
    const bz = cz + (rand() > 0.5 ? 1 : -1) * (d * 0.46 + rand() * 0.3);
    const rock = createOrganicBoulder(`${name}_talus_${b}`, r, 0.68 + rand() * 0.28, material, seed + b * 19, 1);
    rock.position.set(bx, minY, bz);
    g.add(rock);
  }

  return g;
}

/**
 * Builds a genuinely curved coastal arch / sea-cave roof spanning between two buttresses.
 */
export function createNaturalRockArch(
  name: string,
  spanX: number,
  depthZ: number,
  clearHeight: number,
  thickness: number,
  material: THREE.Material,
  seed = 3,
): THREE.Mesh {
  const half = spanX * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-half - 0.8, 0);
  shape.lineTo(-half - 0.6, clearHeight + thickness);
  // Irregular undulating cliff crest
  const crestSteps = 8;
  for (let i = 1; i <= crestSteps; i++) {
    const t = i / crestSteps;
    const x = -half - 0.6 + t * (spanX + 1.2);
    const hump = Math.sin(t * Math.PI) * 0.9 + Math.sin(t * 9.5 + seed) * 0.35;
    shape.lineTo(x, clearHeight + thickness + hump);
  }
  shape.lineTo(half + 0.8, 0);
  // Inner carved cave vault opening (arch curve)
  const archHalf = Math.max(1.2, half - 1.3);
  shape.lineTo(archHalf, 0);
  shape.lineTo(archHalf, clearHeight * 0.55);
  shape.absarc(0, clearHeight * 0.55, archHalf, 0, Math.PI, false);
  shape.lineTo(-archHalf, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthZ,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.28,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -depthZ * 0.5);
  // Subtle organic displacement along rock vertices
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.25) {
      const disp = hash3(x * 0.55, y * 0.65, z * 0.5, seed) * 0.22;
      pos.setXYZ(i, x + disp * 0.6, y + disp * 0.35, z + disp * 0.5);
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a single arched, tapered palm frond with leaflets using a curved ribbon BufferGeometry.
 */
function buildArchedFrondGeometry(length: number, maxWidth: number, droop: number): THREE.BufferGeometry {
  const segs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * length;
    // Arch upward slightly near crown, then droop gracefully
    const y = Math.sin(t * Math.PI * 0.85) * (length * 0.22) - t * t * droop;
    // Taper to pointed tip and slight V-fold along center spine
    const w = maxWidth * Math.sin(t * Math.PI) * (1 - t * 0.18);
    // Left, center spine (slightly raised), right
    positions.push(-w, y - w * 0.22, z);
    positions.push(0, y + 0.03, z);
    positions.push(w, y - w * 0.22, z);

    uvs.push(0, t, 0.5, t, 1, t);

    if (i < segs) {
      const r0 = i * 3;
      const r1 = (i + 1) * 3;
      indices.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
      indices.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a realistic coastal coconut palm with tapered ringed trunk, coconut cluster,
 * and 9 curved arched feathered fronds at two canopy tiers.
 */
export function createRealisticPalm(
  name: string,
  height: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  seed = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rand = seededRand(seed);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(Math.sin(seed) * 0.28, height * 0.28, Math.cos(seed) * 0.22),
    new THREE.Vector3(Math.sin(seed * 1.6) * 0.56, height * 0.65, Math.cos(seed * 1.2) * 0.34),
    new THREE.Vector3(Math.sin(seed * 2.1) * 0.42, height, Math.cos(seed * 1.9) * 0.24),
  ]);

  // Build tapered trunk tube manually along curve (wider flared root base, slender neck at crown)
  const ringSegs = 14;
  const radSegs = 8;
  const tPos: number[] = [];
  const tUv: number[] = [];
  const tIdx: number[] = [];
  const frames = curve.computeFrenetFrames(ringSegs, false);

  for (let i = 0; i <= ringSegs; i++) {
    const t = i / ringSegs;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const baseFlare = t < 0.14 ? (1 - t / 0.14) * 0.12 : 0;
    const ringBump = Math.sin(i * 2.8) * 0.012;
    const r = (0.2 - t * 0.085) + baseFlare + ringBump;
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      tPos.push(
        p.x + (ca * n.x + sa * b.x) * r,
        p.y + (ca * n.y + sa * b.y) * r,
        p.z + (ca * n.z + sa * b.z) * r,
      );
      tUv.push(j / radSegs, t * 4);
    }
  }
  const stride = radSegs + 1;
  for (let i = 0; i < ringSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * stride + j;
      const b = a + stride;
      tIdx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const trunkGeo = new THREE.BufferGeometry();
  trunkGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  trunkGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUv, 2));
  trunkGeo.setIndex(tIdx);
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.name = `${name}_trunk`;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const top = curve.getPointAt(1);
  // Coconuts tucked beneath crown
  const nutMat = new THREE.MeshStandardMaterial({
    name: 'mat_coconut_shell',
    color: 0x5c4228,
    roughness: 0.86,
  });
  for (let c = 0; c < 4; c++) {
    const a = (c / 4) * Math.PI * 2 + seed * 0.7;
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), nutMat);
    nut.position.set(top.x + Math.cos(a) * 0.18, top.y - 0.14, top.z + Math.sin(a) * 0.18);
    g.add(nut);
  }

  // Two tiers of curved arched fronds (outer drooping tier + inner rising crown)
  const outerFrondGeo = buildArchedFrondGeometry(2.35, 0.44, 1.35);
  const innerFrondGeo = buildArchedFrondGeometry(1.75, 0.34, 0.55);
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(outerFrondGeo, leafMat);
    frond.name = `${name}_frond_outer_${i}`;
    frond.position.copy(top);
    frond.rotation.y = (i / 6) * Math.PI * 2 + seed + (rand() - 0.5) * 0.25;
    frond.rotation.x = 0.08 + (rand() - 0.5) * 0.14;
    frond.castShadow = true;
    g.add(frond);
  }
  for (let i = 0; i < 4; i++) {
    const frond = new THREE.Mesh(innerFrondGeo, leafMat);
    frond.name = `${name}_frond_inner_${i}`;
    frond.position.set(top.x, top.y + 0.08, top.z);
    frond.rotation.y = (i / 4) * Math.PI * 2 + seed + 0.4;
    frond.rotation.x = -0.35 + (rand() - 0.5) * 0.12;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

/**
 * Builds a layered tropical coastal shrub cluster (grounded at Y = 0).
 */
export function createCoastalShrub(
  name: string,
  radius: number,
  leafMat: THREE.Material,
  seed = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rand = seededRand(seed);
  const count = 4;
  for (let i = 0; i < count; i++) {
    const r = radius * (0.55 + rand() * 0.4);
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const mesh = new THREE.Mesh(geo, leafMat);
    const a = (i / count) * Math.PI * 2 + seed;
    mesh.position.set(
      Math.cos(a) * radius * 0.36 * (i === 0 ? 0 : 1),
      r * 0.62,
      Math.sin(a) * radius * 0.36 * (i === 0 ? 0 : 1),
    );
    mesh.scale.set(1.15, 0.72 + rand() * 0.25, 1.08);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

/**
 * Builds a realistic scalloped curved-rib beach umbrella (lathed canopy + finial + timber pole + stone stand).
 */
export function createRealisticUmbrella(
  name: string,
  fabricMat: THREE.Material,
  woodMat: THREE.Material,
  stoneMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const base = new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.4, 0),
    new THREE.Vector2(0.38, 0.11),
    new THREE.Vector2(0.18, 0.18),
    new THREE.Vector2(0.07, 0.24),
  ], 14), stoneMat);
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 2.52, 10), woodMat);
  pole.position.y = 1.28;
  pole.castShadow = true;
  g.add(pole);

  // Gently bowed curved dome canopy instead of a sharp rigid cone
  const domePts = [
    new THREE.Vector2(0.01, 2.66),
    new THREE.Vector2(0.48, 2.58),
    new THREE.Vector2(0.98, 2.42),
    new THREE.Vector2(1.42, 2.18),
    new THREE.Vector2(1.68, 1.98),
    new THREE.Vector2(1.64, 1.94),
    new THREE.Vector2(1.38, 2.14),
    new THREE.Vector2(0.01, 2.60),
  ];
  const canopy = new THREE.Mesh(new THREE.LatheGeometry(domePts, 10), fabricMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  // Valance fringe ring + wooden top finial
  const valance = new THREE.Mesh(
    new THREE.CylinderGeometry(1.68, 1.71, 0.16, 10, 1, true),
    fabricMat,
  );
  valance.material = fabricMat.clone();
  valance.material.side = THREE.DoubleSide;
  valance.position.y = 1.9;
  g.add(valance);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), woodMat);
  finial.position.y = 2.71;
  g.add(finial);

  return g;
}

/**
 * Builds an architectural recessed window with stone sill, timber frame, center mullion,
 * tinted glass pane, and optional louvered coastal shutters.
 */
export function createFramedWindow(
  name: string,
  width: number,
  height: number,
  frameMat: THREE.Material,
  glassMat: THREE.Material,
  sillMat: THREE.Material,
  shutterMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  // Tinted recessed glass
  const glass = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, height - 0.1, 0.04), glassMat);
  glass.position.set(0, 0, -0.02);
  g.add(glass);

  // Outer timber frame (top, bottom, left, right)
  const fw = 0.08;
  const fd = 0.12;
  const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, fw, fd), frameMat);
  top.position.set(0, height * 0.5, 0.02);
  g.add(top);
  const left = new THREE.Mesh(new THREE.BoxGeometry(fw, height, fd), frameMat);
  left.position.set(-width * 0.5, 0, 0.02);
  g.add(left);
  const right = new THREE.Mesh(new THREE.BoxGeometry(fw, height, fd), frameMat);
  right.position.set(width * 0.5, 0, 0.02);
  g.add(right);

  // Cross mullions
  const vMul = new THREE.Mesh(new THREE.BoxGeometry(0.04, height - 0.06, 0.06), frameMat);
  vMul.position.set(0, 0, 0.01);
  g.add(vMul);
  const hMul = new THREE.Mesh(new THREE.BoxGeometry(width - 0.06, 0.04, 0.06), frameMat);
  hMul.position.set(0, 0.06, 0.01);
  g.add(hMul);

  // Projecting stone sill
  const sill = new THREE.Mesh(new THREE.BoxGeometry(width + 0.22, 0.08, 0.22), sillMat);
  sill.position.set(0, -height * 0.5 - 0.02, 0.06);
  sill.castShadow = true;
  g.add(sill);

  // Coastal hinged shutters flanking frame
  if (shutterMat) {
    const sw = width * 0.36;
    for (const side of [-1, 1]) {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(sw, height - 0.04, 0.045), shutterMat);
      shutter.position.set(side * (width * 0.5 + sw * 0.5 + 0.05), 0, 0.04);
      shutter.castShadow = true;
      g.add(shutter);
    }
  }
  return g;
}

/**
 * Builds a realistic curved-roof expedition canvas ridge tent with timber A-frame poles,
 * ground deck, rolled doorway flap, and guy ropes (pivots at Y = 0).
 */
export function createRidgeTent(
  name: string,
  width: number,
  length: number,
  height: number,
  canvasMat: THREE.Material,
  woodMat: THREE.Material,
  ropeMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const shape = new THREE.Shape();
  const hw = width * 0.5;
  shape.moveTo(-hw, 0);
  shape.quadraticCurveTo(-hw * 0.52, height * 0.52, 0, height);
  shape.quadraticCurveTo(hw * 0.52, height * 0.52, hw, 0);
  shape.closePath();

  const canopyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
    curveSegments: 10,
  });
  canopyGeo.translate(0, 0, -length * 0.5);
  const canopy = new THREE.Mesh(canopyGeo, canvasMat);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  g.add(canopy);

  // Dark recessed doorway triangle on front (+Z)
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x1b1f22, roughness: 0.95 });
  const doorGeo = new THREE.ConeGeometry(width * 0.24, height * 0.72, 3);
  doorGeo.scale(1, 1, 0.1);
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, height * 0.36, length * 0.5 + 0.01);
  g.add(door);

  // Front & rear timber upright poles + ridge pole overhang
  for (const pz of [-length * 0.5 - 0.06, length * 0.5 + 0.06]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, height + 0.14, 8), woodMat);
    pole.position.set(0, (height + 0.14) * 0.5, pz);
    pole.castShadow = true;
    g.add(pole);
    // Guy ropes anchored to ground stakes
    for (const sx of [-1, 1]) {
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(0, height, pz),
        new THREE.Vector3(sx * (hw + 0.75), 0.02, pz + Math.sign(pz) * 0.45),
      );
      const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 2, 0.012, 4, false), ropeMat);
      g.add(rope);
    }
  }
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, length + 0.35, 8), woodMat);
  ridge.rotation.x = Math.PI * 0.5;
  ridge.position.set(0, height + 0.04, 0);
  g.add(ridge);

  return g;
}

/**
 * Builds a classical entasis architectural column with stepped square plinth, torus base,
 * tapered shaft, and flared capital.
 */
export function createArchitecturalColumn(
  name: string,
  radius: number,
  height: number,
  material: THREE.Material,
  segments = 14,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.55, 0.24, radius * 2.55), material);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const profile = [
    new THREE.Vector2(radius * 1.18, 0.24),
    new THREE.Vector2(radius * 1.02, 0.38),
    new THREE.Vector2(radius * 0.96, height * 0.35),
    new THREE.Vector2(radius * 0.86, height - 0.42),
    new THREE.Vector2(radius * 0.96, height - 0.3),
    new THREE.Vector2(radius * 1.24, height - 0.18),
    new THREE.Vector2(radius * 1.24, height),
  ];
  const shaft = new THREE.Mesh(new THREE.LatheGeometry(profile, segments), material);
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  const abacus = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.65, 0.2, radius * 2.65), material);
  abacus.position.y = height - 0.08;
  abacus.castShadow = true;
  g.add(abacus);

  return g;
}

/**
 * Builds a composite upholstered coastal sofa with recessed seat cushions, backrest cushions,
 * rolled armrests, timber legs, and throw pillows (pivots at Y = 0).
 */
export function createSofa(
  name: string,
  fabricMat: THREE.Material,
  accentMat: THREE.Material,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  // Timber legs & apron base
  for (const sx of [-1.15, 1.15]) {
    for (const sz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.18, 8), woodMat);
      leg.position.set(sx, 0.09, sz);
      g.add(leg);
    }
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.18, 0.94), woodMat);
  base.position.set(0, 0.24, 0);
  base.castShadow = true;
  g.add(base);

  // Back frame + armrests
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.56, 0.18), fabricMat);
  backFrame.position.set(0, 0.6, -0.38);
  backFrame.castShadow = true;
  g.add(backFrame);
  for (const sx of [-1.19, 1.19]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.92), fabricMat);
    arm.position.set(sx, 0.52, 0);
    arm.castShadow = true;
    g.add(arm);
  }
  // 3 seat cushions & 3 back cushions
  for (const cx of [-0.72, 0, 0.72]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.72), fabricMat);
    seat.position.set(cx, 0.4, 0.08);
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.38, 0.16), fabricMat);
    back.position.set(cx, 0.66, -0.22);
    back.rotation.x = -0.14;
    g.add(back);
  }
  // Accent throw pillows
  for (const sx of [-0.94, 0.94]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.11), accentMat);
    pillow.position.set(sx, 0.62, -0.06);
    pillow.rotation.z = sx < 0 ? 0.18 : -0.18;
    g.add(pillow);
  }
  return g;
}

/**
 * Builds a composite timber bed with paneled headboard, footboard, mattress, folded blanket, and 2 pillows.
 */
export function createBed(
  name: string,
  woodMat: THREE.Material,
  sheetMat: THREE.Material,
  blanketMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.28, 2.12), woodMat);
  frame.position.set(0, 0.26, 0);
  frame.castShadow = true;
  g.add(frame);
  const headboard = new THREE.Mesh(new THREE.BoxGeometry(1.82, 1.05, 0.12), woodMat);
  headboard.position.set(0, 0.56, -1.02);
  headboard.castShadow = true;
  g.add(headboard);
  const footboard = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.52, 0.09), woodMat);
  footboard.position.set(0, 0.28, 1.04);
  g.add(footboard);

  const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 1.98), sheetMat);
  mattress.position.set(0, 0.5, 0);
  g.add(mattress);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.26, 1.18), blanketMat);
  blanket.position.set(0, 0.51, 0.36);
  g.add(blanket);
  for (const px of [-0.42, 0.42]) {
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.38), sheetMat);
    pillow.position.set(px, 0.68, -0.72);
    pillow.rotation.x = 0.18;
    g.add(pillow);
  }
  return g;
}

/**
 * Builds a hollow porcelain coastal soaking tub with rolled rim, interior water basin, and brass faucet.
 */
export function createBathtub(
  name: string,
  porcelainMat: THREE.Material,
  waterMat: THREE.Material,
  brassMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.16, 1.66), porcelainMat);
  base.position.set(0, 0.08, 0);
  g.add(base);
  for (const sx of [-0.38, 0.38]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 1.66), porcelainMat);
    side.position.set(sx, 0.32, 0);
    side.castShadow = true;
    g.add(side);
  }
  for (const ez of [-0.78, 0.78]) {
    const end = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.12), porcelainMat);
    end.position.set(0, 0.32, ez);
    end.castShadow = true;
    g.add(end);
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.44), waterMat);
  water.rotation.x = -Math.PI * 0.5;
  water.position.set(0, 0.44, 0);
  g.add(water);
  // Brass gooseneck faucet
  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, -0.76),
    new THREE.Vector3(0, 0.76, -0.74),
    new THREE.Vector3(0, 0.78, -0.58),
    new THREE.Vector3(0, 0.68, -0.56),
  ]);
  const faucet = new THREE.Mesh(new THREE.TubeGeometry(faucetCurve, 12, 0.024, 6, false), brassMat);
  g.add(faucet);
  return g;
}

/**
 * Generates a tapered maritime boat hull outline Shape in the XY plane
 * (extruded along Z and rotated flat onto the deck!). Bow points along +Y in shape space -> +Z after rotation.
 */
export function createBoatHullShape(halfWidth: number, length: number, transomRatio = 0.76): THREE.Shape {
  const halfLen = length * 0.5;
  const tw = halfWidth * transomRatio;
  const shape = new THREE.Shape();
  shape.moveTo(-tw, -halfLen);
  shape.lineTo(tw, -halfLen);
  // Smooth curved flare widening to midships then tapering sharply into bow
  shape.bezierCurveTo(halfWidth * 1.05, -halfLen * 0.35, halfWidth * 1.06, halfLen * 0.32, 0, halfLen);
  shape.bezierCurveTo(-halfWidth * 1.06, halfLen * 0.32, -halfWidth * 1.05, -halfLen * 0.35, -tw, -halfLen);
  return shape;
}

/**
 * Builds a sleek gothic / obsidian architectural arch rib framing doorways & vault corridors.
 */
export function createVaultArchRib(
  name: string,
  spanX: number,
  heightY: number,
  depthZ: number,
  thickness: number,
  material: THREE.Material,
): THREE.Mesh {
  const hw = spanX * 0.5;
  const maxInnerR = Math.max(0.6, hw - thickness);
  const archR = Math.min(maxInnerR, Math.max(0.6, heightY * 0.38));
  const crownHead = Math.max(0.42, thickness * 0.72);
  const springY = Math.max(0.35, heightY - crownHead - archR);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-hw, heightY);
  shape.lineTo(hw, heightY);
  shape.lineTo(hw, 0);
  shape.lineTo(archR, 0);
  shape.lineTo(archR, springY);
  shape.absarc(0, springY, archR, 0, Math.PI, false);
  shape.lineTo(-archR, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depthZ,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.06,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depthZ * 0.5);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds a lush multi-tiered broad-leaf tropical canopy tree (buttressed curved trunk +
 * layered branching crowns) so forests and gardens aren't just lone palms.
 */
export function createTropicalTree(
  name: string,
  height: number,
  barkMat: THREE.Material,
  leafMat: THREE.Material,
  seed = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rand = seededRand(seed);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(Math.sin(seed) * 0.25, height * 0.35, Math.cos(seed) * 0.18),
    new THREE.Vector3(Math.sin(seed * 1.8) * 0.4, height * 0.72, Math.cos(seed * 1.4) * 0.28),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, height * 0.048, 8, false), barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);
  // Flared root buttresses at base
  for (let b = 0; b < 4; b++) {
    const ba = (b / 4) * Math.PI * 2 + seed;
    const root = new THREE.Mesh(new THREE.ConeGeometry(height * 0.06, height * 0.24, 6), barkMat);
    root.position.set(Math.cos(ba) * height * 0.06, height * 0.1, Math.sin(ba) * height * 0.06);
    root.rotation.z = Math.cos(ba) * -0.45;
    root.rotation.x = Math.sin(ba) * 0.45;
    g.add(root);
  }
  const crownCenter = curve.getPointAt(1);
  // Cluster of smooth organic displaced canopy puffs + short supporting branches
  for (let c = 0; c < 6; c++) {
    const r = height * (c === 0 ? 0.34 : 0.22 + rand() * 0.1);
    const puffGeo = new THREE.SphereGeometry(r, 14, 10);
    const pos = puffGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const n = 1 + hash3(pos.getX(i) * 1.9, pos.getY(i) * 1.9, pos.getZ(i) * 1.9, seed + c * 9) * 0.12;
      pos.setXYZ(i, pos.getX(i) * n * 1.18, pos.getY(i) * n * 0.74, pos.getZ(i) * n * 1.12);
    }
    puffGeo.computeVertexNormals();
    const puff = new THREE.Mesh(puffGeo, leafMat);
    const a = (c / 5) * Math.PI * 2 + seed;
    const px = crownCenter.x + (c === 0 ? 0 : Math.cos(a) * height * 0.26);
    const py = crownCenter.y + (c === 0 ? height * 0.12 : (rand() - 0.35) * height * 0.16);
    const pz = crownCenter.z + (c === 0 ? 0 : Math.sin(a) * height * 0.24);
    puff.position.set(px, py, pz);
    puff.castShadow = true;
    puff.receiveShadow = true;
    g.add(puff);
    if (c > 0) {
      const limbCurve = new THREE.LineCurve3(
        new THREE.Vector3(crownCenter.x, crownCenter.y - height * 0.08, crownCenter.z),
        new THREE.Vector3(px, py - r * 0.35, pz),
      );
      const limb = new THREE.Mesh(new THREE.TubeGeometry(limbCurve, 2, height * 0.024, 6, false), barkMat);
      g.add(limb);
    }
  }
  return g;
}

/**
 * Builds a carved stone/terracotta planter with dark soil, foliage tuft, and coastal blossoms.
 */
export function createPlanterBox(
  name: string,
  potMat: THREE.Material,
  leafMat: THREE.Material,
  flowerHex = 0xc84b7a,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const pot = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.28 * scale, 0),
      new THREE.Vector2(0.36 * scale, 0.42 * scale),
      new THREE.Vector2(0.41 * scale, 0.48 * scale),
      new THREE.Vector2(0.34 * scale, 0.5 * scale),
    ], 12),
    potMat,
  );
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.32 * scale, 0.04 * scale, 10),
    new THREE.MeshStandardMaterial({ color: 0x3b2d22, roughness: 0.95 }),
  );
  soil.position.y = 0.44 * scale;
  g.add(soil);
  const foliage = createCoastalShrub(`${name}_leaf`, 0.38 * scale, leafMat, name.length * 1.7);
  foliage.position.y = 0.42 * scale;
  g.add(foliage);
  const flowerMat = new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.65 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const bloom = new THREE.Mesh(new THREE.DodecahedronGeometry(0.07 * scale, 0), flowerMat);
    bloom.position.set(Math.cos(a) * 0.2 * scale, 0.68 * scale + (i % 2) * 0.08 * scale, Math.sin(a) * 0.2 * scale);
    g.add(bloom);
  }
  return g;
}

/**
 * Builds a coastal timber sun lounger with angled backrest, slatted frame, cushion & rolled towel.
 */
export function createSunLounger(
  name: string,
  woodMat: THREE.Material,
  cushionMat: THREE.Material,
  towelMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Legs
  for (const sx of [-0.32, 0.32]) {
    for (const sz of [-0.82, 0.72]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), woodMat);
      leg.position.set(sx, 0.16, sz);
      leg.castShadow = true;
      g.add(leg);
    }
  }
  // Frame bed + reclined backrest
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 1.38), woodMat);
  bed.position.set(0, 0.34, 0.22);
  bed.castShadow = true;
  g.add(bed);
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 1.3), cushionMat);
  cushion.position.set(0, 0.41, 0.22);
  g.add(cushion);

  const backPivot = new THREE.Group();
  backPivot.position.set(0, 0.36, -0.45);
  backPivot.rotation.x = 0.56;
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.74), woodMat);
  backFrame.position.set(0, 0, -0.35);
  backFrame.castShadow = true;
  backPivot.add(backFrame);
  const backCush = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.68), cushionMat);
  backCush.position.set(0, 0.06, -0.35);
  backPivot.add(backCush);
  const towel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.54, 10), towelMat);
  towel.rotation.z = Math.PI * 0.5;
  towel.position.set(0, 0.16, -0.58);
  backPivot.add(towel);
  g.add(backPivot);
  return g;
}

/**
 * Builds an expedition stone-ring campfire with charred crossed logs and glowing embers.
 */
export function createCampfire(name: string, stoneMat: THREE.Material, woodMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rock = createOrganicBoulder(`${name}_stone_${i}`, 0.18, 0.62, stoneMat, 30 + i * 5, 1);
    rock.position.set(Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58);
    g.add(rock);
  }
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xff6a1a,
    emissive: 0xff4500,
    emissiveIntensity: 1.25,
    roughness: 0.5,
  });
  const embers = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 12), emberMat);
  embers.position.y = 0.05;
  g.add(embers);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + 0.3;
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.85, 7), woodMat);
    log.position.set(Math.cos(a) * 0.14, 0.18, Math.sin(a) * 0.14);
    log.rotation.set(Math.sin(a) * 0.9, a, Math.cos(a) * 0.9);
    log.castShadow = true;
    g.add(log);
  }
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.82 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 7), flameMat);
  flame.position.y = 0.34;
  g.add(flame);
  return g;
}

/**
 * Builds a stepped stone/obsidian ceremonial fire brazier with flared bowl & glowing coals.
 */
export function createBrazier(name: string, stoneMat: THREE.Material, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 0.95), stoneMat);
  plinth.position.y = 0.175;
  plinth.castShadow = true;
  g.add(plinth);
  const bowl = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.01, 0.35),
      new THREE.Vector2(0.24, 0.35),
      new THREE.Vector2(0.18, 0.72),
      new THREE.Vector2(0.46, 0.96),
      new THREE.Vector2(0.48, 1.05),
      new THREE.Vector2(0.4, 1.04),
    ], 12),
    ironMat,
  );
  bowl.castShadow = true;
  g.add(bowl);
  const coals = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.28, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xff4500, emissiveIntensity: 1.4 }),
  );
  coals.position.y = 0.96;
  g.add(coals);
  return g;
}

/**
 * Builds an iron-wheeled wooden mine ore cart resting on rails (Y = 0 at rail top).
 */
export function createMineCart(name: string, woodMat: THREE.Material, ironMat: THREE.Material, stoneMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Flanged iron wheels
  for (const wx of [-0.44, 0.44]) {
    for (const wz of [-0.48, 0.48]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 12), ironMat);
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(wx, 0.18, wz);
      wheel.castShadow = true;
      g.add(wheel);
    }
  }
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 1.3), ironMat);
  chassis.position.y = 0.32;
  g.add(chassis);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.62, 1.38), woodMat);
  body.position.y = 0.66;
  body.castShadow = true;
  g.add(body);
  // Rim straps
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.06, 1.44), ironMat);
  rim.position.y = 0.96;
  g.add(rim);
  // Ore boulders piled inside
  for (let i = 0; i < 4; i++) {
    const ore = createOrganicBoulder(`${name}_ore_${i}`, 0.22, 0.72, stoneMat, 80 + i * 11, 1);
    ore.position.set((i % 2 === 0 ? -0.18 : 0.18), 0.92, (i < 2 ? -0.25 : 0.25));
    g.add(ore);
  }
  return g;
}

/**
 * Builds an ornate coastal cast-iron street lamp post with hex glass lantern & glowing filament.
 */
export function createStreetLamp(name: string, ironMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const base = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.22, 0),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.11, 0.65),
      new THREE.Vector2(0.055, 0.95),
    ], 10),
    ironMat,
  );
  base.castShadow = true;
  g.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 2.55, 10), ironMat);
  pole.position.y = 2.15;
  pole.castShadow = true;
  g.add(pole);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.12, 6), ironMat);
  collar.position.y = 3.44;
  g.add(collar);
  const bulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.17, 0.13, 0.36, 6),
    new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffc864, emissiveIntensity: 1.05, roughness: 0.25 }),
  );
  bulb.position.y = 3.68;
  g.add(bulb);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.22, 6), ironMat);
  cap.position.y = 3.96;
  g.add(cap);
  return g;
}

/**
 * Builds a cluster of hexagonal volcanic basalt columns (realistic volcanic geology!).
 */
export function createBasaltColumnCluster(
  name: string,
  material: THREE.Material,
  seed = 1,
  count = 7,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rand = seededRand(seed);
  for (let i = 0; i < count; i++) {
    const h = 1.4 + rand() * 3.8;
    const r = 0.38 + rand() * 0.22;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.04, h, 6), material);
    const a = (i / Math.max(1, count - 1)) * Math.PI * 2 + seed;
    const dist = i === 0 ? 0 : 0.68 + rand() * 0.55;
    col.position.set(Math.cos(a) * dist, h * 0.5, Math.sin(a) * dist);
    col.castShadow = true;
    col.receiveShadow = true;
    g.add(col);
  }
  return g;
}

/**
 * Adds alternating carved limestone corner quoins to ground & detail stucco building corners.
 */
export function addCornerQuoins(
  parent: THREE.Object3D,
  name: string,
  x: number,
  z: number,
  height: number,
  stoneMat: THREE.Material,
): void {
  const step = 0.42;
  const count = Math.floor(height / step);
  for (let i = 0; i < count; i++) {
    const sx = i % 2 === 0 ? 0.32 : 0.2;
    const sz = i % 2 === 0 ? 0.2 : 0.32;
    const q = new THREE.Mesh(new THREE.BoxGeometry(sx, step * 0.86, sz), stoneMat);
    q.name = `${name}_q_${i}`;
    q.position.set(x, step * 0.48 + i * step, z);
    q.castShadow = true;
    parent.add(q);
  }
}

