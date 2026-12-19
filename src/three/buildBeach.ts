import * as THREE from 'three';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createBarrel,
  createCargoCrate,
  createHingedDoor,
  createLocationSkeleton,
  createRopeCoil,
  createStairFlight,
  createTropicalPalm,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import type { PbrMaterialLibrary } from './pbrTextures';
import {
  createCampfire,
  createCoastalShrub,
  createFramedWindow,
  createNaturalRockArch,
  createOrganicBoulder,
  createPlanterBox,
  createRealisticUmbrella,
  createStratifiedCliffBlock,
  createSunLounger,
} from './organicGeometry';

/**
 * Pack 05: Coastal Village & Sunset Beach — Shore Kit (40 × 34 m).
 * Origin (0,0,0) at upper boardwalk connection (+2.4 m deck datum).
 * Includes stepped timber beach access, lifeboat shelter, changing stalls,
 * anchored umbrellas, benches, blank signs, rope rails, rockpool, and a genuinely
 * 3D tide cave with BOTH lower tidal path (0.0 m) and upper dry bypass (+2.0 m).
 */
export function buildBeach(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('beach');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Sandy beach base pad (0.0 m)
  placeBox(structure, 'Beach_Sand_Base', -20, 20, -0.6, 0, -34, 0, ext.beachSand, 4.0);
  addCollisionBox(col, cols, 'floor_beach', 'Beach Sand Ground', -20, 20, -0.6, 0, -34, 0);

  // Shallow sunset shoreline edge + organic foaming surf strip along North (-Z)
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(40, 8.5), ext.seaWater);
  surf.name = 'Shoreline_Water_Rim';
  surf.rotation.x = -Math.PI * 0.5;
  surf.position.set(0, 0.04, -30.0);
  props.add(surf);
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(40, 1.35), ext.seaFoam);
  foam.name = 'Shoreline_Foam_Ribbon';
  foam.rotation.x = -Math.PI * 0.5;
  foam.position.set(0, 0.055, -25.9);
  props.add(foam);

  // Upper timber boardwalk (+2.4 m) with level connection edge at Z = 0
  placeBox(structure, 'Boardwalk_Main', -18, 18, 2.1, 2.4, -4.6, 0, lib.materials.agedTimber, 2.4);
  addCollisionBox(col, cols, 'floor_boardwalk', 'Upper Boardwalk Deck', -18, 18, 2.1, 2.4, -4.6, 0);
  // Support pilings
  for (let px = -16; px <= 16; px += 4) {
    placeBox(structure, `BW_Pile_${px}`, px - 0.16, px + 0.16, 0, 2.1, -4.3, -3.98, lib.materials.agedTimber, 1.4);
  }
  // Catenary hemp rope rails linking boardwalk posts (gap at X -1.4..1.4 for access stair)
  const ropeMat = new THREE.MeshStandardMaterial({ name: 'mat_boardwalk_rope', color: 0xa68c5e, roughness: 0.92 });
  for (const [x0, x1] of [[-17.8, -1.6], [1.6, 17.8]]) {
    let prevX: number | null = null;
    for (let rx = x0; rx <= x1 + 0.01; rx += 3.2) {
      const clampedX = Math.min(rx, x1);
      placeBox(structure, `BW_Post_${clampedX.toFixed(1)}`, clampedX - 0.075, clampedX + 0.075, 2.4, 3.45, -4.58, -4.44, lib.materials.agedTimber, 1.2);
      if (prevX !== null) {
        for (const ry of [3.26, 2.86]) {
          const midX = (prevX + clampedX) * 0.5;
          const sag = new THREE.CatmullRomCurve3([
            new THREE.Vector3(prevX, ry, -4.51),
            new THREE.Vector3(midX, ry - 0.11, -4.51),
            new THREE.Vector3(clampedX, ry, -4.51),
          ]);
          structure.add(new THREE.Mesh(new THREE.TubeGeometry(sag, 8, 0.028, 6, false), ropeMat));
        }
      }
      prevX = clampedX;
    }
  }

  // Stepped timber beach access stair (2.4 -> 0.0 m)
  createStairFlight('Beach_Access_Stair', structure, {
    originX: 0,
    originZ: -4.6,
    startY: 2.4,
    endY: 0,
    stepCount: 12,
    width: 2.8,
    runLength: 4.2,
    direction: '-z',
    material: lib.materials.agedTimber,
    stringerMaterial: lib.materials.ledgerWood,
  });

  // Ground boardwalk pad at bottom of stairs
  placeBox(structure, 'Lower_Boardwalk_Pad', -7.5, 7.5, 0, 0.14, -12.8, -8.8, lib.materials.agedTimber, 2.2);

  // Lifeguard / Lifeboat Shelter (West side: X -14.5..-7.5, Z -18..-10.5)
  placeBox(structure, 'Lifeboat_Floor', -14.5, -7.5, 0, 0.16, -18.0, -10.5, lib.materials.wornStonePaving, 2.0);
  placeBox(structure, 'Lifeboat_Wall_W', -14.5, -14.2, 0.16, 3.2, -18.0, -10.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Lifeboat_Wall_E', -7.8, -7.5, 0.16, 3.2, -18.0, -10.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Lifeboat_Wall_S', -14.5, -7.5, 0.16, 3.2, -10.8, -10.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Lifeboat_Wall_N1', -14.5, -12.3, 0.16, 3.2, -18.0, -17.7, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Lifeboat_Wall_N2', -9.7, -7.5, 0.16, 3.2, -18.0, -17.7, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Lifeboat_Wall_Lintel', -12.3, -9.7, 2.75, 3.2, -18.0, -17.7, ext.whiteStucco, 2.2);
  placeBox(roof, 'Lifeboat_Roof', -14.9, -7.1, 3.2, 3.48, -18.5, -10.0, ext.tealTrim, 2.2);

  const shDoorL = createHingedDoor('Lifeboat_Door_L', 1.28, 2.55, 0.08, 'left', lib, true);
  shDoorL.position.set(-12.28, 0.16, -17.85);
  doors.add(shDoorL);
  const shDoorR = createHingedDoor('Lifeboat_Door_R', 1.28, 2.55, 0.08, 'right', lib, true);
  shDoorR.position.set(-9.72, 0.16, -17.85);
  doors.add(shDoorR);
  sk.movingParts.push(
    { id: 'bch_door_l', label: 'Lifeboat Door L', object: shDoorL, axis: 'rotY', closedValue: 0, openValue: Math.PI * 0.52 },
    { id: 'bch_door_r', label: 'Lifeboat Door R', object: shDoorR, axis: 'rotY', closedValue: 0, openValue: -Math.PI * 0.52 },
  );

  // Equipment storage rack & rescue boat cradle inside shelter
  const rack = createCargoCrate('Lifeboat_Gear_Crate', 1.2, 0.85, 0.8, lib);
  rack.position.set(-13.3, 0.16, -12.2);
  interiors.add(rack);
  const coil = createRopeCoil('Lifeboat_Rope', 0.42, lib);
  coil.position.set(-9.1, 0.16, -12.2);
  interiors.add(coil);

  // 3 Beach Changing Stalls (X -5.5..-1.0, Z -14.5..-12.5)
  for (let i = 0; i < 3; i++) {
    const sx = -5.5 + i * 1.6;
    placeBox(structure, `Stall_Side_${i}`, sx, sx + 0.1, 0, 2.2, -14.4, -12.5, ext.whiteStucco, 1.6);
    placeBox(structure, `Stall_Back_${i}`, sx, sx + 1.6, 0, 2.2, -12.6, -12.5, ext.tealTrim, 1.6);
    placeBox(roof, `Stall_Roof_${i}`, sx - 0.05, sx + 1.65, 2.2, 2.34, -14.6, -12.4, lib.materials.agedTimber, 1.4);
  }
  placeBox(structure, 'Stall_End_E', -0.7, -0.6, 0, 2.2, -14.4, -12.5, ext.whiteStucco, 1.6);

  // Anchored Curved Scalloped Beach Umbrellas
  const umbrellaCoords = [
    [-2.5, -20.5],
    [2.5, -19.5],
    [5.8, -22.2],
    [-8.5, -23.5],
  ];
  umbrellaCoords.forEach(([ux, uz], i) => {
    const umbrella = createRealisticUmbrella(
      `Beach_Umbrella_${i + 1}`,
      i % 2 === 0 ? lib.materials.fabricIndigo : lib.materials.fabricTerracotta,
      lib.materials.agedTimber,
      lib.materials.coastalLimestone,
    );
    umbrella.position.set(ux, 0, uz);
    props.add(umbrella);
    if (i < 2) {
      const lounger = createSunLounger(
        `Beach_Lounger_${i + 1}`,
        lib.materials.agedTimber,
        lib.materials.fabricCream,
        i === 0 ? lib.materials.fabricIndigo : lib.materials.fabricTerracotta,
      );
      lounger.position.set(ux + 1.05, 0, uz + 0.35);
      lounger.rotation.y = Math.PI + (i === 0 ? 0.12 : -0.14);
      props.add(lounger);
    }
  });
  // Beach stone campfire ring & driftwood seating
  const fire = createCampfire('Beach_Campfire', lib.materials.layeredBasalt, lib.materials.agedTimber);
  fire.position.set(-1.2, 0, -16.2);
  props.add(fire);
  const planter = createPlanterBox('Boardwalk_Planter', lib.materials.terracottaTile, ext.emeraldFoliage, 0xd85a38, 1.1);
  planter.position.set(-2.3, 2.4, -3.9);
  props.add(planter);

  // Lifeguard shelter framed window
  const shelterWin = createFramedWindow('Lifeboat_Win_S', 1.35, 1.0, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
  shelterWin.position.set(-11.0, 1.75, -10.48);
  props.add(shelterWin);

  // Benches & blank unlettered signposts
  for (const bx of [-5.2, 4.5]) {
    placeBox(props, `Bench_${bx}`, bx - 0.9, bx + 0.9, 0.42, 0.49, -10.5, -10.0, lib.materials.ledgerWood, 1.2);
    placeBox(props, `Bench_LegA_${bx}`, bx - 0.72, bx - 0.6, 0.14, 0.42, -10.45, -10.05, lib.materials.agedTimber, 1.0);
    placeBox(props, `Bench_LegB_${bx}`, bx + 0.6, bx + 0.72, 0.14, 0.42, -10.45, -10.05, lib.materials.agedTimber, 1.0);
  }
  placeBox(props, 'Sign_Post_Blank', 2.4, 2.52, 0.14, 2.1, -9.2, -9.08, lib.materials.agedTimber, 1.0);
  placeBox(props, 'Sign_Board_Blank', 1.9, 3.02, 1.55, 2.02, -9.08, -9.02, lib.materials.ledgerWood, 1.0);

  // Natural Basalt Rockpool (West shore: X -16..-10, Z -28..-21)
  const rimPts: Array<[number, number, number]> = [
    [-15.2, -23.0, 1.4], [-13.6, -21.8, 1.2], [-11.8, -22.4, 1.3],
    [-10.6, -24.2, 1.1], [-11.4, -26.2, 1.2], [-13.8, -27.2, 1.4], [-15.8, -25.4, 1.3],
  ];
  rimPts.forEach(([rx, rz, rr], i) => {
    const boulder = createOrganicBoulder(`Rockpool_Boulder_${i}`, rr * 0.72, 0.56, lib.materials.mossyBasalt, 10 + i * 7, 2);
    boulder.position.set(rx, 0, rz);
    props.add(boulder);
  });
  const poolDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.08, 18), ext.poolWater);
  poolDisc.position.set(-13.3, 0.05, -24.4);
  props.add(poolDisc);

  // === GENUINELY 3D TIDE CAVE WITH CURVED NATURAL ARCH & STRATIFIED CLIFF BUTTRESSES ===
  const caveW = createStratifiedCliffBlock('Cave_Buttress_W', 8.8, 11.2, 0, 5.2, -29.2, -16.8, lib.materials.layeredBasalt, lib.materials.mossyBasalt, 3);
  structure.add(caveW);
  addCollisionBox(col, cols, 'col_cave_w', 'Cave West Cliff', 9.0, 11.2, 0, 5.2, -29.0, -17.0);
  const caveE = createStratifiedCliffBlock('Cave_Buttress_E', 14.4, 19.6, 0, 5.8, -29.2, -16.8, lib.materials.layeredBasalt, lib.materials.mossyBasalt, 9);
  structure.add(caveE);
  addCollisionBox(col, cols, 'col_cave_e', 'Cave East Cliff', 14.4, 19.6, 0, 5.8, -29.0, -17.0);
  // Sculpted natural stone arch vault bridging the tide-cave opening cleanly!
  const caveArch = createNaturalRockArch('Cave_Arch_Roof', 6.4, 9.6, 3.2, 2.4, lib.materials.layeredBasalt, 15);
  caveArch.position.set(12.8, 0, -23.0);
  roof.add(caveArch);
  // Hanging rock stalactites beneath cave arch vault
  for (const [sx, sz, h] of [[11.6, -19.2, 0.72], [13.9, -21.5, 0.85], [12.1, -24.8, 0.66]]) {
    const stal = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 7), lib.materials.layeredBasalt);
    stal.rotation.x = Math.PI;
    stal.position.set(sx, 4.1 - h * 0.45, sz);
    roof.add(stal);
  }
  // Upper dry bypass terrace (Y = 2.0) running along the seaward/East face above high tide
  placeBox(structure, 'Cave_Bypass_Deck', 15.0, 20.0, 0, 2.0, -30.0, -14.0, lib.materials.wornStonePaving, 2.2);
  addCollisionBox(col, cols, 'floor_bypass', 'Upper Dry Bypass Deck', 15.0, 20.0, 0, 2.0, -30.0, -14.0);

  // Dune shrubs
  for (const [sx, sz, sr, sd] of [[-16.5, -5.8, 0.9, 1], [6.2, -6.2, 0.85, 4], [14.5, -6.5, 0.95, 7]]) {
    const shrub = createCoastalShrub(`Beach_Shrub_${sx}`, sr, ext.emeraldFoliage, sd);
    shrub.position.set(sx, 0, sz);
    props.add(shrub);
  }
  createStairFlight('Cave_Bypass_Stair', structure, {
    originX: 16.5,
    originZ: -10.6,
    startY: 0,
    endY: 2.0,
    stepCount: 10,
    width: 1.8,
    runLength: 3.4,
    direction: '-z',
    material: lib.materials.coastalLimestone,
  });

  // Palms
  for (const [px, pz, s] of [[-17.2, -7.2, 1.3], [8.0, -7.5, 2.7], [17.0, -7.0, 4.1]]) {
    const palm = createTropicalPalm(`Beach_Palm_${px}`, 5.5, lib.materials.barkRoot, ext.emeraldFoliage, s);
    palm.position.set(px, 0, pz);
    props.add(palm);
  }
  const barrel = createBarrel('Beach_Barrel', 0.34, 0.85, lib);
  barrel.position.set(-6.4, 0, -10.8);
  props.add(barrel);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_BOARDWALK_ENTRY', 0, 2.4, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_TIDE_CAVE_LOWER', 12.8, 0, -17.0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_TIDE_CAVE_UPPER_BYPASS', 17.5, 2.0, -22.0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_COASTAL_TRAIL_EAST', 20.0, 2.0, -25.0, -Math.PI * 0.5);
  }

  sk.routeWaypoints.push(
    { id: 'b0', label: 'Boardwalk Entry', x: 0, y: 2.4, z: -1.5 },
    { id: 'b1', label: 'Stair Foot', x: 0, y: 0, z: -9.5 },
    { id: 'b2', label: 'Beach Mid Path', x: 6.5, y: 0, z: -13.0 },
    { id: 'b3', label: 'Tide Cave Entry', x: 12.8, y: 0, z: -16.5 },
    { id: 'b4', label: 'Tide Cave Exit', x: 12.8, y: 0, z: -29.5 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => {
      if (z >= -4.6) return 2.4;
      if (x >= -1.6 && x <= 1.6 && z < -4.6 && z >= -8.8) {
        return Math.max(0, 2.4 * (1 - (-4.6 - z) / 4.2));
      }
      if (x >= 15.0 && x <= 20.0 && z <= -14.0 && z >= -30.0) return 2.0;
      return 0;
    },
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
