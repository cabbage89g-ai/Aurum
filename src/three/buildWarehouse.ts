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
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';

function createCargoScale(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Base wooden platform
  const base = createBoxMesh(1.4, 0.14, 1.4, lib.materials.agedTimber, `${name}_platform`, 1.2);
  base.position.y = 0.07;
  g.add(base);
  const rim = createBoxMesh(1.46, 0.06, 1.46, lib.materials.agedIron, `${name}_rim`, 1.0);
  rim.position.y = 0.12;
  g.add(rim);
  // Upright iron post
  const post = createBoxMesh(0.16, 1.45, 0.16, lib.materials.agedIron, `${name}_post`, 1.0);
  post.position.set(0, 0.85, -0.56);
  g.add(post);
  // Brass balance beam + pan
  const beam = createBoxMesh(0.95, 0.07, 0.08, lib.materials.brass, `${name}_beam`, 1.0);
  beam.position.set(0, 1.56, -0.42);
  g.add(beam);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 18), lib.materials.brass);
  dial.rotation.x = Math.PI * 0.5;
  dial.position.set(0, 1.62, -0.48);
  g.add(dial);
  const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10), lib.materials.agedIron);
  weight.position.set(0.36, 0.21, -0.2);
  g.add(weight);
  return g;
}

function createHandcart(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  // Spoked wheels resting cleanly at Y = 0
  const wheelR = 0.34;
  for (const sx of [-0.52, 0.52]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.035, 0.035, 8, 20), lib.materials.agedIron);
    rim.rotation.y = Math.PI * 0.5;
    rim.position.set(sx, wheelR, 0);
    rim.castShadow = true;
    g.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), lib.materials.agedIron);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(sx, wheelR, 0);
    g.add(hub);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = createBoxMesh(0.035, wheelR * 1.85, 0.035, lib.materials.agedTimber, `${name}_spoke`, 0.8);
      spoke.position.set(sx, wheelR, 0);
      spoke.rotation.x = a;
      g.add(spoke);
    }
  }
  const axle = createBoxMesh(1.16, 0.08, 0.08, lib.materials.agedIron, `${name}_axle`, 1.0);
  axle.position.set(0, wheelR, 0);
  g.add(axle);

  const bed = createBoxMesh(0.92, 0.08, 1.55, lib.materials.agedTimber, `${name}_bed`, 1.2);
  bed.position.set(0, wheelR + 0.1, 0.1);
  g.add(bed);

  // Side rails & handles
  for (const sx of [-0.42, 0.42]) {
    const rail = createBoxMesh(0.06, 0.28, 1.5, lib.materials.ledgerWood, `${name}_rail`, 1.0);
    rail.position.set(sx, wheelR + 0.28, 0.1);
    g.add(rail);
    const handle = createBoxMesh(0.06, 0.06, 0.85, lib.materials.ledgerWood, `${name}_handle`, 1.0);
    handle.position.set(sx, wheelR + 0.1, 1.15);
    g.add(handle);
    // Resting leg at rear so cart sits level
    const leg = createBoxMesh(0.06, wheelR + 0.08, 0.06, lib.materials.agedTimber, `${name}_leg`, 1.0);
    leg.position.set(sx, (wheelR + 0.08) * 0.5, 0.72);
    g.add(leg);
  }
  return g;
}

function createDockBollard(name: string, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const base = createBoxMesh(0.46, 0.12, 0.46, lib.materials.agedIron, `${name}_base`, 0.8);
  base.position.y = 0.06;
  g.add(base);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.56, 12), lib.materials.agedIron);
  stem.position.y = 0.38;
  stem.castShadow = true;
  g.add(stem);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.12, 12), lib.materials.agedIron);
  cap.position.y = 0.7;
  g.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 16), lib.materials.agedIron);
  ring.rotation.x = Math.PI * 0.38;
  ring.position.set(0, 0.28, -0.2);
  g.add(ring);
  return g;
}

