import * as THREE from 'three';
import type { AABB2D, LocationId, RouteWaypoint } from '../core/types';
import type { PbrMaterialLibrary } from './pbrTextures';
import { createRealisticPalm } from './organicGeometry';

export interface MovingPartHandle {
  id: string;
  label: string;
  object: THREE.Object3D;
  axis: 'rotY' | 'rotZ' | 'posX' | 'posZ';
  closedValue: number;
  openValue: number;
}

export interface BuiltLocation {
  id: LocationId;
  root: THREE.Group;
  groups: {
    structure: THREE.Group;
    upperFloor?: THREE.Group;
    roof: THREE.Group;
    doors: THREE.Group;
    interiors: THREE.Group;
    props: THREE.Group;
    movingParts: THREE.Group;
    anchors?: THREE.Group;
  };
  collisionGroup: THREE.Group;
  colliders: AABB2D[];
  movingParts: MovingPartHandle[];
  routeWaypoints: RouteWaypoint[];
  animations?: THREE.AnimationClip[];
  getGroundHeight: (x: number, z: number) => number;
  dispose: () => void;
}

/**
 * Applies clean box-mapped world-scale UVs so repeated masonry/timber textures
 * maintain consistent physical texel density without stretching.
 */
export function applyWorldBoxUVs(geometry: THREE.BufferGeometry, w: number, h: number, d: number, tileSize = 2.4) {
  const uv = geometry.attributes.uv;
  const norm = geometry.attributes.normal;
  const pos = geometry.attributes.position;
  if (!uv || !norm || !pos) return;

  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    const x = pos.getX(i) + w * 0.5;
    const y = pos.getY(i) + h * 0.5;
    const z = pos.getZ(i) + d * 0.5;

    if (nx > 0.5) {
      uv.setXY(i, z / tileSize, y / tileSize);
    } else if (ny > 0.5) {
      uv.setXY(i, x / tileSize, z / tileSize);
    } else {
      uv.setXY(i, x / tileSize, y / tileSize);
    }
  }
  uv.needsUpdate = true;
}

