import * as THREE from 'three';
import type { PbrMaterialLibrary } from './pbrTextures';
import {
  addCollisionBox,
  createBarrel,
  createBoxMesh,
  createCargoCrate,
  createDesk,
  createGableRoofMesh,
  createHingedDoor,
  createLantern,
  createLocationSkeleton,
  createRopeCoil,
  createShelfUnit,
  createStairFlight,
  createUrn,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';

function createFountain(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Stepped octagonal base
  const step = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.55, 0.24, 8), lib.materials.coastalLimestone);
  step.position.y = 0.12;
  step.receiveShadow = true;
  step.castShadow = true;
  g.add(step);

  // Outer basin rim
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.0, 0.68, 8, 1, false), lib.materials.coastalLimestone);
  outer.position.y = 0.56;
  outer.castShadow = true;
  outer.receiveShadow = true;
  g.add(outer);

  // Water surface disc
  const waterMat = new THREE.MeshPhysicalMaterial({
    name: 'mat_fountain_water',
    color: 0x3b8c9a,
    roughness: 0.12,
    metalness: 0.08,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
  });
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.62, 0.06, 16), waterMat);
  water.position.y = 0.89;
  g.add(water);

  // Center carved pedestal + upper bowl
  const pedPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.28, 0.4),
    new THREE.Vector2(0.36, 0.85),
    new THREE.Vector2(0.2, 1.15),
    new THREE.Vector2(0.75, 1.38),
    new THREE.Vector2(0.68, 1.48),
    new THREE.Vector2(0.22, 1.44),
    new THREE.Vector2(0.18, 2.05),
    new THREE.Vector2(0.32, 2.2),
    new THREE.Vector2(0.02, 2.42),
  ];
  const ped = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 16), lib.materials.coastalLimestone);
  ped.position.y = 0.55;
  ped.castShadow = true;
  g.add(ped);

  return g;
}

function createAwning(
  name: string,
  width: number,
  depth: number,
  material: THREE.Material,
  lib: PbrMaterialLibrary,
): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const cloth = createBoxMesh(width, 0.06, depth, material, `${name}_cloth`, 1.4);
  cloth.rotation.x = 0.34;
  cloth.position.set(0, -depth * 0.16, depth * 0.45);
  g.add(cloth);

  const valance = createBoxMesh(width, 0.24, 0.04, material, `${name}_valance`, 1.4);
  valance.position.set(0, -depth * 0.33 - 0.12, depth * 0.9);
  g.add(valance);

  for (const sx of [-width * 0.44, width * 0.44]) {
    const rod = createBoxMesh(0.05, 0.05, depth * 0.95, lib.materials.agedIron, `${name}_rod`, 0.8);
    rod.rotation.x = 0.34;
    rod.position.set(sx, -depth * 0.22, depth * 0.45);
    g.add(rod);
  }
  return g;
}

function createCafeTableSet(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 16), lib.materials.ledgerWood);
  top.position.y = 0.75;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 10), lib.materials.agedIron);
  leg.position.y = 0.36;
  g.add(leg);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.04, 10), lib.materials.agedIron);
  foot.position.y = 0.02;
  g.add(foot);
  // Two ceramic cups
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.08, 10), lib.materials.urnClay);
  cup.position.set(0.14, 0.81, -0.06);
  g.add(cup);

  // Two woven-seat wooden chairs tucked neatly close to table
  for (const side of [-1, 1]) {
    const ch = new THREE.Group();
    ch.position.set(side * 0.68, 0, 0);
    ch.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
    const seat = createBoxMesh(0.4, 0.04, 0.4, lib.materials.agedTimber, `${name}_seat`, 0.8);
    seat.position.y = 0.46;
    ch.add(seat);
    for (const lx of [-0.16, 0.16]) {
      for (const lz of [-0.16, 0.16]) {
        const l = createBoxMesh(0.04, 0.46, 0.04, lib.materials.ledgerWood, `${name}_cleg`, 0.8);
        l.position.set(lx, 0.23, lz);
        ch.add(l);
      }
    }
    const back = createBoxMesh(0.4, 0.38, 0.04, lib.materials.ledgerWood, `${name}_back`, 0.8);
    back.position.set(0, 0.68, -0.18);
    ch.add(back);
    g.add(ch);
  }
  return g;
}