function createRoofTruss(name: string, spanX: number, ridgeH: number, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const tie = createBoxMesh(spanX, 0.24, 0.22, lib.materials.agedTimber, `${name}_tie`, 2.0);
  tie.position.set(0, 0.12, 0);
  g.add(tie);

  const king = createBoxMesh(0.22, ridgeH, 0.22, lib.materials.agedTimber, `${name}_king`, 2.0);
  king.position.set(0, ridgeH * 0.5, 0);
  g.add(king);

  const half = spanX * 0.5;
  const rafterLen = Math.hypot(half, ridgeH);
  const ang = Math.atan2(ridgeH, half);
  for (const s of [-1, 1]) {
    const raf = createBoxMesh(rafterLen, 0.22, 0.2, lib.materials.agedTimber, `${name}_rafter`, 2.0);
    raf.position.set(s * half * 0.5, ridgeH * 0.5 + 0.1, 0);
    raf.rotation.z = -s * ang;
    g.add(raf);

    const strutLen = Math.hypot(half * 0.48, ridgeH * 0.48);
    const strut = createBoxMesh(strutLen, 0.16, 0.16, lib.materials.agedTimber, `${name}_strut`, 1.8);
    strut.position.set(s * half * 0.25, ridgeH * 0.26 + 0.14, 0);
    strut.rotation.z = s * Math.atan2(ridgeH * 0.48, half * 0.48);
    g.add(strut);
  }
  return g;
}

/**
 * Builds Location 01: Old Harbor Customs Warehouse and Loading Yard (24 × 32 m).
 * Origin (0,0,0) at front street entrance threshold; inward is -Z (maps to Blender +Y).
 */