export function createBoxMesh(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  name: string,
  tileSize = 2.4,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  applyWorldBoxUVs(geo, w, h, d, tileSize);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

export function placeBox(
  parent: THREE.Object3D,
  name: string,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  material: THREE.Material,
  tileSize = 2.4,
  colliderList?: AABB2D[],
  collisionGroup?: THREE.Group,
  colliderOpts?: { isDoorwayOpenWhen?: string; label?: string; skipCollision?: boolean },
): THREE.Mesh {
  const w = Math.max(0.01, maxX - minX);
  const h = Math.max(0.01, maxY - minY);
  const d = Math.max(0.01, maxZ - minZ);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const cz = (minZ + maxZ) * 0.5;

  const mesh = createBoxMesh(w, h, d, material, name, tileSize);
  mesh.position.set(cx, cy, cz);
  parent.add(mesh);

  if (colliderList && !colliderOpts?.skipCollision) {
    colliderList.push({
      id: `col_${name}`,
      label: colliderOpts?.label ?? name,
      minX,
      maxX,
      minY,
      maxY,
      minZ,
      maxZ,
      isDoorwayOpenWhen: colliderOpts?.isDoorwayOpenWhen,
    });
    if (collisionGroup) {
      const cGeo = new THREE.BoxGeometry(w, h, d);
      const cMesh = new THREE.Mesh(
        cGeo,
        new THREE.MeshBasicMaterial({ color: 0x3ec6a8, wireframe: false, transparent: true, opacity: 0.4 }),
      );
      cMesh.name = `COL_${name}`;
      cMesh.position.set(cx, cy, cz);
      collisionGroup.add(cMesh);
    }
  }
  return mesh;
}

/**
 * Adds a clean collision-only proxy box (e.g., floor slab, stair ramp, invisible rail bound).
 */
export function addCollisionBox(
  collisionGroup: THREE.Group,
  colliderList: AABB2D[],
  id: string,
  label: string,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
  isDoorwayOpenWhen?: string,
) {
  colliderList.push({ id, label, minX, maxX, minY, maxY, minZ, maxZ, isDoorwayOpenWhen });
  const w = maxX - minX;
  const h = maxY - minY;
  const d = maxZ - minZ;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ name: 'mat_collision_proxy', color: 0x45c4b0 }),
  );
  mesh.name = `COL_${id}`;
  mesh.position.set((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
  collisionGroup.add(mesh);
}

/**
 * Builds a real framed hinged door panel whose pivot sits at the hinge edge (local X = 0),
 * opening outward/inward around Y with proper wood stiles, recessed panels, iron straps, and ring pull.
 */
export function createHingedDoor(
  name: string,
  width: number,
  height: number,
  thickness: number,
  hingeSide: 'left' | 'right',
  lib: PbrMaterialLibrary,
  isHeavyGate = false,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = name;
  const dir = hingeSide === 'left' ? 1 : -1;

  const panel = createBoxMesh(width, height, thickness, lib.materials.agedTimber, `${name}_panel`, 1.4);
  panel.position.set(dir * width * 0.5, height * 0.5, 0);
  pivot.add(panel);

  // Stiles & rails for genuine architectural depth
  const trimMat = isHeavyGate ? lib.materials.agedTimber : lib.materials.ledgerWood;
  const railH = isHeavyGate ? 0.22 : 0.14;
  for (const ry of [railH * 0.6, height * 0.48, height - railH * 0.6]) {
    const rail = createBoxMesh(width - 0.04, railH, thickness + 0.04, trimMat, `${name}_rail`, 1.2);
    rail.position.set(dir * width * 0.5, ry, 0);
    pivot.add(rail);
  }
  for (const sx of [0.06, width - 0.06]) {
    const stile = createBoxMesh(0.11, height, thickness + 0.04, trimMat, `${name}_stile`, 1.2);
    stile.position.set(dir * sx, height * 0.5, 0);
    pivot.add(stile);
  }

  // Iron strap hinges
  for (const hy of [height * 0.22, height * 0.78]) {
    const strap = createBoxMesh(width * 0.68, isHeavyGate ? 0.1 : 0.06, thickness + 0.065, lib.materials.agedIron, `${name}_hinge`, 1.0);
    strap.position.set(dir * (width * 0.34), hy, 0);
    pivot.add(strap);
  }

  // Pull ring handle on latch edge (both sides)
  const handleX = dir * (width - 0.18);
  for (const sideZ of [-1, 1]) {
    const plate = createBoxMesh(0.08, 0.14, 0.02, lib.materials.agedIron, `${name}_plate`, 0.5);
    plate.position.set(handleX, 1.08, sideZ * (thickness * 0.5 + 0.015));
    pivot.add(plate);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.012, 8, 16),
      isHeavyGate ? lib.materials.agedIron : lib.materials.brass,
    );
    ring.name = `${name}_ring`;
    ring.position.set(handleX, 1.03, sideZ * (thickness * 0.5 + 0.032));
    pivot.add(ring);
  }

  return pivot;
}

/**
 * Builds a composite wooden cargo crate (6–8 parts: core body, edge rails, diagonal brace).
 * Pivot is bottom-center (Y = 0).
 */
export function createCargoCrate(
  name: string,
  w: number,
  h: number,
  d: number,
  lib: PbrMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const body = createBoxMesh(w - 0.06, h - 0.06, d - 0.06, lib.materials.agedTimber, `${name}_body`, 1.2);
  body.position.y = h * 0.5;
  g.add(body);

  const rail = 0.075;
  const trimMat = lib.materials.ledgerWood;
  // Top & bottom frame bands
  for (const ry of [rail * 0.5, h - rail * 0.5]) {
    const topB = createBoxMesh(w, rail, d, trimMat, `${name}_band`, 1.2);
    topB.position.y = ry;
    g.add(topB);
  }
  // 4 corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = createBoxMesh(rail, h, rail, trimMat, `${name}_post`, 1.2);
      post.position.set(sx * (w * 0.5 - rail * 0.5), h * 0.5, sz * (d * 0.5 - rail * 0.5));
      g.add(post);
    }
  }
  // Diagonal brace on front/back
  const diagLen = Math.hypot(w - rail * 2, h - rail * 2);
  const angle = Math.atan2(h - rail * 2, w - rail * 2);
  const brace = createBoxMesh(diagLen, 0.06, 0.035, trimMat, `${name}_brace`, 1.0);
  brace.position.set(0, h * 0.5, d * 0.5 - 0.018);
  brace.rotation.z = angle;
  g.add(brace);

  return g;
}