function createProduceStall(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const base = createBoxMesh(2.4, 0.72, 0.95, lib.materials.agedTimber, `${name}_base`, 1.4);
  base.position.y = 0.36;
  g.add(base);

  const produceMats = [
    new THREE.MeshStandardMaterial({ color: 0xc97b2c, roughness: 0.72 }), // citrus
    new THREE.MeshStandardMaterial({ color: 0x5d823b, roughness: 0.78 }), // limes/greens
    new THREE.MeshStandardMaterial({ color: 0xb04132, roughness: 0.68 }), // tomatoes/pomegranate
  ];

  for (let i = 0; i < 3; i++) {
    const cx = -0.72 + i * 0.72;
    const tray = createBoxMesh(0.64, 0.14, 0.78, lib.materials.ledgerWood, `${name}_tray_${i}`, 1.0);
    tray.position.set(cx, 0.78, 0.04);
    tray.rotation.x = 0.14;
    g.add(tray);

    for (let j = 0; j < 7; j++) {
      const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), produceMats[i]);
      fruit.position.set(
        cx + ((j % 3) - 1) * 0.17,
        0.86 + (j >= 6 ? 0.09 : 0),
        (Math.floor(j / 3) - 0.8) * 0.18,
      );
      g.add(fruit);
    }
  }
  return g;
}

function createClothBoltStack(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const mats = [lib.materials.fabricIndigo, lib.materials.fabricTerracotta, lib.materials.fabricCream];
  mats.forEach((m, i) => {
    const bolt = createBoxMesh(0.75, 0.16, 0.42, m, `${name}_bolt_${i}`, 1.0);
    bolt.position.set(0, 0.08 + i * 0.16, (i % 2) * 0.02);
    bolt.rotation.y = (i - 1) * 0.08;
    g.add(bolt);
  });
  return g;
}

/**
 * Builds Location 02: Aurum City Market Courtyard (36 × 30 m).
 * Origin (0,0,0) at main entrance threshold; inward is -Z (maps to Blender +Y).
 */