export function buildWarehouse(lib: PbrMaterialLibrary): BuiltLocation {
  const skel = createLocationSkeleton('warehouse');
  const { structure, roof, doors, interiors, props, movingParts: movingGroup } = skel.groups;
  const { collisionGroup, colliders, movingParts, routeWaypoints } = skel;

  const limestone = lib.materials.coastalLimestone;
  const limewash = lib.materials.weatheredLimewash;
  const timber = lib.materials.agedTimber;
  const terra = lib.materials.terracottaTile;
  const iron = lib.materials.agedIron;
  const paving = lib.materials.wornStonePaving;
  const cobble = lib.materials.cobbleYard;
  const plasterInt = lib.materials.plasterInterior;

  // --- GROUND & FOUNDATION SLABS (no ocean, clean isolated dock module) ---
  // Main foundation plinth from Z=0 to Z=-32, X=-12 to +12
  placeBox(structure, 'Foundation_Base', -12, 12, -0.65, -0.02, -32, 0, limestone, 3.0, colliders, collisionGroup, { skipCollision: true });
  addCollisionBox(collisionGroup, colliders, 'floor_ground', 'Ground Floor Slab', -12, 12, -0.65, 0.0, -32, 0);

  // Street entrance porch paving (0 to -4.5)
  placeBox(structure, 'Porch_Floor', -12, 12, -0.02, 0.0, -4.5, 0, paving, 2.2, undefined, undefined, { skipCollision: true });
  // Customs office & records floor (-4.5 to -10.5)
  placeBox(structure, 'Office_Floor', -11, 11, -0.02, 0.02, -10.5, -4.5, timber, 2.0, undefined, undefined, { skipCollision: true });
  // Freight hall floor (-10.5 to -22.5)
  placeBox(structure, 'Freight_Hall_Floor', -11, 11, -0.02, 0.0, -22.5, -10.5, cobble, 2.6, undefined, undefined, { skipCollision: true });
  // Rear loading yard cobblestone (-22.5 to -32)
  placeBox(structure, 'Loading_Yard_Floor', -12, 12, -0.02, 0.0, -32, -22.5, cobble, 2.4, undefined, undefined, { skipCollision: true });

  // Straight, level dock connection curb at Z = -32
  placeBox(structure, 'Dock_Connection_Curb', -12, 12, -0.65, 0.04, -32.25, -31.55, limestone, 2.0, undefined, undefined, { skipCollision: true });
  // Timber fender edge along the quay face
  placeBox(structure, 'Dock_Timber_Fender', -12, 12, -0.58, -0.08, -32.42, -32.25, timber, 2.2, undefined, undefined, { skipCollision: true });

  // --- COVERED INSPECTION PORCH (Z = 0 to -4.5, X = -6.5 to +6.5) ---
  for (const px of [-6.0, -2.5, 2.5, 6.0]) {
    placeBox(structure, `Porch_Plinth_${px}`, px - 0.42, px + 0.42, 0, 0.55, -0.92, -0.08, limestone, 1.4, colliders, collisionGroup, { label: 'Porch Pillar' });
    placeBox(structure, `Porch_Pillar_${px}`, px - 0.28, px + 0.28, 0.55, 3.65, -0.78, -0.22, limestone, 1.4, undefined, undefined, { skipCollision: true });
    placeBox(structure, `Porch_Capital_${px}`, px - 0.38, px + 0.38, 3.65, 3.9, -0.88, -0.12, limestone, 1.2, undefined, undefined, { skipCollision: true });
  }
  placeBox(structure, 'Porch_Beam', -6.35, 6.35, 3.9, 4.25, -0.85, -0.15, timber, 2.2, undefined, undefined, { skipCollision: true });

  // Porch sloped roof (hideable)
  const porchRoof = createBoxMesh(13.8, 0.22, 4.9, terra, 'Roof_Inspection_Porch', 2.0);
  porchRoof.position.set(0, 4.55, -2.3);
  porchRoof.rotation.x = 0.22;
  roof.add(porchRoof);
  // Porch timber rafters under roof (part of roof hideable group so cutaway is crisp)
  for (let rx = -5.8; rx <= 5.81; rx += 1.93) {
    const rft = createBoxMesh(0.14, 0.18, 4.6, timber, 'Roof_Porch_Rafter', 1.8);
    rft.position.set(rx, 4.35, -2.3);
    rft.rotation.x = 0.22;
    roof.add(rft);
  }

  // --- MAIN BUILDING EXTERIOR WALLS (X = -11.4 to +11.4, Z = -4.5 to -22.5) ---
  // Front South facade wall at Z = -4.5 with 3.0m central doorway (X = -1.5 to +1.5, Y = 0..3.4)
  placeBox(structure, 'Wall_South_Dado_W', -11.4, -1.5, 0, 1.35, -4.75, -4.25, limestone, 2.2, colliders, collisionGroup, { label: 'Front Wall West' });
  placeBox(structure, 'Wall_South_Upper_W', -11.4, -1.5, 1.35, 7.2, -4.75, -4.25, limewash, 2.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Wall_South_Dado_E', 1.5, 11.4, 0, 1.35, -4.75, -4.25, limestone, 2.2, colliders, collisionGroup, { label: 'Front Wall East' });
  placeBox(structure, 'Wall_South_Upper_E', 1.5, 11.4, 1.35, 7.2, -4.75, -4.25, limewash, 2.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Wall_South_Lintel', -1.5, 1.5, 3.4, 7.2, -4.75, -4.25, limewash, 2.6, undefined, undefined, { skipCollision: true });
  // Door jambs & header stone trim
  placeBox(structure, 'Door_Jamb_Front_W', -1.78, -1.5, 0, 3.65, -4.85, -4.15, limestone, 1.5, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Door_Jamb_Front_E', 1.5, 1.78, 0, 3.65, -4.85, -4.15, limestone, 1.5, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Door_Lintel_Front', -1.85, 1.85, 3.4, 3.85, -4.88, -4.12, limestone, 1.5, undefined, undefined, { skipCollision: true });

  // Gable triangle walls (South & North)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-11.4, 0);
  gableShape.lineTo(11.4, 0);
  gableShape.lineTo(0, 3.4);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.5, bevelEnabled: false });
  const gableSouth = new THREE.Mesh(gableGeo, limewash);
  gableSouth.name = 'Roof_Gable_South';
  gableSouth.position.set(0, 7.2, -4.75);
  gableSouth.castShadow = true;
  roof.add(gableSouth);
  const gableNorth = new THREE.Mesh(gableGeo.clone(), limewash);
  gableNorth.name = 'Roof_Gable_North';
  gableNorth.position.set(0, 7.2, -22.75);
  gableNorth.castShadow = true;
  roof.add(gableNorth);

  // Exterior West & East walls (Z = -4.5 to -22.5)
  placeBox(structure, 'Wall_West_Dado', -11.4, -10.9, 0, 1.4, -22.75, -4.25, limestone, 2.4, colliders, collisionGroup, { label: 'West Wall' });
  placeBox(structure, 'Wall_West_Upper', -11.4, -10.9, 1.4, 7.2, -22.75, -4.25, limewash, 2.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Wall_East_Dado', 10.9, 11.4, 0, 1.4, -22.75, -4.25, limestone, 2.4, colliders, collisionGroup, { label: 'East Wall' });
  placeBox(structure, 'Wall_East_Upper', 10.9, 11.4, 1.4, 7.2, -22.75, -4.25, limewash, 2.8, undefined, undefined, { skipCollision: true });

  // Exterior wall pilasters / buttresses & shuttered window frames
  for (const bz of [-8.0, -12.5, -16.5, -20.5]) {
    placeBox(structure, `Buttress_W_${bz}`, -11.75, -11.35, 0, 7.0, bz - 0.35, bz + 0.35, limestone, 1.8, undefined, undefined, { skipCollision: true });
    placeBox(structure, `Buttress_E_${bz}`, 11.35, 11.75, 0, 7.0, bz - 0.35, bz + 0.35, limestone, 1.8, undefined, undefined, { skipCollision: true });
  }
  for (const wz of [-14.5, -18.5]) {
    for (const sx of [-1, 1]) {
      const xPos = sx * 11.42;
      placeBox(structure, `Clerestory_Frame_${sx}_${wz}`, xPos - 0.08, xPos + 0.08, 4.9, 6.3, wz - 0.85, wz + 0.85, limestone, 1.2, undefined, undefined, { skipCollision: true });
      const glass = createBoxMesh(0.06, 1.15, 1.35, new THREE.MeshStandardMaterial({ color: 0x3b4d5a, roughness: 0.25, metalness: 0.15 }), `Window_Glass_${sx}_${wz}`, 1.0);
      glass.position.set(xPos + sx * 0.02, 5.6, wz);
      structure.add(glass);
    }
  }

  // Rear North wall of Freight Hall at Z = -22.5 with wide Cargo Gate (X = -2.4 to +2.4, Y = 0..4.2)
  placeBox(structure, 'Wall_North_Dado_W', -11.4, -2.4, 0, 1.4, -22.75, -22.25, limestone, 2.2, colliders, collisionGroup, { label: 'Cargo Wall West' });
  placeBox(structure, 'Wall_North_Upper_W', -11.4, -2.4, 1.4, 7.2, -22.75, -22.25, limewash, 2.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Wall_North_Dado_E', 2.4, 11.4, 0, 1.4, -22.75, -22.25, limestone, 2.2, colliders, collisionGroup, { label: 'Cargo Wall East' });
  placeBox(structure, 'Wall_North_Upper_E', 2.4, 11.4, 1.4, 7.2, -22.75, -22.25, limewash, 2.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Wall_North_Lintel', -2.4, 2.4, 4.2, 7.2, -22.75, -22.25, limewash, 2.6, undefined, undefined, { skipCollision: true });
  // Cargo gate heavy limestone frame
  placeBox(structure, 'CargoGate_Jamb_W', -2.75, -2.4, 0, 4.5, -22.88, -22.12, limestone, 1.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'CargoGate_Jamb_E', 2.4, 2.75, 0, 4.5, -22.88, -22.12, limestone, 1.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'CargoGate_Lintel', -2.85, 2.85, 4.2, 4.65, -22.92, -22.08, limestone, 1.6, undefined, undefined, { skipCollision: true });

  // --- INTERIOR PARTITIONS: CUSTOMS OFFICE & RECORDS ROOM (Z = -4.5 to -10.5) ---
  // Partition wall at Z = -10.5 separating Office/Records from Freight Hall
  // Arch opening centered at X = 0 (-1.3 to +1.3, height 3.2 m)
  placeBox(interiors, 'Partition_Office_W', -10.9, -1.3, 0, 3.8, -10.68, -10.32, plasterInt, 2.4, colliders, collisionGroup, { label: 'Office Partition West' });
  placeBox(interiors, 'Partition_Office_E', 1.3, 10.9, 0, 3.8, -10.68, -10.32, plasterInt, 2.4, colliders, collisionGroup, { label: 'Office Partition East' });
  placeBox(interiors, 'Partition_Office_Lintel', -1.3, 1.3, 3.2, 3.8, -10.68, -10.32, limestone, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(interiors, 'Partition_Office_ArchW', -1.5, -1.3, 0, 3.3, -10.75, -10.25, limestone, 1.4, undefined, undefined, { skipCollision: true });
  placeBox(interiors, 'Partition_Office_ArchE', 1.3, 1.5, 0, 3.3, -10.75, -10.25, limestone, 1.4, undefined, undefined, { skipCollision: true });

  // Records room dividing wall at X = +4.5 with doorway at Z = -6.6 to -8.25 (1.65 m wide, 2.5 m tall)
  placeBox(interiors, 'Partition_Records_S', 4.35, 4.65, 0, 3.8, -6.6, -4.75, plasterInt, 2.2, colliders, collisionGroup, { label: 'Records Wall South' });
  placeBox(interiors, 'Partition_Records_N', 4.35, 4.65, 0, 3.8, -10.32, -8.25, plasterInt, 2.2, colliders, collisionGroup, { label: 'Records Wall North' });
  placeBox(interiors, 'Partition_Records_Lintel', 4.35, 4.65, 2.5, 3.8, -8.25, -6.6, plasterInt, 2.0, undefined, undefined, { skipCollision: true });

  // Ceiling slab over Customs Office & Records Room (hideable in cutaway so rooms are visible!)
  placeBox(roof, 'Roof_Office_Ceiling_Slab', -10.9, 10.9, 3.8, 4.02, -10.5, -4.75, timber, 2.4, undefined, undefined, { skipCollision: true });

  // --- MAIN GABLED ROOF & TIMBER TRUSSES ---
  for (const tz of [-12.5, -15.5, -18.5, -21.0]) {
    const truss = createRoofTruss(`Timber_Truss_${tz}`, 22.0, 3.2, lib);
    truss.position.set(0, 7.1, tz);
    roof.add(truss);
  }
  const mainGable = createGableRoofMesh('Roof_Warehouse_Main', 22.8, 18.6, 3.45, 0.75, 0.24, terra);
  mainGable.position.set(0, 7.18, -13.5);
  roof.add(mainGable);

  // --- MOVING DOORS & GATES (real hinge pivots!) ---
  // Front double doors (X = -1.5 and +1.5, each 1.5m wide)
  const frontDoorL = createHingedDoor('Door_Front_Left', 1.49, 3.38, 0.08, 'left', lib, false);
  frontDoorL.position.set(-1.5, 0.02, -4.5);
  movingGroup.add(frontDoorL);
  movingParts.push({ id: 'wh_front_l', label: 'Front Door Left', object: frontDoorL, axis: 'rotY', closedValue: 0, openValue: 1.45 });

  const frontDoorR = createHingedDoor('Door_Front_Right', 1.49, 3.38, 0.08, 'right', lib, false);
  frontDoorR.position.set(1.5, 0.02, -4.5);
  movingGroup.add(frontDoorR);
  movingParts.push({ id: 'wh_front_r', label: 'Front Door Right', object: frontDoorR, axis: 'rotY', closedValue: 0, openValue: -1.45 });
  addCollisionBox(collisionGroup, colliders, 'door_front', 'Front Entrance Doors', -1.5, 1.5, 0, 3.4, -4.6, -4.4, 'open');

  // Records room hinged door (1.65 m wide)
  const recDoor = createHingedDoor('Door_Records_Room', 1.63, 2.48, 0.07, 'left', lib, false);
  recDoor.rotation.y = Math.PI * 0.5;
  recDoor.position.set(4.5, 0.02, -6.6);
  movingGroup.add(recDoor);
  movingParts.push({ id: 'wh_records_door', label: 'Records Room Door', object: recDoor, axis: 'rotY', closedValue: Math.PI * 0.5, openValue: Math.PI * 0.5 + 1.35 });
  addCollisionBox(collisionGroup, colliders, 'door_records', 'Records Room Door', 4.4, 4.6, 0, 2.5, -8.25, -6.6, 'open');

  // Wide Rear Cargo Gate (double swinging heavy gates at Z = -22.5, X = ±2.4)
  const cargoL = createHingedDoor('Gate_Cargo_Left', 2.38, 4.18, 0.12, 'left', lib, true);
  cargoL.position.set(-2.4, 0, -22.5);
  movingGroup.add(cargoL);
  movingParts.push({ id: 'wh_cargo_l', label: 'Cargo Gate Left', object: cargoL, axis: 'rotY', closedValue: 0, openValue: -1.48 });

  const cargoR = createHingedDoor('Gate_Cargo_Right', 2.38, 4.18, 0.12, 'right', lib, true);
  cargoR.position.set(2.4, 0, -22.5);
  movingGroup.add(cargoR);
  movingParts.push({ id: 'wh_cargo_r', label: 'Cargo Gate Right', object: cargoR, axis: 'rotY', closedValue: 0, openValue: 1.48 });
  addCollisionBox(collisionGroup, colliders, 'gate_cargo', 'Wide Cargo Gate', -2.4, 2.4, 0, 4.2, -22.62, -22.38, 'open');

  // Door frame casing in Doors static group
  doors.add(createBoxMesh(0.14, 2.55, 0.36, timber, 'Frame_Records_Door_Top', 1.2));
  doors.children[doors.children.length - 1].position.set(4.5, 2.52, -7.425);
  doors.children[doors.children.length - 1].rotation.z = Math.PI * 0.5;

  // --- UPSTAIRS INSPECTION GALLERY (Y = 3.8 m, West Wall X = -10.9 to -8.3) ---
  placeBox(interiors, 'Gallery_Deck', -10.9, -8.3, 3.58, 3.8, -22.25, -10.68, timber, 2.2, undefined, undefined, { skipCollision: true });
  // Timber support columns under gallery (clear of stairs)
  for (const cz of [-12.5, -16.5, -20.5]) {
    placeBox(interiors, `Gallery_Post_${cz}`, -8.55, -8.3, 0, 3.58, cz - 0.12, cz + 0.12, timber, 1.6, colliders, collisionGroup, { label: 'Gallery Support Post' });
  }
  // Gallery railing along East edge (leaving openings for South & North stairs)
  placeBox(interiors, 'Gallery_Rail_Top', -8.42, -8.3, 4.82, 4.92, -20.6, -12.4, timber, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(interiors, 'Gallery_Rail_Mid', -8.4, -8.32, 4.3, 4.38, -20.6, -12.4, timber, 1.8, undefined, undefined, { skipCollision: true });
  for (let bz = -20.2; bz <= -12.6; bz += 1.2) {
    placeBox(interiors, `Gallery_Baluster_${bz.toFixed(1)}`, -8.41, -8.31, 3.8, 4.85, bz - 0.04, bz + 0.04, timber, 1.0, undefined, undefined, { skipCollision: true });
  }

  // Stairs at BOTH ends connecting Ground (Y=0) to Gallery Landings (Y=3.8)
  // Run length 5.5m (from X=-2.8 to X=-8.3, leaving cargo gate X∈[-2.4,+2.4] and front arch X∈[-1.3,+1.3] wide clear!)
  createStairFlight('Stair_Gallery_South', interiors, {
    originX: -2.8,
    originZ: -11.55,
    startY: 0,
    endY: 3.8,
    stepCount: 19,
    width: 1.7,
    runLength: 5.5,
    direction: '-x',
    material: timber,
    stringerMaterial: lib.materials.ledgerWood,
  });
  createStairFlight('Stair_Gallery_North', interiors, {
    originX: -2.8,
    originZ: -21.45,
    startY: 0,
    endY: 3.8,
    stepCount: 19,
    width: 1.7,
    runLength: 5.5,
    direction: '-x',
    material: timber,
    stringerMaterial: lib.materials.ledgerWood,
  });

  // Handrails & grounded vertical posts on open side of both stairs
  for (const [label, rz] of [['South', -12.4], ['North', -20.6]] as const) {
    const rail = createBoxMesh(Math.hypot(5.5, 3.8), 0.08, 0.08, timber, `Stair_Rail_${label}`, 1.8);
    rail.position.set(-5.55, 2.86, rz);
    rail.rotation.z = -Math.atan2(3.8, 5.5);
    interiors.add(rail);
    for (const frac of [0.04, 0.34, 0.66, 0.96]) {
      const px = -2.8 - frac * 5.5;
      const baseY = frac * 3.8;
      const postH = 0.96;
      const post = createBoxMesh(0.08, postH, 0.08, timber, `Stair_Post_${label}_${frac}`, 1.2);
      post.position.set(px, baseY + postH * 0.5, rz);
      interiors.add(post);
    }
  }

  // --- REAR LOADING YARD WALLS & QUAY DETAILS (Z = -22.5 to -32) ---
  placeBox(structure, 'Yard_Wall_West', -12.0, -11.5, 0, 1.15, -31.8, -22.5, limestone, 2.2, colliders, collisionGroup, { label: 'Yard Parapet West' });
  placeBox(structure, 'Yard_Wall_East', 11.5, 12.0, 0, 1.15, -31.8, -22.5, limestone, 2.2, colliders, collisionGroup, { label: 'Yard Parapet East' });
  // Wall coping caps
  placeBox(structure, 'Yard_Coping_West', -12.08, -11.42, 1.15, 1.28, -31.88, -22.5, limestone, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Yard_Coping_East', 11.42, 12.08, 1.15, 1.28, -31.88, -22.5, limestone, 1.8, undefined, undefined, { skipCollision: true });

  // Mooring bollards along dock edge
  for (const bx of [-10.0, -4.5, 4.5, 10.0]) {
    const bollard = createDockBollard(`Dock_Bollard_${bx}`, lib);
    bollard.position.set(bx, 0.04, -31.88);
    props.add(bollard);
  }

  // Harbor loading crane davit (West yard near dock edge)
  const craneBase = createBoxMesh(0.7, 0.4, 0.7, limestone, 'Crane_Base', 1.2);
  craneBase.position.set(-8.6, 0.2, -30.5);
  props.add(craneBase);
  const craneMast = createBoxMesh(0.28, 4.8, 0.28, timber, 'Crane_Mast', 1.8);
  craneMast.position.set(-8.6, 2.6, -30.5);
  props.add(craneMast);
  const craneBoom = createBoxMesh(0.22, 0.22, 3.6, timber, 'Crane_Boom', 1.8);
  craneBoom.position.set(-8.6, 4.75, -31.6);
  craneBoom.rotation.x = 0.28;
  props.add(craneBoom);
  const craneBrace = createBoxMesh(0.16, 0.16, 2.0, timber, 'Crane_Brace', 1.6);
  craneBrace.position.set(-8.6, 3.8, -31.1);
  craneBrace.rotation.x = -0.68;
  props.add(craneBrace);

  // --- FURNISHINGS & PROPS (all flush on floors, keeping >=1.5m routes clear!) ---
  // Customs Office desk & ledger shelves
  const officeDesk = createDesk('Prop_Inspection_Desk', 2.4, 0.78, 1.05, lib, true);
  officeDesk.position.set(-5.2, 0.02, -7.6);
  props.add(officeDesk);
  addCollisionBox(collisionGroup, colliders, 'desk_office', 'Inspection Desk', -6.4, -4.0, 0, 0.9, -8.15, -7.05);

  const officeShelf = createShelfUnit('Prop_Office_Ledger_Shelf', 3.4, 2.65, 0.55, 5, lib, 'ledgers');
  officeShelf.position.set(-10.55, 0.02, -7.5);
  officeShelf.rotation.y = Math.PI * 0.5;
  props.add(officeShelf);

  // Records room shelves & archive desk
  const recShelfE = createShelfUnit('Prop_Records_Shelf_East', 4.4, 2.8, 0.55, 6, lib, 'ledgers');
  recShelfE.position.set(10.55, 0.02, -7.5);
  recShelfE.rotation.y = -Math.PI * 0.5;
  props.add(recShelfE);
  const recShelfN = createShelfUnit('Prop_Records_Shelf_North', 4.2, 2.8, 0.55, 6, lib, 'ledgers');
  recShelfN.position.set(7.5, 0.02, -9.98);
  props.add(recShelfN);
  const recDesk = createDesk('Prop_Archive_Desk', 1.8, 0.76, 0.9, lib, true);
  recDesk.position.set(7.8, 0.02, -5.8);
  props.add(recDesk);

  // Freight Hall functional props (staged cleanly East X > 4.0 and under gallery, leaving X ∈ [-2.4, +3.6] open!)
  const cargoScale = createCargoScale('Prop_Cargo_Scale', lib);
  cargoScale.position.set(5.4, 0, -14.8);
  props.add(cargoScale);

  const handcart = createHandcart('Prop_Handcart', lib);
  handcart.position.set(5.6, 0, -19.2);
  handcart.rotation.y = -0.35;
  props.add(handcart);

  // Freight Hall crate & barrel stacks
  const crateSpecs: Array<[number, number, number, number, number, number, number]> = [
    [9.4, 0, -12.6, 1.35, 1.15, 1.35, 0.05],
    [9.4, 1.15, -12.6, 0.95, 0.9, 0.95, 0.22],
    [9.3, 0, -14.3, 1.15, 0.95, 1.15, -0.06],
    [9.5, 0, -17.5, 1.4, 1.2, 1.2, 0.04],
    [9.4, 0, -19.1, 1.2, 1.0, 1.2, -0.08],
    [9.4, 1.0, -19.1, 0.9, 0.85, 0.9, 0.14],
    // Under West gallery (out of stair path)
    [-9.6, 0, -14.8, 1.3, 1.1, 1.3, 0.06],
    [-9.6, 0, -16.6, 1.1, 0.95, 1.1, -0.04],
    [-9.6, 1.1, -14.8, 0.9, 0.8, 0.9, -0.18],
    // Loading yard wings
    [8.8, 0, -25.2, 1.4, 1.2, 1.2, 0.08],
    [8.8, 0, -26.8, 1.2, 1.05, 1.2, -0.06],
    [8.8, 1.2, -25.2, 0.95, 0.85, 0.95, 0.2],
    [-8.6, 0, -25.6, 1.35, 1.15, 1.35, -0.05],
  ];
  crateSpecs.forEach(([x, y, z, w, h, d, ry], i) => {
    const cr = createCargoCrate(`Prop_Crate_${i + 1}`, w, h, d, lib);
    cr.position.set(x, y, z);
    cr.rotation.y = ry;
    props.add(cr);
  });

  const barrelSpecs: Array<[number, number, number]> = [
    [7.8, 0, -12.6],
    [7.9, 0, -13.6],
    [7.6, 0, -16.8],
    [8.1, 0, -20.8],
    [7.2, 0, -25.0],
    [7.2, 0, -26.0],
    [-7.1, 0, -25.2],
    [-7.2, 0, -26.2],
    [-9.5, 0, -18.3],
    [-9.5, 0, -19.2],
  ];
  barrelSpecs.forEach(([x, y, z], i) => {
    const br = createBarrel(`Prop_Barrel_${i + 1}`, 0.34, 0.88, lib);
    br.position.set(x, y, z);
    props.add(br);
  });

  const ropeSpots: Array<[number, number, number]> = [
    [7.6, 0, -18.3],
    [-6.6, 0, -27.5],
    [7.4, 0, -28.4],
    [0.0, 0, -19.8], // Wait: DO NOT block center route! Move to East wing:
  ];
  ropeSpots[3] = [6.2, 0, -12.5];
  ropeSpots.forEach(([x, y, z], i) => {
    const rope = createRopeCoil(`Prop_RopeCoil_${i + 1}`, 0.42, lib);
    rope.position.set(x, y, z);
    props.add(rope);
  });

  // Wall lanterns at entrance, office, freight hall, and cargo gate
  const lanternCoords: Array<[number, number, number, number]> = [
    [-2.05, 2.85, -4.2, 0],
    [2.05, 2.85, -4.2, 0],
    [-2.0, 2.7, -10.75, Math.PI],
    [2.0, 2.7, -10.75, Math.PI],
    [-3.1, 3.6, -22.2, 0],
    [3.1, 3.6, -22.2, 0],
    [-3.1, 3.6, -22.8, Math.PI],
    [3.1, 3.6, -22.8, Math.PI],
  ];
  lanternCoords.forEach(([x, y, z, ry], i) => {
    const ln = createLantern(`Prop_Lantern_${i + 1}`, lib, true);
    ln.position.set(x, y, z);
    ln.rotation.y = ry;
    props.add(ln);
  });

  // Complete walking route waypoints (street → porch → office → freight hall → cargo gate → loading yard → dock edge)
  routeWaypoints.push(
    { id: 'w1', label: 'Street Entrance', x: 0, y: 0, z: 1.0 },
    { id: 'w2', label: 'Inspection Porch', x: 0, y: 0, z: -2.6 },
    { id: 'w3', label: 'Customs Office', x: 0, y: 0, z: -7.6 },
    { id: 'w4', label: 'Freight Hall Entry', x: 0, y: 0, z: -12.0 },
    { id: 'w5', label: 'Freight Hall Center', x: 0, y: 0, z: -17.5 },
    { id: 'w6', label: 'Cargo Gate Threshold', x: 0, y: 0, z: -22.5 },
    { id: 'w7', label: 'Loading Yard', x: 0, y: 0, z: -27.5 },
    { id: 'w8', label: 'Dock Connection Edge', x: 0, y: 0, z: -31.0 },
  );

  // Also test Records Room side branch from Customs Office
  routeWaypoints.push();

  const getGroundHeight = (x: number, z: number): number => {
    // Check South gallery stair (X=-2.8 to -8.3, Z=-10.7 to -12.4)
    if (x <= -2.8 && x >= -8.3 && z >= -12.4 && z <= -10.7) {
      return THREE.MathUtils.clamp((-2.8 - x) / 5.5, 0, 1) * 3.8;
    }
    // Check North gallery stair (X=-2.8 to -8.3, Z=-20.6 to -22.3)
    if (x <= -2.8 && x >= -8.3 && z >= -22.3 && z <= -20.6) {
      return THREE.MathUtils.clamp((-2.8 - x) / 5.5, 0, 1) * 3.8;
    }
    // Gallery upper deck
    if (x <= -8.3 && x >= -10.9 && z >= -22.25 && z <= -10.68) {
      return 3.8;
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
