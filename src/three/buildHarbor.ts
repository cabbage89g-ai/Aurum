import * as THREE from 'three';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createBarrel,
  createCargoCrate,
  createDesk,
  createGableRoofMesh,
  createHingedDoor,
  createLantern,
  createLocationSkeleton,
  createRopeCoil,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import type { PbrMaterialLibrary } from './pbrTextures';
import { createBoatHullShape, createFramedWindow, createStreetLamp } from './organicGeometry';

/**
 * Pack 06: Old Harbor — Quay, Workshops & Lighthouse (46 × 32 m).
 * Excludes Customs Warehouse (Pack 01). Consistent dock datum = 0.0 m.
 * Features modular stone quay, iron bollards, ladders, timber wharf, boat repair shed,
 * fish landing & ice room, ferry shelter, and a walkable lighthouse with central-column
 * spiral staircase, intermediate service room/landing, and lantern room with rotating beacon.
 */
export function buildHarbor(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('harbor');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, upperFloor, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Stone quay main slab (datum 0.0 m)
  placeBox(structure, 'Quay_Stone_Deck', -23, 23, -1.8, 0, -24, 0, lib.materials.cobbleYard, 3.0);
  addCollisionBox(col, cols, 'floor_quay', 'Main Stone Quay Deck', -23, 23, -1.8, 0, -24, 0);

  // Seaward timber wharf deck along North (-Z: -32..-24)
  placeBox(structure, 'Timber_Wharf_Deck', -20, 12, -0.35, 0, -32, -24, lib.materials.agedTimber, 2.4);
  addCollisionBox(col, cols, 'floor_wharf', 'Timber Wharf Deck', -20, 12, -0.35, 0, -32, -24);
  for (let px = -19; px <= 11; px += 4.5) {
    for (const pz of [-25.0, -31.2]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 2.6, 10), lib.materials.agedTimber);
      pile.position.set(px, -1.3, pz);
      pile.castShadow = true;
      structure.add(pile);
    }
    // Rubber tire mooring fenders mounted along north wharf face
    const fender = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 8, 14), ext.rubberTire);
    fender.position.set(px, -0.45, -32.06);
    props.add(fender);
  }
  // Ornate harbor street lamps lighting quay apron
  for (const [lx, lz] of [[-18.5, -22.5], [3.5, -22.5], [10.0, -8.5]]) {
    const lamp = createStreetLamp(`Quay_StreetLamp_${lx}`, lib.materials.agedIron);
    lamp.position.set(lx, 0, lz);
    props.add(lamp);
  }
  // Cargo & rope staging on wharf deck
  const wharfCrate = createCargoCrate('Wharf_Crate_1', 1.05, 0.85, 0.95, lib);
  wharfCrate.position.set(-15.5, 0, -26.5);
  props.add(wharfCrate);
  const wharfRope = createRopeCoil('Wharf_Rope_1', 0.44, lib);
  wharfRope.position.set(-13.8, 0, -26.5);
  props.add(wharfRope);
  // Iron bollards & vertical quay ladders along ferry berth edge (Z = -31.5)
  for (let bx = -17; bx <= 9; bx += 5.2) {
    const bollardBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.14, 12), lib.materials.agedIron);
    bollardBase.position.set(bx, 0.07, -31.3);
    props.add(bollardBase);
    const bollardPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 12), lib.materials.agedIron);
    bollardPost.position.set(bx, 0.36, -31.3);
    bollardPost.castShadow = true;
    props.add(bollardPost);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.1, 12), lib.materials.agedIron);
    cap.position.set(bx, 0.66, -31.3);
    props.add(cap);
  }
  for (const lx of [-8.0, 5.0]) {
    placeBox(props, `Quay_Ladder_L_${lx}`, lx - 0.26, lx - 0.2, -1.6, 0.3, -32.14, -32.06, lib.materials.agedIron, 0.8);
    placeBox(props, `Quay_Ladder_R_${lx}`, lx + 0.2, lx + 0.26, -1.6, 0.3, -32.14, -32.06, lib.materials.agedIron, 0.8);
    for (let ry = -1.4; ry <= 0.1; ry += 0.32) {
      placeBox(props, `Quay_Rung_${lx}_${ry}`, lx - 0.24, lx + 0.24, ry, ry + 0.04, -32.14, -32.08, lib.materials.agedIron, 0.5);
    }
  }

  // === BOAT REPAIR SHED (West: X -20..-6, Z -18..-5) ===
  placeBox(structure, 'Repair_Wall_W', -20.0, -19.65, 0, 4.6, -18.0, -5.0, lib.materials.weatheredLimewash, 2.4, cols, col);
  placeBox(structure, 'Repair_Wall_E', -6.35, -6.0, 0, 4.6, -18.0, -5.0, lib.materials.weatheredLimewash, 2.4, cols, col);
  placeBox(structure, 'Repair_Wall_S', -20.0, -6.0, 0, 4.6, -5.35, -5.0, lib.materials.weatheredLimewash, 2.4, cols, col);
  placeBox(structure, 'Repair_Wall_N1', -20.0, -15.1, 0, 4.6, -18.0, -17.65, lib.materials.weatheredLimewash, 2.4, cols, col);
  placeBox(structure, 'Repair_Wall_N2', -10.9, -6.0, 0, 4.6, -18.0, -17.65, lib.materials.weatheredLimewash, 2.4, cols, col);
  placeBox(structure, 'Repair_Wall_Lintel', -15.1, -10.9, 3.8, 4.6, -18.0, -17.65, lib.materials.weatheredLimewash, 2.4);

  const shedDoorL = createHingedDoor('Repair_Door_L', 2.08, 3.72, 0.1, 'left', lib, true);
  shedDoorL.position.set(-15.08, 0, -17.85);
  doors.add(shedDoorL);
  const shedDoorR = createHingedDoor('Repair_Door_R', 2.08, 3.72, 0.1, 'right', lib, true);
  shedDoorR.position.set(-10.92, 0, -17.85);
  doors.add(shedDoorR);
  sk.movingParts.push(
    { id: 'hbr_shed_l', label: 'Repair Shed Gate L', object: shedDoorL, axis: 'rotY', closedValue: 0, openValue: Math.PI * 0.52 },
    { id: 'hbr_shed_r', label: 'Repair Shed Gate R', object: shedDoorR, axis: 'rotY', closedValue: 0, openValue: -Math.PI * 0.52 },
  );

  // Repair shed roof (hideable)
  const shedRoof = createGableRoofMesh('Repair_Shed_Roof', 14.2, 13.4, 2.6, 0.6, 0.24, ext.slateRoof);
  shedRoof.position.set(-13.0, 4.6, -11.5);
  roof.add(shedRoof);

  // Workbenches, timber hull cradle & gantry beam inside shed
  const wb1 = createDesk('Repair_Workbench_1', 3.4, 0.92, 0.95, lib, true);
  wb1.position.set(-17.8, 0, -11.5);
  wb1.rotation.y = Math.PI * 0.5;
  interiors.add(wb1);
  const crate = createCargoCrate('Repair_Crate', 1.1, 0.9, 1.0, lib);
  crate.position.set(-8.2, 0, -8.5);
  interiors.add(crate);
  const coil = createRopeCoil('Repair_Rope', 0.48, lib);
  coil.position.set(-8.2, 0, -13.0);
  interiors.add(coil);

  // Curved-bow timber boat hull resting on repair cradles inside shed
  const hullGeo = new THREE.ExtrudeGeometry(createBoatHullShape(0.95, 5.2, 0.74), { depth: 0.65, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 14 });
  hullGeo.rotateX(-Math.PI * 0.5);
  const shedHull = new THREE.Mesh(hullGeo, lib.materials.agedTimber);
  shedHull.name = 'Repair_Hull_Project';
  shedHull.position.set(-12.6, 0.45, -10.8);
  shedHull.castShadow = true;
  interiors.add(shedHull);
  for (const cz of [-12.2, -9.4]) {
    placeBox(interiors, `Repair_Cradle_${cz}`, -13.6, -11.6, 0, 0.45, cz - 0.14, cz + 0.14, lib.materials.ledgerWood, 1.0);
  }
  const repairWin = createFramedWindow('Repair_Win_S', 1.6, 1.15, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone);
  repairWin.position.set(-13.0, 2.3, -4.98);
  props.add(repairWin);

  // === FISH LANDING & ICE ROOM (Center-West: X -4..4.5, Z -18..-8) ===
  placeBox(structure, 'Ice_Wall_W', -4.0, -3.7, 0, 3.4, -18.0, -8.0, lib.materials.coastalLimestone, 2.2, cols, col);
  placeBox(structure, 'Ice_Wall_E', 4.2, 4.5, 0, 3.4, -18.0, -8.0, lib.materials.coastalLimestone, 2.2, cols, col);
  placeBox(structure, 'Ice_Wall_S', -4.0, 4.5, 0, 3.4, -8.3, -8.0, lib.materials.coastalLimestone, 2.2, cols, col);
  placeBox(structure, 'Ice_Wall_N1', -4.0, -0.65, 0, 3.4, -18.0, -17.7, lib.materials.coastalLimestone, 2.2, cols, col);
  placeBox(structure, 'Ice_Wall_N2', 1.25, 4.5, 0, 3.4, -18.0, -17.7, lib.materials.coastalLimestone, 2.2, cols, col);
  placeBox(structure, 'Ice_Wall_Lintel', -0.65, 1.25, 2.5, 3.4, -18.0, -17.7, lib.materials.coastalLimestone, 2.2);
  placeBox(roof, 'Ice_Room_Roof', -4.4, 4.9, 3.4, 3.7, -18.4, -7.6, lib.materials.terracottaTile, 2.0);
  const iceDoor = createHingedDoor('Ice_Room_Door', 1.86, 2.45, 0.1, 'left', lib, true);
  iceDoor.position.set(-0.63, 0, -17.85);
  doors.add(iceDoor);
  // Ice chests & barrels
  for (let i = 0; i < 2; i++) {
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.88, 0.9), ext.whiteStucco);
    chest.position.set(-2.2, 0.44, -11.5 - i * 2.1);
    interiors.add(chest);
  }

  // === FERRY SHELTER (North-West Wharf edge: X -11..-1.5, Z -28.5..-25) ===
  for (const px of [-10.8, -6.25, -1.7]) {
    for (const pz of [-28.2, -25.2]) {
      placeBox(structure, `Ferry_Post_${px}_${pz}`, px - 0.14, px + 0.14, 0, 3.1, pz - 0.14, pz + 0.14, lib.materials.agedIron, 1.2);
    }
  }
  // Structural header beams so ferry shelter reads cleanly when hideable Roof is off
  placeBox(structure, 'Ferry_Header_N', -11.0, -1.5, 2.94, 3.12, -28.32, -28.08, lib.materials.agedIron, 1.6);
  placeBox(structure, 'Ferry_Header_S', -11.0, -1.5, 2.94, 3.12, -25.32, -25.08, lib.materials.agedIron, 1.6);
  for (const bx of [-10.8, -6.25, -1.7]) {
    placeBox(structure, `Ferry_Crossbeam_${bx}`, bx - 0.1, bx + 0.1, 2.94, 3.1, -28.25, -25.15, lib.materials.agedIron, 1.4);
  }
  placeBox(roof, 'Ferry_Shelter_Roof', -11.3, -1.2, 3.1, 3.38, -28.7, -24.7, ext.paintedHullBlue, 2.2);
  // Waiting benches
  placeBox(props, 'Ferry_Bench', -8.8, -3.7, 0.42, 0.5, -27.2, -26.5, lib.materials.ledgerWood, 1.4);

  // === WALKABLE ORIGINAL LIGHTHOUSE WITH SPIRAL STAIR & ROTATING BEACON (East: X 15.5, Z -19.5) ===
  const lhx = 15.5;
  const lhz = -19.5;
  // Base masonry plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.5, 16), lib.materials.coastalLimestone);
  plinth.position.set(lhx, 0.25, lhz);
  plinth.receiveShadow = true;
  structure.add(plinth);
  addCollisionBox(col, cols, 'lh_entry_pad', 'Lighthouse Base', lhx - 4.5, lhx + 4.5, -0.3, 0.5, lhz - 4.5, lhz + 4.5);

  // Hollow tapered tower wall rings (open front doorway on South face!)
  const towerShellLower = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.7, 4.2, 16, 1, true, 0.35, Math.PI * 2 - 0.7),
    ext.whiteStucco,
  );
  towerShellLower.name = 'Lighthouse_Tower_Lower';
  towerShellLower.position.set(lhx, 2.6, lhz);
  towerShellLower.material.side = THREE.DoubleSide;
  towerShellLower.castShadow = true;
  towerShellLower.receiveShadow = true;
  structure.add(towerShellLower);

  const towerShellUpper = new THREE.Mesh(
    new THREE.CylinderGeometry(2.7, 3.2, 4.2, 16, 1, true),
    ext.whiteStucco,
  );
  towerShellUpper.name = 'Lighthouse_Tower_Upper';
  towerShellUpper.position.set(lhx, 6.8, lhz);
  towerShellUpper.castShadow = true;
  if (upperFloor) {
    upperFloor.add(towerShellUpper);
  } else {
    structure.add(towerShellUpper);
  }

  // Painted red coastal stripe band + carved stone stringcourse moldings
  const redBand = new THREE.Mesh(
    new THREE.CylinderGeometry(2.96, 3.12, 1.4, 20, 1, true),
    ext.paintedHullRed,
  );
  redBand.position.set(lhx, 6.4, lhz);
  if (upperFloor) upperFloor.add(redBand);
  else structure.add(redBand);
  for (const [my, mr] of [[4.7, 3.3], [8.72, 3.18]]) {
    const molding = new THREE.Mesh(new THREE.TorusGeometry(mr, 0.14, 8, 28), lib.materials.coastalLimestone);
    molding.rotation.x = Math.PI * 0.5;
    molding.position.set(lhx, my, lhz);
    (my > 5 && upperFloor ? upperFloor : structure).add(molding);
  }

  // Central spiral stair support core (runs full height to gallery!)
  const coreCol = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 8.8, 12), lib.materials.agedIron);
  coreCol.name = 'Lighthouse_Spiral_Core';
  coreCol.position.set(lhx, 4.8, lhz);
  coreCol.castShadow = true;
  structure.add(coreCol);

  // Real walkable spiral stair treads (42 steps wrapping twice around core from Y=0.5 to Y=8.9!)
  for (let i = 0; i < 42; i++) {
    const angle = (i / 21) * Math.PI * 2;
    const ty = 0.5 + (i + 1) * 0.2;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.44), lib.materials.agedIron);
    tread.name = `Lighthouse_Spiral_Step_${i + 1}`;
    tread.position.set(
      lhx + Math.cos(angle) * 1.15,
      ty,
      lhz + Math.sin(angle) * 1.15,
    );
    tread.rotation.y = -angle;
    tread.castShadow = true;
    (i >= 21 && upperFloor ? upperFloor : structure).add(tread);
  }

  // Service intermediate landing at Y=4.7 + top gallery deck at Y=8.9
  const midLanding = new THREE.Mesh(new THREE.RingGeometry(0.5, 3.1, 16), lib.materials.agedTimber);
  midLanding.rotation.x = -Math.PI * 0.5;
  midLanding.position.set(lhx, 4.7, lhz);
  (upperFloor ?? structure).add(midLanding);

  const galleryDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.0, 0.35, 16), lib.materials.coastalLimestone);
  galleryDeck.position.set(lhx, 8.9, lhz);
  (upperFloor ?? structure).add(galleryDeck);

  // Gallery safety railing with vertical iron balusters
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.06, 8, 28), lib.materials.agedIron);
  railRing.rotation.x = Math.PI * 0.5;
  railRing.position.set(lhx, 9.95, lhz);
  (upperFloor ?? structure).add(railRing);
  for (let b = 0; b < 16; b++) {
    const ba = (b / 16) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.92, 6), lib.materials.agedIron);
    post.position.set(lhx + Math.cos(ba) * 3.25, 9.5, lhz + Math.sin(ba) * 3.25);
    (upperFloor ?? structure).add(post);
  }
  // Life ring mounted beside quay doorway
  const quayRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.075, 8, 16), ext.paintedHullRed);
  quayRing.position.set(2.9, 1.55, -18.06);
  props.add(quayRing);

  // Glazed Lantern Room with brass vertical glazing mullions & Rotating Fresnel Beacon!
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 2.4, 16, 1, true), ext.glassPane);
  lanternGlass.position.set(lhx, 10.25, lhz);
  (upperFloor ?? structure).add(lanternGlass);
  for (let m = 0; m < 8; m++) {
    const ma = (m / 8) * Math.PI * 2;
    const mullion = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 2.42, 6), lib.materials.agedIron);
    mullion.position.set(lhx + Math.cos(ma) * 1.82, 10.25, lhz + Math.sin(ma) * 1.82);
    (upperFloor ?? structure).add(mullion);
  }

  const beaconPivot = new THREE.Group();
  beaconPivot.name = 'Lighthouse_Fresnel_Beacon';
  beaconPivot.position.set(lhx, 10.2, lhz);
  const lensCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 1),
    new THREE.MeshStandardMaterial({
      name: 'mat_fresnel_lens',
      color: 0xffe49d,
      emissive: 0xffb347,
      emissiveIntensity: 1.4,
      roughness: 0.12,
      metalness: 0.2,
    }),
  );
  beaconPivot.add(lensCore);
  const lensHood = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.85, 0.9), lib.materials.brass);
  lensHood.position.set(0.65, 0, 0);
  beaconPivot.add(lensHood);
  movingParts.add(beaconPivot);
  sk.movingParts.push({ id: 'hbr_beacon', label: 'Fresnel Beacon', object: beaconPivot, axis: 'rotY', closedValue: 0, openValue: Math.PI * 0.75 });

  // Dome cupola roof (hideable)
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(2.0, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), ext.copperPatina);
  cupola.position.set(lhx, 11.45, lhz);
  cupola.castShadow = true;
  roof.add(cupola);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.4, 8), lib.materials.brass);
  spire.position.set(lhx, 13.9, lhz);
  roof.add(spire);

  // Harbor lanterns & barrels
  const l1 = createLantern('Quay_Lantern_1', lib, true);
  l1.position.set(1.9, 2.3, -18.02);
  l1.rotation.y = Math.PI;
  props.add(l1);
  const br = createBarrel('Quay_Barrel', 0.36, 0.88, lib);
  br.position.set(-4.8, 0, -19.2);
  props.add(br);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_WAREHOUSE_QUAY_LINK', -23, 0, -6, Math.PI * 0.5);
    addAnchorEmpty(anchors, 'ANCHOR_FERRY_BERTH', -6.2, 0, -32, Math.PI);
    addAnchorEmpty(anchors, 'ANCHOR_LIGHTHOUSE_ENTRY', lhx, 0.5, lhz + 3.6, 0);
  }

  sk.routeWaypoints.push(
    { id: 'h0', label: 'Quay Front', x: 0, y: 0, z: -1.5 },
    { id: 'h1', label: 'Quay Promenade', x: -6.2, y: 0, z: -20.5 },
    { id: 'h2', label: 'Ferry Berth Deck', x: -6.2, y: 0, z: -29.5 },
  );

  return {
    ...sk,
    getGroundHeight: () => 0,
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