export function buildMarket(lib: PbrMaterialLibrary): BuiltLocation {
  const skel = createLocationSkeleton('market');
  const { structure, roof, doors, interiors, props, movingParts: movingGroup } = skel.groups;
  const { collisionGroup, colliders, movingParts, routeWaypoints } = skel;

  const ochre = lib.materials.ochrePlaster;
  const limestone = lib.materials.coastalLimestone;
  const paving = lib.materials.wornStonePaving;
  const timber = lib.materials.agedTimber;
  const terra = lib.materials.terracottaTile;
  const plasterInt = lib.materials.plasterInterior;
  const iron = lib.materials.agedIron;

  // --- GROUND PLAZA & LEVEL CONNECTION EDGES (36 × 30 m) ---
  placeBox(structure, 'Courtyard_Foundation', -18, 18, -0.55, 0, -30, 0, limestone, 3.0, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Courtyard_Paving', -18, 18, -0.02, 0.0, -30, 0, paving, 2.5, undefined, undefined, { skipCollision: true });
  addCollisionBox(collisionGroup, colliders, 'floor_market', 'Market Plaza Floor', -18, 18, -0.55, 0, -30, 0);

  // Subtle decorative stone inlay ring around fountain
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.7, 24), limestone);
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.set(0, 0.02, -14.5);
  ring.name = 'Courtyard_Paving_Ring';
  structure.add(ring);

  // --- CENTRAL FOUNTAIN (leaves > 4.5m walking route all around!) ---
  const fountain = createFountain('Courtyard_Fountain', lib);
  fountain.position.set(0, 0, -14.5);
  structure.add(fountain);
  addCollisionBox(collisionGroup, colliders, 'fountain', 'Central Fountain', -2.35, 2.35, 0, 2.4, -16.85, -12.15);

  // --- FRONT ENTRANCE PORTAL (Z = 0, open level threshold X = -4 to +4) ---
  placeBox(structure, 'Front_Wall_W', -18, -4.0, 0, 4.4, -0.8, 0, ochre, 2.6, colliders, collisionGroup, { label: 'Front Perimeter West' });
  placeBox(structure, 'Front_Wall_E', 4.0, 18, 0, 4.4, -0.8, 0, ochre, 2.6, colliders, collisionGroup, { label: 'Front Perimeter East' });
  placeBox(structure, 'Front_Pier_W', -4.3, -3.7, 0, 4.9, -0.95, 0.08, limestone, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Front_Pier_E', 3.7, 4.3, 0, 4.9, -0.95, 0.08, limestone, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Front_Arch_Beam', -4.3, 4.3, 4.45, 5.1, -0.9, 0.05, limestone, 1.8, undefined, undefined, { skipCollision: true });
  // Coping
  placeBox(structure, 'Front_Coping_W', -18.08, -4.0, 4.4, 4.6, -0.9, 0.08, limestone, 2.0, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Front_Coping_E', 4.0, 18.08, 4.4, 4.6, -0.9, 0.08, limestone, 2.0, undefined, undefined, { skipCollision: true });

  // --- REAR PERIMETER & SERVICE GATE (Z = -30, gate opening X = -2.1 to +2.1) ---
  placeBox(structure, 'Rear_Wall_W', -18, -2.1, 0, 4.6, -30, -29.3, ochre, 2.6, colliders, collisionGroup, { label: 'Rear Wall West' });
  placeBox(structure, 'Rear_Wall_E', 2.1, 18, 0, 4.6, -30, -29.3, ochre, 2.6, colliders, collisionGroup, { label: 'Rear Wall East' });
  placeBox(structure, 'Rear_Gate_Lintel', -2.4, 2.4, 3.8, 4.8, -30.1, -29.2, limestone, 1.8, undefined, undefined, { skipCollision: true });

  // Rear Service Gate double hinged doors
  const svcL = createHingedDoor('Gate_Service_Left', 2.08, 3.78, 0.1, 'left', lib, true);
  svcL.position.set(-2.1, 0, -29.65);
  movingGroup.add(svcL);
  movingParts.push({ id: 'mkt_svc_l', label: 'Service Gate Left', object: svcL, axis: 'rotY', closedValue: 0, openValue: 1.45 });

  const svcR = createHingedDoor('Gate_Service_Right', 2.08, 3.78, 0.1, 'right', lib, true);
  svcR.position.set(2.1, 0, -29.65);
  movingGroup.add(svcR);
  movingParts.push({ id: 'mkt_svc_r', label: 'Service Gate Right', object: svcR, axis: 'rotY', closedValue: 0, openValue: -1.45 });
  addCollisionBox(collisionGroup, colliders, 'gate_service', 'Rear Service Gate', -2.1, 2.1, 0, 3.8, -29.8, -29.5, 'open');

  // --- OUTER SIDE WALLS (West X=-18 closed; East X=+18 open for Side Alley at Z=-11.8 to -16.8!) ---
  placeBox(structure, 'Outer_Wall_West', -18, -17.3, 0, 4.6, -30, 0, ochre, 2.8, colliders, collisionGroup, { label: 'West Outer Wall' });
  placeBox(structure, 'Outer_Wall_East_S', 17.3, 18, 0, 4.6, -11.8, 0, ochre, 2.8, colliders, collisionGroup, { label: 'East Wall South' });
  placeBox(structure, 'Outer_Wall_East_N', 17.3, 18, 0, 4.6, -30, -16.8, ochre, 2.8, colliders, collisionGroup, { label: 'East Wall North' });
  // Overhead timber pergola beams spanning Side Alley
  for (let ax = 11.2; ax <= 17.2; ax += 1.5) {
    const beam = createBoxMesh(0.22, 0.24, 5.2, timber, `Alley_Pergola_${ax.toFixed(1)}`, 1.8);
    beam.position.set(ax, 3.95, -14.3);
    structure.add(beam);
  }

  // --- HELPER: Limestone Shop Arcade Front ---
  function addShopShell(
    id: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    backSplitX: number,
    faceDir: 'east' | 'west',
    awningMat: THREE.Material,
    wallH: number,
    doorZ: number,
    backDoorZ: number,
  ) {
    const shopFloor = createBoxMesh(maxX - minX, 0.04, maxZ - minZ, plasterInt, `${id}_Floor`, 2.0);
    shopFloor.position.set((minX + maxX) * 0.5, 0.02, (minZ + maxZ) * 0.5);
    interiors.add(shopFloor);

    // Side end walls
    placeBox(structure, `${id}_Wall_S`, minX, maxX, 0, wallH, maxZ - 0.35, maxZ, ochre, 2.4, colliders, collisionGroup, { label: `${id} South Wall` });
    placeBox(structure, `${id}_Wall_N`, minX, maxX, 0, wallH, minZ, minZ + 0.35, ochre, 2.4, colliders, collisionGroup, { label: `${id} North Wall` });

    // Front facade wall with wide doorway (2.0 m wide x 2.8 m tall)
    const fx = faceDir === 'east' ? maxX - 0.35 : minX;
    const fxMax = fx + 0.35;
    placeBox(structure, `${id}_Front_S`, fx, fxMax, 0, wallH, doorZ + 1.0, maxZ, ochre, 2.4, colliders, collisionGroup, { label: `${id} Facade South` });
    placeBox(structure, `${id}_Front_N`, fx, fxMax, 0, wallH, minZ, doorZ - 1.0, ochre, 2.4, colliders, collisionGroup, { label: `${id} Facade North` });
    placeBox(structure, `${id}_Front_Lintel`, fx, fxMax, 2.8, wallH, doorZ - 1.0, doorZ + 1.0, limestone, 1.8, undefined, undefined, { skipCollision: true });
    // Limestone arcade pilasters framing doorway
    placeBox(structure, `${id}_Pilaster_S`, fx - 0.06, fxMax + 0.06, 0, 3.05, doorZ + 0.98, doorZ + 1.24, limestone, 1.4, undefined, undefined, { skipCollision: true });
    placeBox(structure, `${id}_Pilaster_N`, fx - 0.06, fxMax + 0.06, 0, 3.05, doorZ - 1.24, doorZ - 0.98, limestone, 1.4, undefined, undefined, { skipCollision: true });

    // Timber window shutters flanking facade
    const shX = faceDir === 'east' ? maxX + 0.05 : minX - 0.05;
    for (const wz of [doorZ + 2.0, doorZ - 2.0]) {
      if (wz > minZ + 0.9 && wz < maxZ - 0.9) {
        const win = createBoxMesh(0.08, 1.15, 0.9, new THREE.MeshStandardMaterial({ color: 0x354752, roughness: 0.3 }), `${id}_Win`, 1.0);
        win.position.set(shX, 1.65, wz);
        doors.add(win);
        for (const s of [-0.58, 0.58]) {
          const shutter = createBoxMesh(0.06, 1.18, 0.32, timber, `${id}_Shutter`, 1.0);
          shutter.position.set(shX, 1.65, wz + s);
          doors.add(shutter);
        }
      }
    }

    // Separate back-room partition wall with 1.4 m doorway
    placeBox(interiors, `${id}_Back_S`, backSplitX - 0.14, backSplitX + 0.14, 0, wallH - 0.1, backDoorZ + 0.7, maxZ - 0.35, plasterInt, 2.2, colliders, collisionGroup, { label: `${id} Backroom Wall` });
    placeBox(interiors, `${id}_Back_N`, backSplitX - 0.14, backSplitX + 0.14, 0, wallH - 0.1, minZ + 0.35, backDoorZ - 0.7, plasterInt, 2.2, colliders, collisionGroup, { label: `${id} Backroom Wall` });
    placeBox(interiors, `${id}_Back_Lintel`, backSplitX - 0.14, backSplitX + 0.14, 2.4, wallH - 0.1, backDoorZ - 0.7, backDoorZ + 0.7, plasterInt, 2.0, undefined, undefined, { skipCollision: true });

    // Striped fabric awning facing courtyard (trimmed slightly clear of balcony stair on Tailor)
    const isTailor = id === 'Shop_Tailor';
    const awnW = isTailor ? maxZ - minZ - 3.0 : maxZ - minZ - 1.2;
    const awn = createAwning(`${id}_Awning`, awnW, isTailor ? 1.85 : 2.1, awningMat, lib);
    awn.position.set(faceDir === 'east' ? maxX : minX, 3.25, isTailor ? (minZ + maxZ) * 0.5 + 1.0 : (minZ + maxZ) * 0.5);
    awn.rotation.y = faceDir === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    structure.add(awn);

    // Hideable terracotta pitched roof section
    const shopW = maxX - minX;
    const shopD = maxZ - minZ;
    const shopRoof = createGableRoofMesh(`Roof_${id}`, shopW, shopD, 1.6, 0.45, 0.18, terra);
    shopRoof.position.set((minX + maxX) * 0.5, wallH, (minZ + maxZ) * 0.5);
    roof.add(shopRoof);

    // Warm wall lantern beside door
    const ln = createLantern(`${id}_Lantern`, lib, true);
    ln.position.set(faceDir === 'east' ? maxX + 0.02 : minX - 0.02, 2.65, doorZ + 1.38);
    ln.rotation.y = faceDir === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    props.add(ln);
  }

  // --- FOUR DISTINCT VISITABLE SHOPS (different footprints + back rooms!) ---
  // 1. GROCER (West-Front, 7.6 x 8.8 m)
  addShopShell('Shop_Grocer', -17.3, -9.7, -12.6, -3.8, -14.2, 'east', lib.materials.fabricTerracotta, 4.3, -8.2, -9.6);
  const grocerStall = createProduceStall('Prop_Grocer_Stall', lib);
  grocerStall.position.set(-11.4, 0.04, -5.8);
  grocerStall.rotation.y = Math.PI * 0.5;
  props.add(grocerStall);
  const grocerStallOut = createProduceStall('Prop_Grocer_Display_Outside', lib);
  grocerStallOut.position.set(-8.9, 0, -5.6);
  grocerStallOut.rotation.y = Math.PI * 0.5;
  props.add(grocerStallOut);
  const grocerCounter = createDesk('Prop_Grocer_Counter', 2.2, 0.9, 0.8, lib, false);
  grocerCounter.position.set(-12.2, 0.04, -10.8);
  props.add(grocerCounter);
  const grocerBackShelf = createShelfUnit('Prop_Grocer_BackShelf', 3.2, 2.4, 0.5, 4, lib, 'jars');
  grocerBackShelf.position.set(-16.8, 0.04, -8.2);
  grocerBackShelf.rotation.set(0, Math.PI * 0.5, 0);
  props.add(grocerBackShelf);
  const grocerCrate = createCargoCrate('Prop_Grocer_BackCrate', 0.9, 0.75, 0.9, lib);
  grocerCrate.position.set(-15.8, 0.04, -5.2);
  props.add(grocerCrate);

  // 2. TAILOR (West-Rear, 6.8 x 9.6 m)
  addShopShell('Shop_Tailor', -17.3, -10.5, -24.4, -14.8, -14.5, 'east', lib.materials.fabricIndigo, 4.6, -19.2, -21.0);
  const tailorTable = createDesk('Prop_Tailor_CuttingTable', 2.6, 0.84, 1.25, lib, false);
  tailorTable.position.set(-12.5, 0.04, -17.0);
  props.add(tailorTable);
  const cloth1 = createClothBoltStack('Prop_Tailor_Cloth1', lib);
  cloth1.position.set(-12.2, 0.88, -17.0);
  props.add(cloth1);
  const cloth2 = createClothBoltStack('Prop_Tailor_Cloth2', lib);
  cloth2.position.set(-13.1, 0.88, -17.0);
  props.add(cloth2);
  // Abstract wooden dress-form stands (no characters!)
  const standMat = new THREE.MeshStandardMaterial({ color: 0xbda788, roughness: 0.82 });
  for (const sz of [-22.1, -23.0]) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 10), lib.materials.agedIron);
    base.position.set(-11.8, 0.07, sz);
    props.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), lib.materials.agedIron);
    pole.position.set(-11.8, 0.62, sz);
    props.add(pole);
    const form = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.56, 10), standMat);
    form.position.set(-11.8, 1.28, sz);
    props.add(form);
  }
  const tailorShelf = createShelfUnit('Prop_Tailor_BackShelf', 3.4, 2.5, 0.5, 4, lib, 'ledgers');
  tailorShelf.position.set(-16.8, 0.04, -19.5);
  tailorShelf.rotation.y = Math.PI * 0.5;
  props.add(tailorShelf);

  // 3. TOOL MERCHANT (East-Front, 7.2 x 7.8 m — compact deep-bay!)
  addShopShell('Shop_ToolMerchant', 10.1, 17.3, -11.6, -3.8, 14.3, 'west', lib.materials.fabricCream, 4.2, -7.8, -9.2);
  const toolBench = createDesk('Prop_Tool_Workbench', 2.4, 0.86, 0.85, lib, false);
  toolBench.position.set(12.2, 0.04, -5.6);
  props.add(toolBench);
  const anvil = createBoxMesh(0.65, 0.72, 0.42, iron, 'Prop_Tool_Anvil', 1.0);
  anvil.position.set(12.4, 0.4, -10.2);
  props.add(anvil);
  const toolRope = createRopeCoil('Prop_Tool_Rope', 0.36, lib);
  toolRope.position.set(11.3, 0.04, -10.3);
  props.add(toolRope);
  const toolBarrel = createBarrel('Prop_Tool_Barrel', 0.32, 0.85, lib);
  toolBarrel.position.set(13.3, 0.04, -9.9);
  props.add(toolBarrel);
  const toolBackShelf = createShelfUnit('Prop_Tool_BackShelf', 2.8, 2.3, 0.52, 4, lib, 'jars');
  toolBackShelf.position.set(16.8, 0.04, -7.6);
  toolBackShelf.rotation.set(0, -Math.PI * 0.5, 0);
  props.add(toolBackShelf);

  // 4. CAFÉ (East-Rear, 7.8 x 8.6 m corner portico + outdoor shaded tables!)
  addShopShell('Shop_Cafe', 9.5, 17.3, -25.4, -16.8, 14.1, 'west', lib.materials.fabricTerracotta, 4.5, -21.2, -22.6);
  const cafeBar = createDesk('Prop_Cafe_Counter', 3.4, 0.96, 0.82, lib, false);
  cafeBar.position.set(12.2, 0.04, -18.5);
  props.add(cafeBar);
  const cafeTeaUrn = createUrn('Prop_Cafe_TeaUrn', 0.14, 0.42, lib, false);
  cafeTeaUrn.position.set(11.4, 1.0, -18.5);
  props.add(cafeTeaUrn);
  const cafeBackShelf = createShelfUnit('Prop_Cafe_BackShelf', 3.6, 2.4, 0.5, 4, lib, 'jars');
  cafeBackShelf.position.set(16.8, 0.04, -21.0);
  cafeBackShelf.rotation.set(0, -Math.PI * 0.5, 0);
  props.add(cafeBackShelf);

  // Outdoor shaded café seating (placed well off the 2.0m central courtyard route & doorway!)
  for (const [tx, tz] of [[7.6, -18.6], [7.6, -23.6]]) {
    const tbl = createCafeTableSet(`Prop_Cafe_Table_${tz}`, lib);
    tbl.position.set(tx, 0, tz);
    props.add(tbl);
  }

  // Hinged wooden entry doors on all 4 shops (real hinge pivots!)
  const shopDoorConfigs: Array<[string, number, number, number, number]> = [
    ['Door_Grocer', -9.85, -7.2, Math.PI * 0.5, 0.25],
    ['Door_Tailor', -10.65, -18.2, Math.PI * 0.5, 0.2],
    ['Door_Tools', 10.25, -8.8, -Math.PI * 0.5, -0.25],
    ['Door_Cafe', 9.65, -22.2, -Math.PI * 0.5, -0.2],
  ];
  shopDoorConfigs.forEach(([name, x, z, baseRot, openDelta]) => {
    const d = createHingedDoor(name, 1.35, 2.75, 0.07, 'left', lib, false);
    d.position.set(x, 0.04, z);
    d.rotation.y = baseRot - Math.sign(openDelta) * 0.9; // start naturally propped ajar
    movingGroup.add(d);
    movingParts.push({
      id: name,
      label: name,
      object: d,
      axis: 'rotY',
      closedValue: baseRot,
      openValue: baseRot - Math.sign(openDelta) * 1.3,
    });
  });

  // --- USABLE UPPER BALCONY (North side Z = -25.2 to -29.3, Y = 3.6 m, X = -9.6 to +9.2) ---
  placeBox(structure, 'Balcony_Deck', -9.6, 9.2, 3.3, 3.6, -29.3, -25.2, limestone, 2.2, undefined, undefined, { skipCollision: true });
  // Support arcade columns along Z = -25.4
  for (const cx of [-9.1, -5.0, -2.2, 2.2, 5.0, 8.8]) {
    placeBox(structure, `Balcony_Col_${cx}`, cx - 0.3, cx + 0.3, 0, 3.3, -25.7, -25.1, limestone, 1.6, colliders, collisionGroup, { label: 'Balcony Arcade Pillar' });
  }
  // Upper balustrade railing (leaving stair landing gap at West X ∈ [-9.6, -7.8])
  placeBox(structure, 'Balcony_Rail_Top', -7.8, 9.2, 4.55, 4.72, -25.45, -25.2, limestone, 1.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Balcony_Rail_Base', -7.8, 9.2, 3.6, 3.78, -25.45, -25.2, limestone, 1.6, undefined, undefined, { skipCollision: true });
  for (let bx = -7.4; bx <= 8.9; bx += 0.95) {
    placeBox(structure, `Balcony_Baluster_${bx.toFixed(1)}`, bx - 0.08, bx + 0.08, 3.78, 4.55, -25.4, -25.25, limestone, 1.0, undefined, undefined, { skipCollision: true });
  }
  // Balcony terracotta overhang roof (hideable)
  const balcRoof = createBoxMesh(19.6, 0.22, 4.9, terra, 'Roof_North_Balcony', 2.2);
  balcRoof.position.set(-0.2, 6.95, -27.4);
  balcRoof.rotation.x = 0.22;
  roof.add(balcRoof);
  for (const cx of [-9.1, -3.5, 3.5, 8.8]) {
    const col = createBoxMesh(0.24, 3.1, 0.24, timber, `Balcony_UpperPost_${cx}`, 1.6);
    col.position.set(cx, 5.15, -25.4);
    roof.add(col);
  }

  // Real exterior stone staircase climbing to the balcony landing (West-North side)
  // Upper landing at X ∈ [-9.6, -7.8], Z ∈ [-25.2, -23.4] (Y = 3.6 m)
  // Steps climb straight North along -Z from Z = -18.0 (Y = 0) to Z = -23.4 (Y = 3.6), width 1.8m!
  // Wait: check Tailor shop at X ∈ [-17.3, -10.5] — clear gap between stair and Tailor is 0.9m, let's push stair X center to -8.6!
  // Actually shift staircase straight North along the side X = -8.7 → wait let's put landing at Z = -25.2..-23.2,
  // and climb from Z = -19.8 (Y=0) ... wait 18 steps * 0.30m = 5.4m run -> Z=-19.8 to -25.2!
  // So put stair at X = -8.6 (width 1.65m → X∈[-9.42, -7.78]) and clear of Tailor door (Z=-19.2, X=-10.5) by 1.08m!
  createStairFlight('Stair_Market_Balcony', structure, {
    originX: -8.6,
    originZ: -19.8,
    startY: 0,
    endY: 3.6,
    stepCount: 18,
    width: 1.65,
    runLength: 5.4,
    direction: '-z',
    material: limestone,
    stringerMaterial: limestone,
  });
  // Stone stair parapet handrail along inner East edge
  const sRail = createBoxMesh(0.18, 0.14, Math.hypot(5.4, 3.6), limestone, 'Balcony_Stair_Rail', 1.6);
  sRail.position.set(-7.7, 2.72, -22.5);
  sRail.rotation.x = Math.atan2(3.6, 5.4);
  structure.add(sRail);

  // Decorative terracotta potted plants along courtyard corners (zero entrance blockage!)
  for (const [px, pz] of [[-4.8, -2.5], [4.8, -2.5], [-4.8, -24.5], [4.8, -24.5]]) {
    const pot = createUrn(`Prop_Planter_${px}_${pz}`, 0.36, 0.68, lib, false);
    pot.position.set(px, 0, pz);
    props.add(pot);
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.46, 0),
      new THREE.MeshStandardMaterial({ color: 0x45693d, roughness: 0.86 }),
    );
    bush.position.set(px, 0.92, pz);
    bush.castShadow = true;
    props.add(bush);
  }

  // Entrance & alley lanterns
  for (const [lx, ly, lz, ry] of [
    [-4.0, 3.2, 0.12, 0],
    [4.0, 3.2, 0.12, 0],
    [-2.5, 3.0, -29.2, 0],
    [2.5, 3.0, -29.2, 0],
  ] as const) {
    const ln = createLantern(`Prop_Courtyard_Lantern_${lx}_${lz}`, lib, true);
    ln.position.set(lx, ly, lz);
    ln.rotation.y = ry;
    props.add(ln);
  }

  // Complete walking route waypoints (main entrance → courtyard past fountain → rear service gate)
  routeWaypoints.push(
    { id: 'm1', label: 'Main Entrance', x: 0, y: 0, z: 1.0 },
    { id: 'm2', label: 'Front Plaza', x: 0, y: 0, z: -6.5 },
    { id: 'm3', label: 'Fountain West Passage', x: -4.2, y: 0, z: -14.5 },
    { id: 'm4', label: 'North Courtyard', x: 0, y: 0, z: -22.2 },
    { id: 'm5', label: 'Under Balcony Arcade', x: 0, y: 0, z: -26.8 },
    { id: 'm6', label: 'Rear Service Gate', x: 0, y: 0, z: -29.6 },
  );

  const getGroundHeight = (x: number, z: number): number => {
    if (x >= -9.5 && x <= -7.7 && z <= -19.8 && z >= -25.2) {
      return THREE.MathUtils.clamp((-19.8 - z) / 5.4, 0, 1) * 3.6;
    }
    if (x >= -9.6 && x <= 9.2 && z <= -25.2 && z >= -29.3) {
      return 3.6;
    }
    return 0;
  };

  return {
    ...skel,
    getGroundHeight,
    dispose: () => {
      disposeObjectTree(skel.root);
      disposeObjectTree(collisionGroup);
    },
  };
}