/**
 * Builds a composite timber barrel via LatheGeometry with iron hoops and recessed top/bottom.
 * Pivot is bottom-center (Y = 0).
 */
export function createBarrel(name: string, radius: number, height: number, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(radius * 0.84, 0),
    new THREE.Vector2(radius * 0.96, height * 0.25),
    new THREE.Vector2(radius, height * 0.5),
    new THREE.Vector2(radius * 0.96, height * 0.75),
    new THREE.Vector2(radius * 0.84, height),
    new THREE.Vector2(0.001, height),
  ];
  const staveGeo = new THREE.LatheGeometry(pts, 16);
  const body = new THREE.Mesh(staveGeo, lib.materials.agedTimber);
  body.name = `${name}_staves`;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (const hy of [0.14, 0.34, 0.66, 0.86]) {
    const rFactor = hy < 0.25 || hy > 0.75 ? 0.9 : 0.99;
    const hoop = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * rFactor + 0.012, radius * rFactor + 0.012, 0.04, 16, 1, true),
      lib.materials.agedIron,
    );
    hoop.name = `${name}_hoop`;
    hoop.position.y = height * hy;
    g.add(hoop);
  }
  return g;
}

/**
 * Builds a coiled harbor rope via TubeGeometry. Pivot bottom-center (Y = 0).
 */
export function createRopeCoil(name: string, outerRadius: number, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const ropeMat = new THREE.MeshStandardMaterial({
    name: 'mat_hemp_rope',
    color: 0xb79b6f,
    roughness: 0.92,
    metalness: 0.02,
  });
  const pts: THREE.Vector3[] = [];
  const turns = 4.2;
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const r = outerRadius * (0.4 + 0.58 * Math.sin(t * Math.PI * 0.85));
    const y = 0.035 + t * 0.16;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 52, 0.032, 7, false), ropeMat);
  mesh.name = `${name}_coil`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

/**
 * Builds a hanging or wall-bracket iron coastal lantern with glowing warm core.
 */
export function createLantern(name: string, lib: PbrMaterialLibrary, withWallBracket = true): THREE.Group {
  const g = new THREE.Group();
  g.name = name;

  const glassMat = new THREE.MeshStandardMaterial({
    name: 'mat_lantern_glass',
    color: 0xffd596,
    emissive: 0xffa84c,
    emissiveIntensity: 0.9,
    roughness: 0.2,
    metalness: 0.05,
    transparent: true,
    opacity: 0.82,
  });

  if (withWallBracket) {
    const plate = createBoxMesh(0.08, 0.26, 0.04, lib.materials.agedIron, `${name}_plate`, 0.5);
    plate.position.set(0, 0, 0.02);
    g.add(plate);
    const arm = createBoxMesh(0.04, 0.04, 0.34, lib.materials.agedIron, `${name}_arm`, 0.5);
    arm.position.set(0, 0.09, 0.17);
    g.add(arm);
  }
  const dropZ = withWallBracket ? 0.3 : 0;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.11, 6), lib.materials.agedIron);
  cap.position.set(0, -0.02, dropZ);
  cap.castShadow = true;
  g.add(cap);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.2, 6), glassMat);
  core.position.set(0, -0.15, dropZ);
  g.add(core);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.06, 0.05, 6), lib.materials.agedIron);
  base.position.set(0, -0.27, dropZ);
  g.add(base);

  return g;
}

/**
 * Builds a composite timber workbench or inspection desk with legs, apron, drawers, and surface.
 */
