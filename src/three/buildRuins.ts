import * as THREE from 'three';
import type { PbrMaterialLibrary } from './pbrTextures';
import {
  addCollisionBox,
  createBoxMesh,
  createLocationSkeleton,
  createShelfUnit,
  createStairFlight,
  createUrn,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';

function createExposedRoot(name: string, points: THREE.Vector3[], radius: number, lib: PbrMaterialLibrary): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 24, radius, 7, false);
  const mesh = new THREE.Mesh(geo, lib.materials.barkRoot);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createMossPatch(name: string, w: number, d: number, lib: PbrMaterialLibrary): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(w * 0.5, w * 0.56, 0.05, 9);
  geo.scale(1, 1, d / w);
  const mesh = new THREE.Mesh(geo, lib.materials.mossGround);
  mesh.name = name;
  mesh.receiveShadow = true;
  return mesh;
}

function createBrokenColumn(name: string, radius: number, height: number, lib: PbrMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  const plinth = createBoxMesh(radius * 2.4, 0.3, radius * 2.4, lib.materials.layeredBasalt, `${name}_plinth`, 1.4);
  plinth.position.y = 0.15;
  g.add(plinth);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius, height, 10), lib.materials.mossyBasalt);
  shaft.position.y = 0.3 + height * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  return g;
}

/**
 * Builds Location 03: Emerald Highlands Cliffside Ruins (28 × 40 m).
 * Origin (0,0,0) at main jungle trail entry; inward is -Z (maps to Blender +Y).
 * Includes local supporting basalt cliff strata (no surrounding island terrain),
 * sunken courtyard, open stone arch, 13-step stairway to upper lookout, loop corridor/ramp back,
 * side chamber with broken urns & shelves, and a REAL recessed groove sliding stone panel!
 */
