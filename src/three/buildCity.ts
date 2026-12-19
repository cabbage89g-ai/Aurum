import * as THREE from 'three';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createDesk,
  createGableRoofMesh,
  createHingedDoor,
  createLocationSkeleton,
  createShelfUnit,
  createStairFlight,
  createTropicalPalm,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import type { PbrMaterialLibrary } from './pbrTextures';
import {
  addCornerQuoins,
  createArchitecturalColumn,
  createCoastalShrub,
  createFramedWindow,
  createPlanterBox,
  createStreetLamp,
  createTropicalTree,
} from './organicGeometry';

/**
 * Pack 07: Aurum City — Streets, Civic Buildings & Waterfront (48 × 40 m).
 * Excludes Market Courtyard (Pack 02). Features adjoining avenue, zebra crosswalk,
 * sidewalks, service alley, evening waterfront promenade, and 6 distinct visitable modules:
 * Hotel (with upper floor), Waterfront Café, Clinic, Museum (with archive + stair),
 * Civic Hall, and Apartment Entry.
 */
export function buildCity(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('city');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, upperFloor, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Main Civic Avenue (X -3.4..3.4, Z -33..0)
  placeBox(structure, 'City_Avenue', -3.4, 3.4, -0.35, 0, -33.0, 0, ext.asphaltRoad, 3.0);
  addCollisionBox(col, cols, 'floor_avenue', 'Civic Avenue', -3.4, 3.4, -0.35, 0, -33.0, 0);

  // Zebra pedestrian crossing stripes at Z = -3.8
  for (let i = -2.4; i <= 2.4; i += 0.96) {
    placeBox(props, `Crosswalk_Stripe_${i}`, i - 0.24, i + 0.24, 0.004, 0.014, -5.2, -2.4, ext.whiteStucco, 1.0);
  }

  // Elevated Sidewalks (West & East) + Evening Waterfront Promenade (Z -40..-33)
  placeBox(structure, 'Sidewalk_West', -24, -3.4, -0.35, 0.16, -33.0, 0, ext.sidewalkConcrete, 2.4);
  placeBox(structure, 'Sidewalk_East', 3.4, 24, -0.35, 0.16, -33.0, 0, ext.sidewalkConcrete, 2.4);
  placeBox(structure, 'Waterfront_Promenade', -24, 24, -0.35, 0.16, -40.0, -33.0, lib.materials.wornStonePaving, 2.6);
  addCollisionBox(col, cols, 'floor_prom', 'Waterfront Promenade', -24, 24, -0.35, 0.16, -40.0, -33.0);
  // Waterfront promenade stone balustrade
  placeBox(structure, 'Prom_Rail_Top', -23.8, 23.8, 1.02, 1.14, -39.9, -39.58, lib.materials.coastalLimestone, 2.2);
  for (let px = -22; px <= 22; px += 4.4) {
    placeBox(structure, `Prom_Post_${px}`, px - 0.16, px + 0.16, 0.16, 1.2, -39.92, -39.56, lib.materials.coastalLimestone, 1.2);
    if (Math.abs(px % 8.8) < 0.2) {
      const lamp = createStreetLamp(`Prom_Lamp_${px}`, lib.materials.agedIron);
      lamp.position.set(px, 0.16, -39.1);
      props.add(lamp);
    }
  }
  // Avenue ornate street lamps
  for (const [lx, lz] of [[-4.1, -6.5], [4.1, -6.5], [-4.1, -24.5], [4.1, -24.5]]) {
    const lamp = createStreetLamp(`Ave_Lamp_${lx}_${lz}`, lib.materials.agedIron);
    lamp.position.set(lx, 0.16, lz);
    props.add(lamp);
  }

  // Helper to build distinct visitable ground-floor building shell with doorway on avenue face
  const buildBuilding = (
    name: string,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    height: number,
    wallMat: THREE.Material,
    roofMat: THREE.Material,
    doorSide: 'east' | 'west',
    hasUpper = false,
  ) => {
    const doorZ = (minZ + maxZ) * 0.5;
    placeBox(structure, `${name}_Wall_S`, minX, maxX, 0.16, height, maxZ - 0.3, maxZ, wallMat, 2.2, cols, col);
    placeBox(structure, `${name}_Wall_N`, minX, maxX, 0.16, height, minZ, minZ + 0.3, wallMat, 2.2, cols, col);
    if (doorSide === 'east') {
      placeBox(structure, `${name}_Wall_W`, minX, minX + 0.3, 0.16, height, minZ, maxZ, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Wall_E1`, maxX - 0.3, maxX, 0.16, height, doorZ + 1.05, maxZ, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Wall_E2`, maxX - 0.3, maxX, 0.16, height, minZ, doorZ - 1.05, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Lintel`, maxX - 0.3, maxX, 2.8, height, doorZ - 1.05, doorZ + 1.05, wallMat, 2.2);
      const d = createHingedDoor(`${name}_Door`, 2.04, 2.6, 0.09, 'left', lib, false);
      d.position.set(maxX - 0.15, 0.16, doorZ + 1.02);
      d.rotation.y = Math.PI * 0.5;
      doors.add(d);
      sk.movingParts.push({ id: `cty_${name}`, label: `${name} Door`, object: d, axis: 'rotY', closedValue: Math.PI * 0.5, openValue: 0.05 });
    } else {
      placeBox(structure, `${name}_Wall_E`, maxX - 0.3, maxX, 0.16, height, minZ, maxZ, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Wall_W1`, minX, minX + 0.3, 0.16, height, doorZ + 1.05, maxZ, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Wall_W2`, minX, minX + 0.3, 0.16, height, minZ, doorZ - 1.05, wallMat, 2.2, cols, col);
      placeBox(structure, `${name}_Lintel`, minX, minX + 0.3, 2.8, height, doorZ - 1.05, doorZ + 1.05, wallMat, 2.2);
      const d = createHingedDoor(`${name}_Door`, 2.04, 2.6, 0.09, 'left', lib, false);
      d.position.set(minX + 0.15, 0.16, doorZ - 1.02);
      d.rotation.y = -Math.PI * 0.5;
      doors.add(d);
    }

    // Add recessed framed architectural windows flanking the entrance & upper floor
    const winFaceX = doorSide === 'east' ? maxX + 0.02 : minX - 0.02;
    const winRotY = doorSide === 'east' ? Math.PI * 0.5 : -Math.PI * 0.5;
    const hasShutters = name === 'Hotel' || name === 'Waterfront_Cafe' || name === 'Apartment_Entry';
    const shutterMat = hasShutters ? ext.tealTrim : undefined;
    const spanZ = maxZ - minZ;
    if (spanZ >= 7.0) {
      for (const offset of [-spanZ * 0.31, spanZ * 0.31]) {
        const w = createFramedWindow(`${name}_Win_${offset.toFixed(1)}`, 1.25, 1.45, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, shutterMat);
        w.position.set(winFaceX, 1.75, doorZ + offset);
        w.rotation.y = winRotY;
        structure.add(w);
      }
    }

    if (hasUpper && upperFloor) {
      placeBox(upperFloor, `${name}_Upper_Floor`, minX + 0.25, maxX - 0.25, height - 0.18, height, minZ + 0.25, maxZ - 0.25, lib.materials.agedTimber, 2.2);
      placeBox(upperFloor, `${name}_Upper_W`, minX, minX + 0.3, height, height + 3.2, minZ, maxZ, wallMat, 2.2);
      placeBox(upperFloor, `${name}_Upper_E`, maxX - 0.3, maxX, height, height + 3.2, minZ, maxZ, wallMat, 2.2);
      placeBox(upperFloor, `${name}_Upper_S`, minX, maxX, height, height + 3.2, maxZ - 0.3, maxZ, wallMat, 2.2);
      placeBox(upperFloor, `${name}_Upper_N`, minX, maxX, height, height + 3.2, minZ, minZ + 0.3, wallMat, 2.2);
      // Molded cornice belt between ground & upper floors
      placeBox(upperFloor, `${name}_Cornice`, minX - 0.1, maxX + 0.1, height - 0.08, height + 0.14, minZ - 0.1, maxZ + 0.1, lib.materials.coastalLimestone, 2.0);
      // Upper floor shuttered windows overlooking avenue
      for (const wz of [doorZ - spanZ * 0.3, doorZ, doorZ + spanZ * 0.3]) {
        const uw = createFramedWindow(`${name}_Upper_Win_${wz.toFixed(1)}`, 1.25, 1.48, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
        uw.position.set(winFaceX, height + 1.65, wz);
        uw.rotation.y = winRotY;
        upperFloor.add(uw);
      }
      const r = createGableRoofMesh(`${name}_Roof`, maxX - minX + 0.2, maxZ - minZ + 0.2, 1.8, 0.5, 0.2, roofMat);
      r.position.set((minX + maxX) * 0.5, height + 3.2, (minZ + maxZ) * 0.5);
      roof.add(r);
    } else {
      const r = createGableRoofMesh(`${name}_Roof`, maxX - minX + 0.2, maxZ - minZ + 0.2, 1.8, 0.5, 0.2, roofMat);
      r.position.set((minX + maxX) * 0.5, height, (minZ + maxZ) * 0.5);
      roof.add(r);
    }
  };

  // West Side (East-facing doors onto avenue)
  // 1. Hotel (lobby + upper guest floor)
  buildBuilding('Hotel', -21, -6.5, -15.5, -3.5, 3.6, lib.materials.ochrePlaster, lib.materials.terracottaTile, 'east', true);
  const reception = createDesk('Hotel_Reception', 3.4, 1.05, 0.85, lib, true);
  reception.position.set(-14.5, 0.16, -9.5);
  interiors.add(reception);
  createStairFlight('Hotel_Upper_Stair', interiors, {
    originX: -18.5, originZ: -5.5, startY: 0.16, endY: 3.6, stepCount: 18, width: 1.5, runLength: 5.4, direction: '-z', material: lib.materials.ledgerWood,
  });

  // 2. Museum (with classical colonnade portico, archive shelves & pedestal)
  buildBuilding('Museum', -21, -6.5, -30.5, -18.5, 4.2, lib.materials.coastalLimestone, ext.copperPatina, 'east', false);
  for (const cz of [-22.4, -26.6]) {
    const colMesh = createArchitecturalColumn(`Museum_Portico_Col_${cz}`, 0.24, 3.85, lib.materials.coastalLimestone, 12);
    colMesh.position.set(-5.3, 0.16, cz);
    structure.add(colMesh);
  }
  placeBox(structure, 'Museum_Portico_Header', -6.6, -4.9, 3.88, 4.28, -27.1, -21.9, lib.materials.coastalLimestone, 2.0);
  const archive = createShelfUnit('Museum_Archive', 4.0, 2.5, 0.55, 4, lib, 'ledgers');
  archive.position.set(-18.2, 0.16, -24.5);
  archive.rotation.y = Math.PI * 0.5;
  interiors.add(archive);
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.1), lib.materials.coastalLimestone);
  pedestal.position.set(-12.2, 0.73, -24.5);
  interiors.add(pedestal);
  const relic = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.06, 48, 8), ext.goldMetal);
  relic.position.set(-12.2, 1.62, -24.5);
  interiors.add(relic);
  // Corner quoins on Hotel & Civic Hall
  for (const [qx, qz, h] of [[-6.55, -3.55, 6.8], [-6.55, -15.45, 6.8], [6.55, -14.55, 4.6], [6.55, -24.45, 4.6]]) {
    addCornerQuoins(structure, `City_Quoin_${qx}_${qz}`, qx, qz, h, lib.materials.coastalLimestone);
  }

  // East Side (West-facing doors onto avenue)
  // 3. Clinic
  buildBuilding('Clinic', 6.5, 19.5, -12.0, -3.5, 3.4, lib.materials.weatheredLimewash, ext.slateRoof, 'west', false);
  for (const [qx, qz] of [[6.5, -12.0], [19.5, -12.0], [6.5, -3.5], [19.5, -3.5]]) {
    addCornerQuoins(structure, `Clinic_Quoin_${qx}_${qz}`, qx, qz, 3.4, lib.materials.coastalLimestone);
  }
  const clinicDesk = createDesk('Clinic_Desk', 2.4, 0.9, 0.75, lib, true);
  clinicDesk.position.set(14.5, 0.16, -7.8);
  interiors.add(clinicDesk);

  // 4. Civic Hall
  buildBuilding('Civic_Hall', 6.5, 20.5, -24.5, -14.5, 4.6, lib.materials.weatheredLimewash, lib.materials.terracottaTile, 'west', false);
  const dais = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 6.2), lib.materials.ledgerWood);
  dais.position.set(17.5, 0.34, -19.5);
  interiors.add(dais);

  // 5. Waterfront Café (North-East facing promenade & avenue)
  buildBuilding('Waterfront_Cafe', 6.5, 18.5, -32.0, -26.5, 3.4, lib.materials.ochrePlaster, lib.materials.terracottaTile, 'west', false);
  for (const wx of [9.6, 15.2]) {
    const cw = createFramedWindow(`Cafe_North_Win_${wx}`, 1.6, 1.4, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
    cw.position.set(wx, 1.6, -32.02);
    cw.rotation.y = Math.PI;
    structure.add(cw);
  }
  const cafeAwning = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.08, 2.4), lib.materials.fabricIndigo);
  cafeAwning.position.set(12.5, 2.66, -33.2);
  cafeAwning.rotation.x = -0.22;
  cafeAwning.castShadow = true;
  props.add(cafeAwning);
  const valance = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.26, 0.04), lib.materials.fabricCream);
  valance.position.set(12.5, 2.28, -34.34);
  props.add(valance);
  // Structural ledger & support posts holding café awning flush
  placeBox(structure, 'Cafe_Awning_Ledger', 8.15, 16.85, 2.84, 2.98, -32.16, -31.98, lib.materials.agedTimber, 1.2);
  for (const px of [8.4, 12.5, 16.6]) {
    placeBox(structure, `Cafe_Awning_Post_${px}`, px - 0.06, px + 0.06, 0.16, 2.38, -34.36, -34.24, lib.materials.agedTimber, 1.0);
  }
  // Outdoor bistro tables & chairs beneath the waterfront café awning
  for (const tx of [10.4, 14.6]) {
    const bistroTop = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.05, 14), lib.materials.coastalLimestone);
    bistroTop.position.set(tx, 0.9, -33.2);
    bistroTop.castShadow = true;
    props.add(bistroTop);
    const bistroStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 8), lib.materials.agedIron);
    bistroStem.position.set(tx, 0.52, -33.2);
    props.add(bistroStem);
    const bistroFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.06, 10), lib.materials.agedIron);
    bistroFoot.position.set(tx, 0.19, -33.2);
    props.add(bistroFoot);
    for (const cx of [tx - 0.78, tx + 0.78]) {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 10), lib.materials.agedTimber);
      seat.position.set(cx, 0.62, -33.2);
      props.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.36), lib.materials.agedIron);
      back.position.set(cx + (cx < tx ? -0.2 : 0.2), 0.84, -33.2);
      props.add(back);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 6), lib.materials.agedIron);
      leg.position.set(cx, 0.38, -33.2);
      props.add(leg);
    }
  }

  // 6. Apartment Entry Module (far West rear edge)
  buildBuilding('Apartment_Entry', -24.0, -21.0, -15.5, -6.5, 3.6, ext.tealTrim, ext.slateRoof, 'east', false);

  // Avenue palms & coastal promenade shrubs
  for (const [tx, tz, s] of [[-4.8, -16.8, 1.4], [4.8, -13.2, 2.6], [19.8, -36.5, 3.9]]) {
    const p = createTropicalPalm(`City_Palm_${tx}_${tz}`, 5.4, lib.materials.barkRoot, ext.emeraldFoliage, s);
    p.position.set(tx, 0.16, tz);
    props.add(p);
  }
  for (const [sx, sz, r, seed] of [[-16.2, -37.2, 0.85, 2.1], [-8.5, -37.2, 0.78, 3.4], [5.8, -37.4, 0.72, 4.7], [17.5, -37.2, 0.88, 6.2]]) {
    const shrub = createCoastalShrub(`Prom_Shrub_${sx}`, r, ext.emeraldFoliage, seed);
    shrub.position.set(sx, 0.16, sz);
    props.add(shrub);
  }
  const cityShadeTree = createTropicalTree('Prom_Shade_Tree', 5.6, lib.materials.barkRoot, ext.emeraldFoliage, 22);
  cityShadeTree.position.set(-13.2, 0.16, -36.8);
  props.add(cityShadeTree);
  for (const [px, pz, col] of [[-5.6, -7.2, 0xc84b7a], [5.6, -11.2, 0xd85a38], [5.6, -22.2, 0xe0a236], [9.0, -35.8, 0xc84b7a]]) {
    const planter = createPlanterBox(`City_Planter_${px}_${pz}`, lib.materials.terracottaTile, ext.emeraldFoliage, col, 1.0);
    planter.position.set(px, 0.16, pz);
    props.add(planter);
  }

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_CITY_SOUTH_AVE', 0, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_CITY_PROMENADE_NORTH', 0, 0.16, -40, Math.PI);
    addAnchorEmpty(anchors, 'ANCHOR_HOTEL_LOBBY', -6.8, 0.16, -9.5, -Math.PI * 0.5);
    addAnchorEmpty(anchors, 'ANCHOR_MUSEUM_ENTRY', -6.8, 0.16, -24.5, -Math.PI * 0.5);
    addAnchorEmpty(anchors, 'ANCHOR_CIVIC_HALL_ENTRY', 6.8, 0.16, -19.5, Math.PI * 0.5);
  }

  sk.routeWaypoints.push(
    { id: 'c0', label: 'South Avenue', x: 0, y: 0, z: -1.5 },
    { id: 'c1', label: 'Mid Civic Avenue', x: 0, y: 0, z: -20.0 },
    { id: 'c2', label: 'Waterfront Promenade', x: 0, y: 0.16, z: -36.0 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => (Math.abs(x) <= 3.4 && z >= -33 ? 0 : 0.16),
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