export function createDesk(
  name: string,
  w: number,
  h: number,
  d: number,
  lib: PbrMaterialLibrary,
  withProps = true,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const top = createBoxMesh(w, 0.07, d, lib.materials.ledgerWood, `${name}_top`, 1.4);
  top.position.y = h - 0.035;
  g.add(top);

  const legW = 0.085;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = createBoxMesh(legW, h - 0.07, legW, lib.materials.agedTimber, `${name}_leg`, 1.0);
      leg.position.set(sx * (w * 0.5 - 0.12), (h - 0.07) * 0.5, sz * (d * 0.5 - 0.12));
      g.add(leg);
    }
  }
  const pedestal = createBoxMesh(w * 0.34, h * 0.56, d - 0.2, lib.materials.ledgerWood, `${name}_drawers`, 1.0);
  pedestal.position.set(w * 0.28, h * 0.54, 0);
  g.add(pedestal);

  if (withProps) {
    // Closed ledger book (unlabelled) + brass inkwell
    const ledgerMat = new THREE.MeshStandardMaterial({ name: 'mat_ledger_cover', color: 0x5c2c24, roughness: 0.72 });
    const book = createBoxMesh(0.32, 0.055, 0.24, ledgerMat, `${name}_ledger`, 0.5);
    book.position.set(-w * 0.12, h + 0.027, 0.04);
    book.rotation.y = 0.12;
    g.add(book);

    const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.048, 0.06, 8), lib.materials.brass);
    inkwell.position.set(w * 0.22, h + 0.03, -0.08);
    g.add(inkwell);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 0.04, 12), lib.materials.brass);
    lampBase.position.set(-w * 0.32, h + 0.02, -d * 0.24);
    g.add(lampBase);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.28, 8), lib.materials.brass);
    lampStem.position.set(-w * 0.32, h + 0.16, -d * 0.24);
    g.add(lampStem);
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.12, 12, 1, true),
      new THREE.MeshStandardMaterial({ name: 'mat_lamp_shade', color: 0x2e5b48, roughness: 0.35, side: THREE.DoubleSide }),
    );
    lampShade.position.set(-w * 0.32, h + 0.3, -d * 0.24);
    g.add(lampShade);
  }
  return g;
}

/**
 * Builds a shelf unit packed with unlabelled wooden/leather ledger books or jars.
 */
export function createShelfUnit(
  name: string,
  w: number,
  h: number,
  d: number,
  levels: number,
  lib: PbrMaterialLibrary,
  style: 'ledgers' | 'jars' = 'ledgers',
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  for (const sx of [-1, 1]) {
    const side = createBoxMesh(0.055, h, d, lib.materials.agedTimber, `${name}_side`, 1.4);
    side.position.set(sx * (w * 0.5 - 0.0275), h * 0.5, 0);
    g.add(side);
  }
  const back = createBoxMesh(w, h, 0.03, lib.materials.agedTimber, `${name}_back`, 1.6);
  back.position.set(0, h * 0.5, -d * 0.5 + 0.015);
  g.add(back);

  const bookColors = [0x5c2c24, 0x344658, 0x6b5632, 0x3d4f38, 0x4b3b30];
  const bookMats = bookColors.map((col, idx) => new THREE.MeshStandardMaterial({ name: `mat_book_${idx}`, color: col, roughness: 0.78 }));

  for (let i = 0; i <= levels; i++) {
    const sy = 0.08 + (i / levels) * (h - 0.16);
    const shelf = createBoxMesh(w - 0.04, 0.04, d - 0.02, lib.materials.ledgerWood, `${name}_shelf_${i}`, 1.2);
    shelf.position.set(0, sy, 0);
    g.add(shelf);

    if (i < levels) {
      if (style === 'ledgers') {
        let bx = -w * 0.5 + 0.14;
        let idx = i * 7;
        while (bx < w * 0.5 - 0.18) {
          const bw = 0.07 + ((idx * 17) % 5) * 0.012;
          const bh = 0.24 + ((idx * 13) % 4) * 0.032;
          const book = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d * 0.68), bookMats[idx % bookMats.length]);
          book.position.set(bx + bw * 0.5, sy + 0.02 + bh * 0.5, 0.02);
          g.add(book);
          bx += bw + 0.014;
          idx++;
        }
      } else {
        for (let j = 0; j < Math.max(2, Math.floor(w / 0.48)); j++) {
          const jx = -w * 0.36 + j * (w * 0.72 / Math.max(1, Math.floor(w / 0.48) - 1));
          const urn = createUrn(`${name}_jar_${i}_${j}`, 0.11, 0.28 + (j % 2) * 0.08, lib, false);
          urn.position.set(jx, sy + 0.02, 0.02);
          g.add(urn);
        }
      }
    }
  }
  return g;
}