export function buildRuins(lib: PbrMaterialLibrary): BuiltLocation {
  const skel = createLocationSkeleton('ruins');
  const { structure, roof, interiors, props, movingParts: movingGroup } = skel.groups;
  const { collisionGroup, colliders, movingParts, routeWaypoints } = skel;

  const basalt = lib.materials.layeredBasalt;
  const mossy = lib.materials.mossyBasalt;
  const carved = lib.materials.carvedRuinStone;
  const timber = lib.materials.agedTimber;

  // --- LOCAL LAYERED BASALT CLIFF SUPPORT (NO surrounding island terrain!) ---
  placeBox(structure, 'Cliff_Base_South', -8.0, 8.0, -3.4, -0.02, -6.5, 0, basalt, 3.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Cliff_Base_Courtyard', -14.0, 12.2, -3.9, -0.4, -18.8, -6.5, basalt, 3.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Cliff_Base_Under_Stair', -7.2, 12.2, -3.9, -0.4, -27.2, -18.8, basalt, 3.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Cliff_Base_Lookout', -8.2, 12.2, -3.9, 2.18, -40.0, -26.4, basalt, 3.8, undefined, undefined, { skipCollision: true });
  // Tapered sculptural underside rock strata directly beneath footprint
  for (const [cx, cy, cz, w, h, d] of [
    [-11.5, -4.6, -13.5, 6.2, 2.4, 12.0],
    [0.0, -4.8, -19.0, 16.0, 2.8, 22.0],
    [1.8, -4.6, -33.2, 14.2, 3.2, 13.0],
    [9.4, -4.4, -22.5, 5.4, 2.2, 18.0],
  ]) {
    const strata = createBoxMesh(w, h, d, basalt, `Cliff_Strata_${cz}`, 4.0);
    strata.position.set(cx, cy, cz);
    structure.add(strata);
  }

  // --- 1. JUNGLE TRAIL ENTRY (Z = 0 to -6, Y = 0, straight level connection edge!) ---
  placeBox(structure, 'Entry_Trail_Floor', -3.2, 3.2, -0.25, 0, -6.2, 0, mossy, 2.4, undefined, undefined, { skipCollision: true });
  addCollisionBox(collisionGroup, colliders, 'floor_entry', 'Entry Trail Slab', -3.2, 3.2, -0.4, 0, -6.2, 0);
  // Low stone edge curbs framing trail entry
  placeBox(structure, 'Entry_Curb_W', -3.45, -2.6, 0, 0.55, -6.2, 0, mossy, 1.8, colliders, collisionGroup, { label: 'Entry Curb West' });
  placeBox(structure, 'Entry_Curb_E', 2.6, 3.45, 0, 0.55, -6.2, 0, mossy, 1.8, colliders, collisionGroup, { label: 'Entry Curb East' });

  // 2 broad descent steps down into sunken courtyard (Y = 0 -> -0.4, run 0.9m)
  createStairFlight('Stair_Courtyard_Descent', structure, {
    originX: 0,
    originZ: -6.2,
    startY: 0,
    endY: -0.4,
    stepCount: 2,
    width: 3.2,
    runLength: 0.9,
    direction: '-z',
    material: mossy,
  });

  // --- 2. SUNKEN COURTYARD (Z = -7.1 to -18.2, X = -7.5 to +7.8, Y = -0.4 m) ---
  placeBox(structure, 'Courtyard_Floor', -7.8, 8.2, -0.5, -0.4, -18.5, -6.8, mossy, 2.6, undefined, undefined, { skipCollision: true });
  addCollisionBox(collisionGroup, colliders, 'floor_courtyard', 'Sunken Courtyard Slab', -7.8, 8.2, -0.8, -0.4, -18.5, -6.8);

  // Courtyard flanking parapet walls & corners (South edge beside entry steps)
  placeBox(structure, 'Courtyard_Wall_SW', -7.8, -1.9, -0.4, 1.45, -7.3, -6.6, basalt, 2.2, colliders, collisionGroup, { label: 'Courtyard South Wall W' });
  placeBox(structure, 'Courtyard_Wall_SE', 1.9, 8.2, -0.4, 1.45, -7.3, -6.6, basalt, 2.2, colliders, collisionGroup, { label: 'Courtyard South Wall E' });
  // Carved frieze trim band
  placeBox(structure, 'Courtyard_Frieze_SW', -7.8, -1.9, 1.0, 1.38, -7.36, -6.54, carved, 2.0, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Courtyard_Frieze_SE', 1.9, 8.2, 1.0, 1.38, -7.36, -6.54, carved, 2.0, undefined, undefined, { skipCollision: true });

  // Broken columns framing sunken courtyard (well outside central 3.0m route!)
  for (const [cx, cz, ch] of [
    [-5.6, -9.2, 2.4],
    [5.6, -9.2, 1.9],
    [-5.6, -16.4, 3.0],
    [5.6, -16.4, 1.4],
  ]) {
    const col = createBrokenColumn(`Courtyard_Column_${cx}_${cz}`, 0.44, ch, lib);
    col.position.set(cx, -0.4, cz);
    structure.add(col);
  }

  // --- 3. OPEN STONE ARCH (Z = -18.2, opening 2.8m wide x 3.4m headroom!) ---
  placeBox(structure, 'Arch_Wall_W', -7.8, -1.4, -0.4, 4.0, -19.0, -17.8, basalt, 2.4, colliders, collisionGroup, { label: 'Arch Wall West' });
  placeBox(structure, 'Arch_Wall_E', 1.4, 8.2, -0.4, 4.0, -19.0, -17.8, basalt, 2.4, colliders, collisionGroup, { label: 'Arch Wall East' });
  // Heavy carved stone lintel & keystone block overhead
  placeBox(structure, 'Arch_Lintel', -2.1, 2.1, 3.0, 4.25, -19.15, -17.65, carved, 2.2, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Arch_Cap', -2.35, 2.35, 4.25, 4.65, -19.25, -17.55, mossy, 2.2, undefined, undefined, { skipCollision: true });
  // Stepped corbel voussoirs at inner corners (leaves 2.8m wide clear below 2.7m)
  placeBox(structure, 'Arch_Pier_W', -1.85, -1.4, -0.4, 3.0, -19.12, -17.68, mossy, 1.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Arch_Pier_E', 1.4, 1.85, -0.4, 3.0, -19.12, -17.68, mossy, 1.6, undefined, undefined, { skipCollision: true });

  // --- 4. GRAND 13-STEP STAIRWAY TO UPPER LOOKOUT (Z = -19.0 to -24.46, Y = -0.4 -> +2.2) ---
  createStairFlight('Stair_Upper_Lookout', structure, {
    originX: 0,
    originZ: -19.0,
    startY: -0.4,
    endY: 2.2,
    stepCount: 13,
    width: 3.2,
    runLength: 5.46,
    direction: '-z',
    material: mossy,
    stringerMaterial: basalt,
  });
  // Solid stepped flanking parapet walls beside stairs
  placeBox(structure, 'Stair_Parapet_W', -2.2, -1.65, -0.4, 3.05, -24.6, -19.0, basalt, 2.2, colliders, collisionGroup, { label: 'Stair Parapet West' });
  placeBox(structure, 'Stair_Parapet_E', 1.65, 2.2, -0.4, 3.05, -24.6, -19.0, basalt, 2.2, colliders, collisionGroup, { label: 'Stair Parapet East' });

  // --- 5. UPPER LOOKOUT TERRACE & LEVEL EXIT EDGE (Z = -24.46 to -40.0, Y = +2.2 m) ---
  placeBox(structure, 'Lookout_Deck', -7.2, 11.4, 1.8, 2.2, -37.2, -24.4, mossy, 2.6, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Lookout_Rear_Trail', -3.2, 3.2, 1.8, 2.2, -40.0, -37.2, mossy, 2.4, undefined, undefined, { skipCollision: true });
  addCollisionBox(collisionGroup, colliders, 'floor_lookout', 'Upper Lookout Slab', -7.2, 11.4, 1.7, 2.2, -40.0, -24.4);

  // Solid parapets at every exposed drop around the lookout!
  placeBox(structure, 'Lookout_Parapet_W', -7.2, -6.55, 2.2, 3.3, -37.2, -24.4, basalt, 2.2, colliders, collisionGroup, { label: 'Lookout West Parapet' });
  placeBox(structure, 'Lookout_Parapet_NW', -7.2, -3.2, 2.2, 3.3, -37.2, -36.55, basalt, 2.2, colliders, collisionGroup, { label: 'Lookout Rear Parapet W' });
  placeBox(structure, 'Lookout_Parapet_NE', 3.2, 11.4, 2.2, 3.3, -37.2, -36.55, basalt, 2.2, colliders, collisionGroup, { label: 'Lookout Rear Parapet E' });
  placeBox(structure, 'Lookout_Parapet_SW', -7.2, -1.65, 2.2, 3.3, -25.0, -24.4, basalt, 2.2, colliders, collisionGroup, { label: 'Lookout Front Parapet W' });
  placeBox(structure, 'Lookout_Parapet_E_Rear', 10.75, 11.4, 2.2, 3.3, -37.2, -29.2, basalt, 2.2, colliders, collisionGroup, { label: 'Lookout East Parapet' });

  // Ancient lookout pavilion columns & HIDEABLE roof canopy (`Roof` group!)
  for (const [px, pz] of [[-4.8, -28.0], [4.8, -28.0], [-4.8, -34.2], [4.8, -34.2]]) {
    placeBox(structure, `Lookout_Pillar_${px}_${pz}`, px - 0.35, px + 0.35, 2.2, 5.5, pz - 0.35, pz + 0.35, carved, 1.8, colliders, collisionGroup, { label: 'Lookout Pillar' });
  }
  const pavBeam = createBoxMesh(10.8, 0.36, 7.6, timber, 'Roof_Lookout_Beams', 2.4);
  pavBeam.position.set(0, 5.68, -31.1);
  roof.add(pavBeam);
  const pavRoof = createBoxMesh(11.4, 0.34, 8.2, mossy, 'Roof_Lookout_StoneSlab', 2.6);
  pavRoof.position.set(0, 6.02, -31.1);
  roof.add(pavRoof);

  // Carved stone altar plinth centered slightly North-West so straight route to Z=-40 remains clear!
  placeBox(props, 'Prop_Lookout_Plinth', -5.2, -3.6, 2.2, 3.05, -31.9, -30.3, carved, 1.4, undefined, undefined, { skipCollision: true });
  const lookoutUrn = createUrn('Prop_Lookout_Urn', 0.28, 0.65, lib, false);
  lookoutUrn.position.set(-4.4, 3.05, -31.1);
  props.add(lookoutUrn);

  // --- 6. LOOP CORRIDOR / RAMP BACK TO SUNKEN COURTYARD (East side X = +7.8 to +10.8!) ---
  // Smooth continuous sloped stone ramp descending from Z=-26.4 (Y=2.2) to Z=-13.4 (Y=-0.4), width 2.4m!
  const rampRun = 13.0;
  const rampRise = 2.6;
  const rampLen = Math.hypot(rampRun, rampRise);
  const rampAngle = Math.atan2(rampRise, rampRun);
  const rampMesh = createBoxMesh(2.55, 0.38, rampLen, mossy, 'Loop_Corridor_Ramp', 2.6);
  rampMesh.position.set(9.45, (2.2 - 0.4) * 0.5 - 0.19, -19.9);
  rampMesh.rotation.x = rampAngle;
  structure.add(rampMesh);

  // Bottom ramp landing joining East side of Sunken Courtyard (Z = -13.4 to -10.4, Y = -0.4)
  placeBox(structure, 'Loop_Landing_Bottom', 7.8, 11.1, -0.8, -0.4, -13.5, -10.2, mossy, 2.4, undefined, undefined, { skipCollision: true });
  // East parapet along outer exposed drop of loop ramp
  placeBox(structure, 'Loop_Parapet_Outer', 10.72, 11.3, -0.4, 3.25, -26.4, -10.2, basalt, 2.4, colliders, collisionGroup, { label: 'Loop Ramp Outer Parapet' });
  // Inner guard wall separating ramp from central stair pit
  placeBox(structure, 'Loop_Parapet_Inner', 7.6, 8.2, -0.4, 2.8, -26.4, -17.8, basalt, 2.2, colliders, collisionGroup, { label: 'Loop Ramp Inner Wall' });
  // Overhead stone portal arches framing loop ramp (2.9m headroom!)
  for (const az of [-15.2, -22.2]) {
    placeBox(structure, `Loop_Arch_Lintel_${az}`, 7.6, 11.3, 3.8, 4.35, az - 0.45, az + 0.45, carved, 2.0, undefined, undefined, { skipCollision: true });
    placeBox(structure, `Loop_Arch_OuterPier_${az}`, 10.72, 11.3, 0, 3.8, az - 0.45, az + 0.45, mossy, 1.8, undefined, undefined, { skipCollision: true });
  }
  // Hideable roof section covering middle of loop corridor
  const loopRoof = createBoxMesh(3.8, 0.28, 7.6, mossy, 'Roof_Loop_Corridor', 2.4);
  loopRoof.position.set(9.45, 4.5, -18.7);
  roof.add(loopRoof);

  // --- 7. SIDE CHAMBER WITH BROKEN URNS, SHELVES & SLIDING STONE PANEL ---
  // Chamber floor: X = -12.6 to -7.6, Z = -16.8 to -10.2, Y = -0.4
  placeBox(interiors, 'Side_Chamber_Floor', -12.8, -7.6, -0.5, -0.4, -17.0, -10.0, mossy, 2.2, undefined, undefined, { skipCollision: true });
  // East wall facing Sunken Courtyard with 1.9m wide x 2.65m headroom archway at Z = -11.4 to -13.3
  placeBox(structure, 'Chamber_East_S', -8.0, -7.45, -0.4, 3.2, -11.4, -10.0, basalt, 2.0, colliders, collisionGroup, { label: 'Chamber Entry Wall S' });
  placeBox(structure, 'Chamber_East_N', -8.0, -7.45, -0.4, 3.2, -17.0, -13.3, basalt, 2.0, colliders, collisionGroup, { label: 'Chamber Entry Wall N' });
  placeBox(structure, 'Chamber_East_Lintel', -8.05, -7.4, 2.25, 3.25, -13.3, -11.4, carved, 1.8, undefined, undefined, { skipCollision: true });

  // Chamber South & North enclosure walls
  placeBox(structure, 'Chamber_South_Wall', -14.2, -7.45, -0.4, 3.2, -10.5, -10.0, basalt, 2.0, colliders, collisionGroup, { label: 'Chamber South Wall' });
  placeBox(structure, 'Chamber_North_Wall', -14.2, -7.45, -0.4, 3.2, -17.0, -16.5, basalt, 2.0, colliders, collisionGroup, { label: 'Chamber North Wall' });

  // **Hidden Recess behind Movable Sliding Stone Panel** (West wall X = -12.6!)
  // Double-wall pocket gives REAL room to slide the 1.45 m stone panel South into the wall cavity!
  // Panel opening: Z = -13.35 to -14.80 (1.45 m wide × 2.25 m tall!).
  placeBox(interiors, 'Recess_Floor', -14.2, -12.82, -0.5, -0.4, -16.5, -13.1, carved, 1.8, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Recess_Back_Wall', -14.2, -13.7, -0.4, 3.2, -16.5, -13.1, basalt, 2.0, colliders, collisionGroup, { label: 'Hidden Recess Back Wall' });
  placeBox(structure, 'Recess_Side_Wall_S', -14.2, -13.0, -0.4, 3.2, -13.35, -12.9, basalt, 1.8, undefined, undefined, { skipCollision: true });

  // Front double-wall skin containing the real carved horizontal groove pocket!
  placeBox(structure, 'Chamber_West_Wall_N', -12.85, -12.2, -0.4, 1.88, -16.5, -14.8, basalt, 2.0, colliders, collisionGroup, { label: 'Chamber West Wall N' });
  // South half splits into INNER skin (-12.35..-12.12) and OUTER skin (-13.0..-12.78) leaving a 0.43 m groove cavity!
  placeBox(structure, 'Chamber_West_Pocket_Inner', -12.35, -12.12, -0.4, 1.88, -13.35, -10.5, basalt, 2.0, colliders, collisionGroup, { label: 'Pocket Inner Wall' });
  placeBox(structure, 'Chamber_West_Pocket_Outer', -13.0, -12.78, -0.4, 1.88, -13.35, -10.5, basalt, 2.0, undefined, undefined, { skipCollision: true });
  placeBox(structure, 'Chamber_West_Lintel', -13.0, -12.12, 1.88, 3.2, -16.5, -10.5, carved, 2.0, undefined, undefined, { skipCollision: true });

  // Recessed carved floor groove rail along which the panel slides!
  placeBox(interiors, 'Sliding_Groove_Track', -12.76, -12.37, -0.44, -0.37, -14.8, -10.9, basalt, 1.2, undefined, undefined, { skipCollision: true });
  placeBox(interiors, 'Sliding_Groove_Upper', -12.76, -12.37, 1.82, 1.88, -14.8, -10.9, carved, 1.2, undefined, undefined, { skipCollision: true });

  // Movable Sliding Stone Panel (`MovingParts`!) — slides smoothly +1.55m South into the real wall pocket!
  const slidingPanel = new THREE.Group();
  slidingPanel.name = 'Moving_Sliding_Stone_Panel';
  const slab = createBoxMesh(0.24, 2.22, 1.44, carved, 'Sliding_Panel_Slab', 1.4);
  slab.position.set(0, 1.11, 0);
  slidingPanel.add(slab);
  // Bronze pull ring recess on chamber-facing side
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 16), lib.materials.brass);
  handle.rotation.y = Math.PI * 0.5;
  handle.position.set(0.14, 1.05, 0.35);
  slidingPanel.add(handle);
  slidingPanel.position.set(-12.56, -0.37, -14.08);
  movingGroup.add(slidingPanel);
  movingParts.push({
    id: 'ruins_sliding_panel',
    label: 'Sliding Stone Panel',
    object: slidingPanel,
    axis: 'posZ',
    closedValue: -14.08,
    openValue: -12.52, // slides straight inside the real carved pocket!
  });
  addCollisionBox(collisionGroup, colliders, 'panel_sliding', 'Sliding Stone Panel', -12.74, -12.38, -0.4, 1.9, -14.8, -13.35, 'open');

  // Treasure pedestal & reliquary urn inside Hidden Recess
  placeBox(props, 'Prop_Recess_Pedestal', -13.55, -13.05, -0.4, 0.55, -14.4, -13.8, carved, 1.0, undefined, undefined, { skipCollision: true });
  const relicUrn = createUrn('Prop_Hidden_Relic_Urn', 0.2, 0.48, lib, false);
  relicUrn.position.set(-13.3, 0.55, -14.1);
  props.add(relicUrn);

  // Side chamber hideable roof slab (`Roof` group!)
  const chRoof = createBoxMesh(7.0, 0.3, 7.2, mossy, 'Roof_Side_Chamber', 2.4);
  chRoof.position.set(-10.8, 3.35, -13.5);
  roof.add(chRoof);

  // Side chamber interior furnishings: stone shelves & intact/broken urns!
  const chShelf = createShelfUnit('Prop_Chamber_Shelf', 2.8, 2.05, 0.5, 3, lib, 'jars');
  chShelf.position.set(-10.0, -0.4, -16.2);
  props.add(chShelf);

  const urnConfigs: Array<[number, number, number, number, boolean]> = [
    [-8.6, -0.4, -15.6, 0.26, false],
    [-9.2, -0.4, -10.9, 0.24, true],
    [-11.2, -0.4, -11.3, 0.28, true],
    [-11.5, -0.4, -15.5, 0.22, false],
    [4.4, -0.4, -14.8, 0.28, true],
  ];
  urnConfigs.forEach(([x, y, z, r, broken], i) => {
    const u = createUrn(`Prop_Urn_${i + 1}`, r, r * 2.4, lib, broken);
    u.position.set(x, y, z);
    props.add(u);
  });

  // --- EXPOSED JUNGLE ROOTS & RESTRAINED MOSS PATCHES ---
  props.add(
    createExposedRoot(
      'Prop_Root_Arch_West',
      [
        new THREE.Vector3(-4.2, 4.1, -18.3),
        new THREE.Vector3(-3.0, 3.4, -17.6),
        new THREE.Vector3(-2.1, 1.8, -17.55),
        new THREE.Vector3(-2.2, -0.4, -17.2),
      ],
      0.16,
      lib,
    ),
  );
  props.add(
    createExposedRoot(
      'Prop_Root_Entry_East',
      [
        new THREE.Vector3(3.1, 0.6, -4.6),
        new THREE.Vector3(2.8, 0.22, -2.8),
        new THREE.Vector3(3.0, 0.02, -1.0),
      ],
      0.12,
      lib,
    ),
  );
  props.add(
    createExposedRoot(
      'Prop_Root_Lookout_East',
      [
        new THREE.Vector3(6.2, 5.8, -28.0),
        new THREE.Vector3(5.3, 4.2, -27.5),
        new THREE.Vector3(4.9, 2.2, -27.2),
      ],
      0.14,
      lib,
    ),
  );

  for (const [mx, my, mz, mw, md] of [
    [-6.2, -0.38, -8.2, 2.2, 1.6],
    [6.1, -0.38, -15.6, 2.4, 1.8],
    [-4.8, 2.22, -34.8, 2.8, 2.0],
    [6.8, 2.22, -32.2, 2.2, 1.9],
  ]) {
    const mp = createMossPatch(`Prop_Moss_${mx}_${mz}`, mw, md, lib);
    mp.position.set(mx, my, mz);
    props.add(mp);
  }

  // Complete walking route waypoints (main trail → sunken courtyard → arch → 13 steps → lookout → loop ramp back)
  routeWaypoints.push(
    { id: 'r1', label: 'Jungle Trail Entry', x: 0, y: 0, z: -1.0 },
    { id: 'r2', label: 'Descent Steps', x: 0, y: -0.2, z: -6.6 },
    { id: 'r3', label: 'Sunken Courtyard', x: 0, y: -0.4, z: -12.6 },
    { id: 'r4', label: 'Open Stone Arch', x: 0, y: -0.4, z: -18.4 },
    { id: 'r5', label: 'Upper Lookout Stair', x: 0, y: 1.0, z: -21.8 },
    { id: 'r6', label: 'Upper Lookout Terrace', x: 0, y: 2.2, z: -29.0 },
    { id: 'r7', label: 'Rear Trail Exit Edge', x: 0, y: 2.2, z: -38.8 },
  );

  const getGroundHeight = (x: number, z: number): number => {
    // Entry trail
    if (z >= -6.2) return 0;
    // Courtyard descent steps
    if (z < -6.2 && z >= -7.1 && Math.abs(x) <= 2.2) {
      return THREE.MathUtils.lerp(0, -0.4, (-6.2 - z) / 0.9);
    }
    // East loop ramp descending from Z=-26.4 (Y=2.2) to Z=-13.4 (Y=-0.4)
    if (x >= 8.1 && x <= 10.75 && z <= -13.4 && z >= -26.4) {
      return THREE.MathUtils.lerp(-0.4, 2.2, (-13.4 - z) / 13.0);
    }
    // Upper lookout grand 13-step stair
    if (Math.abs(x) <= 1.65 && z <= -19.0 && z >= -24.46) {
      return THREE.MathUtils.lerp(-0.4, 2.2, (-19.0 - z) / 5.46);
    }
    // Upper lookout terrace
    if (z <= -24.46) return 2.2;
    return -0.4;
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
