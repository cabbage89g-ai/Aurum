import * as THREE from 'three';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createHingedDoor,
  createLantern,
  createLocationSkeleton,
  createStairFlight,
  createUrn,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import type { PbrMaterialLibrary } from './pbrTextures';
import {
  createArchitecturalColumn,
  createBasaltColumnCluster,
  createBrazier,
  createOrganicBoulder,
  createStratifiedCliffBlock,
} from './organicGeometry';

/**
 * Pack 09: Volcanic Caldera & Sun Temple — Surface Locations (48 × 36 m).
 * Deliberately keeps two SEPARATE assemblies (NO fabricated route between them):
 *   West (X -24..-3): Volcanic Caldera (layered basalt, cooled lava, steam vents, viewing platform)
 *   East (X 2..24): Sun Temple Surface (stepped terraces, courtyard, ceremonial hall & service rooms)
 * Excludes Sun Temple Trail Shelter.
 */
export function buildCaldera(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('caldera');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // === WEST ASSEMBLY: VOLCANIC CALDERA (X -24..-3, Z -36..0) ===
  placeBox(structure, 'Caldera_Base_Rock', -24, -3, -1.6, 0, -36, 0, ext.cooledLava, 3.4);
  addCollisionBox(col, cols, 'floor_caldera', 'Caldera Lava Field', -24, -3, -1.6, 0, -36, 0);

  // Layered basalt rim cliffs framing caldera pit
  const cliffN = createStratifiedCliffBlock('Caldera_Cliff_N', -23.5, -4.0, 0, 6.2, -35.5, -28.0, lib.materials.layeredBasalt, ext.cooledLava, 51);
  structure.add(cliffN);
  addCollisionBox(col, cols, 'col_caldera_n', 'Caldera Cliff N', -23.5, -4.0, 0, 6.2, -35.5, -28.0);
  const cliffW = createStratifiedCliffBlock('Caldera_Cliff_W', -23.8, -19.5, 0, 5.2, -28.0, -11.0, lib.materials.layeredBasalt, ext.cooledLava, 63);
  structure.add(cliffW);
  addCollisionBox(col, cols, 'col_caldera_w', 'Caldera Cliff W', -23.8, -19.5, 0, 5.2, -28.0, -11.0);

  // Cooled ropy lava crust mounds + subtle glowing volcanic fissure veins + hexagonal basalt columns
  const basaltA = createBasaltColumnCluster('Caldera_Basalt_Cols_W', lib.materials.layeredBasalt, 7, 8);
  basaltA.position.set(-18.8, 0, -25.8);
  structure.add(basaltA);
  const basaltB = createBasaltColumnCluster('Caldera_Basalt_Cols_E', lib.materials.layeredBasalt, 19, 7);
  basaltB.position.set(-6.2, 0, -26.2);
  structure.add(basaltB);
  const lavaGlowMat = new THREE.MeshStandardMaterial({
    name: 'mat_lava_fissure',
    color: 0xd9480f,
    emissive: 0xff5a1f,
    emissiveIntensity: 0.72,
    roughness: 0.45,
  });
  for (let i = 0; i < 6; i++) {
    const mx = -18.5 + (i % 3) * 4.5;
    const mz = -18.5 - Math.floor(i / 3) * 5.2;
    const mound = createOrganicBoulder(`Lava_Mound_${i}`, 1.45 + (i % 2) * 0.45, 0.42, ext.cooledLava, 70 + i * 7, 2);
    mound.position.set(mx, 0, mz);
    props.add(mound);
    if (i % 2 === 1) {
      const fissure = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 12), lavaGlowMat);
      fissure.rotation.x = -Math.PI * 0.5;
      fissure.position.set(mx, 0.04, mz + 1.35);
      props.add(fissure);
    }
  }
  // Steam-vent rock clusters with glowing crater mouths
  for (const [vx, vz] of [[-15.5, -22.5], [-10.0, -24.0]]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 1.32, 1.45, 11, 1, false), lib.materials.layeredBasalt);
    vent.position.set(vx, 0.72, vz);
    vent.castShadow = true;
    props.add(vent);
    const crater = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.35, 0.08, 10), lavaGlowMat);
    crater.position.set(vx, 1.44, vz);
    props.add(crater);
    const plume = new THREE.Mesh(
      new THREE.ConeGeometry(0.95, 2.8, 10),
      new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.22 }),
    );
    plume.position.set(vx, 2.75, vz);
    props.add(plume);
  }

  // Caldera Viewing Platform (+2.2 m) with stair & safety railings
  placeBox(structure, 'Caldera_Platform', -16.5, -8.5, 0, 2.2, -14.5, -8.5, lib.materials.coastalLimestone, 2.2);
  addCollisionBox(col, cols, 'floor_caldera_plat', 'Caldera Viewing Platform', -16.5, -8.5, 0, 2.2, -14.5, -8.5);
  createStairFlight('Caldera_Platform_Stair', structure, {
    originX: -12.5, originZ: -4.9, startY: 0, endY: 2.2, stepCount: 11, width: 2.2, runLength: 3.6, direction: '-z', material: lib.materials.coastalLimestone,
  });
  placeBox(structure, 'Caldera_Rail_N', -16.5, -8.5, 2.2, 3.25, -14.5, -14.3, lib.materials.agedIron, 1.6);
  placeBox(structure, 'Caldera_Rail_W', -16.5, -16.3, 2.2, 3.25, -14.5, -8.5, lib.materials.agedIron, 1.6);
  placeBox(structure, 'Caldera_Rail_E', -8.7, -8.5, 2.2, 3.25, -14.5, -8.5, lib.materials.agedIron, 1.6);

  // === EAST ASSEMBLY: SUN TEMPLE SURFACE (X 2..24, Z -36..0) ===
  placeBox(structure, 'Temple_Forecourt', 2.0, 24.0, -1.6, 0, -16.0, 0, lib.materials.wornStonePaving, 2.8);
  addCollisionBox(col, cols, 'floor_temple_entry', 'Temple Forecourt', 2.0, 24.0, -1.6, 0, -16.0, 0);

  // Grand Terrace (+2.4 m)
  placeBox(structure, 'Temple_Upper_Terrace', 2.0, 24.0, -1.6, 2.4, -36.0, -16.0, lib.materials.coastalLimestone, 2.8);
  addCollisionBox(col, cols, 'floor_temple_upper', 'Temple Upper Terrace', 2.0, 24.0, -1.6, 2.4, -36.0, -16.0);
  createStairFlight('Temple_Grand_Stair', structure, {
    originX: 11.5, originZ: -11.8, startY: 0, endY: 2.4, stepCount: 12, width: 3.8, runLength: 4.2, direction: '-z', material: lib.materials.coastalLimestone,
  });
  // Flaming obsidian ceremonial braziers flanking the grand stair & bronze temple gates
  for (const [bx, by, bz] of [
    [9.1, 0, -11.5],
    [13.9, 0, -11.5],
    [9.2, 2.4, -20.2],
    [13.8, 2.4, -20.2],
  ]) {
    const br = createBrazier(`Temple_Brazier_${bx}_${bz}`, ext.obsidianStone, lib.materials.agedIron);
    br.position.set(bx, by, bz);
    props.add(br);
  }

  // Safety parapets at exposed terrace drops
  placeBox(structure, 'Temple_Parapet_W', 2.2, 9.4, 2.4, 3.45, -16.4, -16.0, lib.materials.carvedRuinStone, 2.0);
  placeBox(structure, 'Temple_Parapet_E', 13.6, 23.8, 2.4, 3.45, -16.4, -16.0, lib.materials.carvedRuinStone, 2.0);

  // Ceremonial Hall (X 6.5..16.5, Z -34..-21)
  const hallH = 5.4;
  placeBox(structure, 'Hall_Wall_W', 6.5, 7.0, 2.4, 2.4 + hallH, -34.0, -21.0, lib.materials.carvedRuinStone, 2.6, cols, col);
  placeBox(structure, 'Hall_Wall_E', 16.0, 16.5, 2.4, 2.4 + hallH, -34.0, -21.0, lib.materials.carvedRuinStone, 2.6, cols, col);
  placeBox(structure, 'Hall_Wall_N', 6.5, 16.5, 2.4, 2.4 + hallH, -34.0, -33.5, lib.materials.carvedRuinStone, 2.6, cols, col);
  placeBox(structure, 'Hall_Wall_S1', 6.5, 9.9, 2.4, 2.4 + hallH, -21.5, -21.0, lib.materials.carvedRuinStone, 2.6, cols, col);
  placeBox(structure, 'Hall_Wall_S2', 13.1, 16.5, 2.4, 2.4 + hallH, -21.5, -21.0, lib.materials.carvedRuinStone, 2.6, cols, col);
  placeBox(structure, 'Hall_Lintel', 9.9, 13.1, 6.4, 2.4 + hallH, -21.5, -21.0, lib.materials.carvedRuinStone, 2.6);

  // Twin Bronze Ceremonial Gates
  const gateL = createHingedDoor('Temple_Gate_L', 1.56, 3.9, 0.14, 'left', lib, true);
  gateL.position.set(9.92, 2.4, -21.25);
  doors.add(gateL);
  const gateR = createHingedDoor('Temple_Gate_R', 1.56, 3.9, 0.14, 'right', lib, true);
  gateR.position.set(13.08, 2.4, -21.25);
  doors.add(gateR);
  sk.movingParts.push(
    { id: 'cld_gate_l', label: 'Temple Gate L', object: gateL, axis: 'rotY', closedValue: 0, openValue: -Math.PI * 0.48 },
    { id: 'cld_gate_r', label: 'Temple Gate R', object: gateR, axis: 'rotY', closedValue: 0, openValue: Math.PI * 0.48 },
  );

  // Classical entasis flanking columns & sculpted Sun Altar inside Ceremonial Hall
  for (const cx of [8.2, 14.8]) {
    for (const cz of [-24.0, -28.0, -31.5]) {
      const colGroup = createArchitecturalColumn(`Hall_Col_${cx}_${cz}`, 0.4, hallH - 0.05, lib.materials.coastalLimestone, 14);
      colGroup.position.set(cx, 2.4, cz);
      interiors.add(colGroup);
    }
  }
  placeBox(interiors, 'Sun_Altar_Plinth', 10.1, 12.9, 2.4, 2.72, -32.4, -30.2, lib.materials.coastalLimestone, 1.8);
  placeBox(interiors, 'Sun_Altar_Core', 10.4, 12.6, 2.72, 3.55, -32.1, -30.5, ext.obsidianStone, 1.8);
  placeBox(interiors, 'Sun_Altar_Crown', 10.25, 12.75, 3.55, 3.72, -32.25, -30.35, ext.goldMetal, 1.4);
  const sunDisc = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.1, 14, 28), ext.goldMetal);
  sunDisc.position.set(11.5, 4.5, -31.3);
  interiors.add(sunDisc);
  const sunCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), ext.goldMetal);
  sunCore.position.set(11.5, 4.5, -31.3);
  interiors.add(sunCore);

  // Carved triangular pediment crowning the bronze Ceremonial Hall entrance
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-5.3, 0);
  pedShape.lineTo(5.3, 0);
  pedShape.lineTo(0, 1.65);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 0.72, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  pedGeo.translate(0, 0, -0.36);
  const pediment = new THREE.Mesh(pedGeo, lib.materials.coastalLimestone);
  pediment.name = 'Hall_Entrance_Pediment';
  pediment.position.set(11.5, 2.4 + hallH + 0.52, -21.05);
  pediment.castShadow = true;
  roof.add(pediment);

  // Flanking Service Rooms (West & East of Hall)
  for (const [name, x0, x1] of [['Service_West', 2.4, 6.5], ['Service_East', 16.5, 20.6]] as Array<[string, number, number]>) {
    placeBox(structure, `${name}_N`, x0, x1, 2.4, 5.6, -32.0, -31.6, lib.materials.layeredBasalt, 2.2);
    placeBox(structure, `${name}_Outer`, name === 'Service_West' ? x0 : x1 - 0.4, name === 'Service_West' ? x0 + 0.4 : x1, 2.4, 5.6, -32.0, -24.0, lib.materials.layeredBasalt, 2.2);
    placeBox(roof, `${name}_Roof`, x0 - 0.2, x1 + 0.2, 5.6, 5.95, -32.2, -23.8, lib.materials.layeredBasalt, 2.2);
    const urn = createUrn(`${name}_Urn`, 0.24, 0.62, lib, false);
    urn.position.set((x0 + x1) * 0.5, 2.4, -29.8);
    interiors.add(urn);
  }

  // Ceremonial Hall roof (hideable)
  placeBox(roof, 'Hall_Roof_Slab', 6.1, 16.9, 2.4 + hallH, 2.95 + hallH, -34.4, -20.6, lib.materials.layeredBasalt, 2.6);
  const roofLantern = createLantern('Temple_Lantern', lib, true);
  roofLantern.position.set(13.6, 4.8, -20.9);
  props.add(roofLantern);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_CALDERA_BASE_WEST', -12.5, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_CALDERA_OVERLOOK', -12.5, 2.2, -13.0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_SUN_TEMPLE_ENTRY', 11.5, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_CEREMONIAL_ALTAR', 11.5, 2.4, -29.5, 0);
  }

  sk.routeWaypoints.push(
    { id: 'cl0', label: 'Temple Forecourt', x: 11.5, y: 0, z: -1.5 },
    { id: 'cl1', label: 'Terrace Stair Foot', x: 11.5, y: 0, z: -11.0 },
    { id: 'cl2', label: 'Temple Upper Terrace', x: 11.5, y: 2.4, z: -17.5 },
    { id: 'cl3', label: 'Ceremonial Hall Interior', x: 11.5, y: 2.4, z: -27.0 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => {
      if (x >= 2.0 && z <= -16.0) return 2.4;
      if (x >= 9.6 && x <= 13.4 && z < -11.8 && z > -16.0) return ((-11.8 - z) / 4.2) * 2.4;
      if (x >= -16.5 && x <= -8.5 && z <= -8.5 && z >= -14.5) return 2.2;
      return 0;
    },
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