/**
 * Builds an intact or broken clay/basalt urn via LatheGeometry. Pivot bottom-center (Y = 0).
 */
export function createUrn(
  name: string,
  radius: number,
  height: number,
  lib: PbrMaterialLibrary,
  broken = false,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const pts = broken
    ? [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(radius * 0.6, 0),
        new THREE.Vector2(radius, height * 0.42),
        new THREE.Vector2(radius * 0.88, height * 0.65),
        new THREE.Vector2(radius * 0.74, height * 0.65),
        new THREE.Vector2(radius * 0.82, height * 0.42),
        new THREE.Vector2(radius * 0.45, 0.04),
      ]
    : [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(radius * 0.58, 0),
        new THREE.Vector2(radius, height * 0.42),
        new THREE.Vector2(radius * 0.64, height * 0.78),
        new THREE.Vector2(radius * 0.52, height * 0.88),
        new THREE.Vector2(radius * 0.68, height),
        new THREE.Vector2(radius * 0.52, height),
        new THREE.Vector2(radius * 0.42, height * 0.85),
        new THREE.Vector2(radius * 0.84, height * 0.42),
        new THREE.Vector2(radius * 0.45, 0.04),
      ];
  const geo = new THREE.LatheGeometry(pts, 14, 0, broken ? Math.PI * 1.55 : Math.PI * 2);
  const mesh = new THREE.Mesh(geo, lib.materials.urnClay);
  mesh.name = `${name}_vessel`;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);

  if (broken) {
    for (let s = 0; s < 3; s++) {
      const sherd = createBoxMesh(radius * 0.55, 0.025, radius * 0.4, lib.materials.urnClay, `${name}_sherd_${s}`, 0.5);
      sherd.position.set(radius * (0.9 + s * 0.4), 0.015, (s - 1) * radius * 0.6);
      sherd.rotation.y = s * 1.1;
      g.add(sherd);
    }
  }
  return g;
}

/**
 * Builds a pitched gable roof section as a clean closed prism (with overhang).
 */
export function createGableRoofMesh(
  name: string,
  spanX: number,
  lengthZ: number,
  ridgeHeight: number,
  overhang: number,
  thickness: number,
  material: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const half = spanX * 0.5 + overhang;
  const slopeLen = Math.hypot(half, ridgeHeight);
  const angle = Math.atan2(ridgeHeight, half);

  const left = createBoxMesh(slopeLen, thickness, lengthZ + overhang * 2, material, `${name}_slope_west`, 2.2);
  left.position.set(-half * 0.5, ridgeHeight * 0.5, 0);
  left.rotation.z = angle;
  g.add(left);

  const right = createBoxMesh(slopeLen, thickness, lengthZ + overhang * 2, material, `${name}_slope_east`, 2.2);
  right.position.set(half * 0.5, ridgeHeight * 0.5, 0);
  right.rotation.z = -angle;
  g.add(right);

  const ridge = createBoxMesh(0.32, 0.28, lengthZ + overhang * 2 + 0.1, material, `${name}_ridge_cap`, 1.4);
  ridge.position.set(0, ridgeHeight + thickness * 0.35, 0);
  g.add(ridge);

  return g;
}

/**
 * Creates a straight solid stair flight connecting startY -> endY along Z or X axis.
 * Also registers smooth walkable collision side bounds if desired.
 */
export function createStairFlight(
  name: string,
  parent: THREE.Object3D,
  opts: {
    originX: number;
    originZ: number;
    startY: number;
    endY: number;
    stepCount: number;
    width: number;
    runLength: number;
    direction: '-z' | '+z' | '-x' | '+x';
    material: THREE.Material;
    stringerMaterial?: THREE.Material;
  },
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const rise = (opts.endY - opts.startY) / opts.stepCount;
  const tread = opts.runLength / opts.stepCount;

  const isZ = opts.direction === '-z' || opts.direction === '+z';
  const sign = opts.direction === '+z' || opts.direction === '+x' ? 1 : -1;

  for (let i = 0; i < opts.stepCount; i++) {
    const topY = opts.startY + rise * (i + 1);
    const botY = opts.endY >= opts.startY ? opts.startY + Math.max(0, rise * i - 0.18) : topY - 0.22;
    const h = Math.max(0.14, topY - botY);
    const centerRun = (i + 0.5) * tread * sign;
    const step = createBoxMesh(
      isZ ? opts.width : tread + 0.03,
      h,
      isZ ? tread + 0.03 : opts.width,
      opts.material,
      `${name}_step_${i + 1}`,
      1.6,
    );
    if (isZ) {
      step.position.set(opts.originX, botY + h * 0.5, opts.originZ + centerRun);
    } else {
      step.position.set(opts.originX + centerRun, botY + h * 0.5, opts.originZ);
    }
    g.add(step);
  }

  if (opts.stringerMaterial && opts.endY > opts.startY) {
    const diagLen = Math.hypot(opts.runLength, opts.endY - opts.startY);
    const pitch = Math.atan2(opts.endY - opts.startY, opts.runLength);
    for (const side of [-1, 1]) {
      const stringer = createBoxMesh(
        isZ ? 0.14 : diagLen,
        0.26,
        isZ ? diagLen : 0.14,
        opts.stringerMaterial,
        `${name}_stringer`,
        2.0,
      );
      if (isZ) {
        stringer.position.set(
          opts.originX + side * (opts.width * 0.5 + 0.06),
          (opts.startY + opts.endY) * 0.5 - 0.06,
          opts.originZ + sign * opts.runLength * 0.5,
        );
        stringer.rotation.x = sign < 0 ? pitch : -pitch;
      } else {
        stringer.position.set(
          opts.originX + sign * opts.runLength * 0.5,
          (opts.startY + opts.endY) * 0.5 - 0.06,
          opts.originZ + side * (opts.width * 0.5 + 0.06),
        );
        stringer.rotation.z = sign > 0 ? pitch : -pitch;
      }
      g.add(stringer);
    }
  }

  parent.add(g);
  return g;
}

export function addAnchorEmpty(
  anchorsGroup: THREE.Group,
  name: string,
  x: number,
  y: number,
  z: number,
  yaw = 0,
): THREE.Object3D {
  const empty = new THREE.Object3D();
  empty.name = name;
  empty.position.set(x, y, z);
  empty.rotation.y = yaw;
  anchorsGroup.add(empty);
  return empty;
}

export function createTropicalPalm(
  name: string,
  height: number,
  trunkMat: THREE.Material,
  leafMat: THREE.Material,
  seed = 1,
): THREE.Group {
  return createRealisticPalm(name, height, trunkMat, leafMat, seed);
}

export function createLocationSkeleton(id: LocationId): Pick<
  BuiltLocation,
  'id' | 'root' | 'groups' | 'collisionGroup' | 'colliders' | 'movingParts' | 'routeWaypoints'
> {
  const root = new THREE.Group();
  root.name = `ISLE_OF_AURUM_${id.toUpperCase()}`;

  const structure = new THREE.Group();
  structure.name = 'Structure';
  const upperFloor = new THREE.Group();
  upperFloor.name = 'UpperFloor';
  const roof = new THREE.Group();
  roof.name = 'Roof';
  const doors = new THREE.Group();
  doors.name = 'Doors';
  const interiors = new THREE.Group();
  interiors.name = 'Interiors';
  const props = new THREE.Group();
  props.name = 'Props';
  const movingPartsGroup = new THREE.Group();
  movingPartsGroup.name = 'MovingParts';
  const anchors = new THREE.Group();
  anchors.name = 'Anchors';

  root.add(structure, upperFloor, roof, doors, interiors, props, movingPartsGroup, anchors);

  const collisionGroup = new THREE.Group();
  collisionGroup.name = `COLLISION_${id.toUpperCase()}`;

  return {
    id,
    root,
    groups: {
      structure,
      upperFloor,
      roof,
      doors,
      interiors,
      props,
      movingParts: movingPartsGroup,
      anchors,
    },
    collisionGroup,
    colliders: [],
    movingParts: [],
    routeWaypoints: [],
  };
}

export function disposeObjectTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
    }
  });
}
