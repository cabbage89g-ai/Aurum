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
  createBathtub,
  createBed,
  createCoastalShrub,
  createFramedWindow,
  createPlanterBox,
  createSofa,
  createSunLounger,
  createTropicalTree,
} from './organicGeometry';

/**
 * Pack 04: Coastal Village — Elena's Home & Village Street (42 × 36 m).
 * Origin (0,0,0) at village lane south threshold, -Z inward (Blender +Y).
 * Includes L-shaped coastal home with separate bedroom wing & bathroom,
 * real hinged basement hatch descending via stairs to a walled cellar,
 * terrace + rear pool, distinct neighbor house, lane retaining walls, planters,
 * and a small general store.
 */
export function buildVillage(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('village');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Village street lane & level connection edges (X: -2.5..3.5, Z: 0..-36)
  placeBox(structure, 'Village_Lane', -3.0, 4.0, -0.35, 0, -36, 0, lib.materials.wornStonePaving, 2.4);
  addCollisionBox(col, cols, 'floor_lane', 'Village Lane Floor', -3.0, 4.0, -0.35, 0, -36, 0);

  // West lot pad (Elena's Home & Garden: X -21..-3, Z -36..0)
  // Cut out cellar hatch shaft cleanly at X: -13.5..-12.0, Z: -18.5..-15.0!
  placeBox(structure, 'Elena_Lot_South', -21, -3, -0.35, 0, -15.0, 0, lib.materials.mossGround, 3.0);
  placeBox(structure, 'Elena_Lot_North', -21, -3, -0.35, 0, -36.0, -18.5, lib.materials.mossGround, 3.0);
  placeBox(structure, 'Elena_Lot_MidEast', -12.0, -3, -0.35, 0, -18.5, -15.0, lib.materials.mossGround, 3.0);
  placeBox(structure, 'Elena_Lot_MidWest', -21, -13.5, -0.35, 0, -18.5, -15.0, lib.materials.mossGround, 3.0);
  addCollisionBox(col, cols, 'floor_elena_lot', 'Elena Lot Floor', -21, -3, -0.35, 0, -36, 0);

  // East lot pad (Neighbor house + General Store)
  placeBox(structure, 'East_Lot_Base', 4.0, 21.0, -0.35, 0, -36, 0, lib.materials.wornStonePaving, 2.8);
  addCollisionBox(col, cols, 'floor_east_lot', 'East Lot Floor', 4.0, 21.0, -0.35, 0, -36, 0);

  // Retaining walls & low coastal garden wall along lane
  placeBox(structure, 'Lane_Wall_West_S', -3.2, -2.85, 0, 1.05, -10.0, -1.0, lib.materials.coastalLimestone, 2.0, cols, col);
  placeBox(structure, 'Lane_Wall_West_N', -3.2, -2.85, 0, 1.05, -34.5, -12.4, lib.materials.coastalLimestone, 2.0, cols, col);
  placeBox(structure, 'Lane_Wall_East', 3.85, 4.2, 0, 0.72, -16.2, -1.5, lib.materials.coastalLimestone, 2.0, cols, col);

  // Hinged garden gate into Elena's property
  const gardenGate = createHingedDoor('Elena_Garden_Gate', 1.9, 1.25, 0.08, 'left', lib, false);
  gardenGate.position.set(-3.0, 0, -10.2);
  doors.add(gardenGate);
  sk.movingParts.push({ id: 'vil_garden_gate', label: 'Garden Gate', object: gardenGate, axis: 'rotY', closedValue: -Math.PI * 0.5, openValue: 0.15 });

  // === ELENA'S L-SHAPED COASTAL HOME ===
  // Main living wing: X -15.5..-5.5, Z -21..-9.5; Bedroom wing: X -20..-11.5, Z -30..-21
  const wallH = 3.2;
  // Interior floor tiles (around cellar opening!)
  placeBox(structure, 'Elena_Floor_Living', -11.95, -5.5, 0, 0.06, -21, -9.5, lib.materials.wornStonePaving, 2.0);
  placeBox(structure, 'Elena_Floor_HallW', -15.5, -13.55, 0, 0.06, -21, -9.5, lib.materials.wornStonePaving, 2.0);
  placeBox(structure, 'Elena_Floor_FrontS', -13.55, -11.95, 0, 0.06, -15.0, -9.5, lib.materials.wornStonePaving, 2.0);
  placeBox(structure, 'Elena_Floor_BackN', -13.55, -11.95, 0, 0.06, -21, -18.5, lib.materials.wornStonePaving, 2.0);
  placeBox(structure, 'Elena_Floor_BedWing', -20.0, -11.5, 0, 0.06, -30, -21, lib.materials.agedTimber, 2.0);

  // Covered porch
  placeBox(structure, 'Elena_Porch_Floor', -10.5, -4.5, 0, 0.08, -9.5, -6.5, lib.materials.coastalLimestone, 2.0);
  for (const px of [-10.1, -7.8, -5.0]) {
    placeBox(structure, `Elena_Porch_Col_${px}`, px - 0.14, px + 0.14, 0.08, 2.8, -7.0, -6.72, ext.whiteStucco, 1.5, cols, col);
  }
  placeBox(roof, 'Elena_Porch_Roof', -10.7, -4.3, 2.8, 3.05, -9.6, -6.3, lib.materials.terracottaTile, 2.0);

  // Exterior walls — main wing
  placeBox(structure, 'Elena_Wall_East_S', -5.75, -5.5, 0, wallH, -15.0, -9.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Wall_East_N', -5.75, -5.5, 0, wallH, -21.0, -17.2, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Wall_East_Lintel', -5.75, -5.5, 2.4, wallH, -17.2, -15.0, ext.whiteStucco, 2.2);
  placeBox(structure, 'Elena_Wall_South_W', -15.5, -9.2, 0, wallH, -9.75, -9.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Wall_South_E', -7.5, -5.5, 0, wallH, -9.75, -9.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Wall_South_Lintel', -9.2, -7.5, 2.5, wallH, -9.75, -9.5, ext.whiteStucco, 2.2);
  placeBox(structure, 'Elena_Wall_West_Main', -15.5, -15.25, 0, wallH, -21.0, -9.5, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Wall_North_Main', -11.5, -5.5, 0, wallH, -21.0, -20.75, ext.whiteStucco, 2.2, cols, col);

  // Bedroom wing exterior walls (2 bedrooms + shared bathroom)
  placeBox(structure, 'Elena_Bed_W', -20.0, -19.75, 0, wallH, -30, -21, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Bed_N', -20.0, -11.5, 0, wallH, -30, -29.75, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Bed_E', -11.75, -11.5, 0, wallH, -30, -21, ext.whiteStucco, 2.2, cols, col);
  placeBox(structure, 'Elena_Bed_S', -20.0, -15.5, 0, wallH, -21.25, -21, ext.whiteStucco, 2.2, cols, col);

  // Interior partition walls: lobby divider, bedroom dividers, shared bathroom
  placeBox(interiors, 'Elena_Lobby_Div', -10.8, -10.6, 0, wallH - 0.1, -13.0, -9.75, lib.materials.plasterInterior, 2.0, cols, col);
  placeBox(interiors, 'Elena_Bed1_Div', -19.75, -15.0, 0, wallH - 0.1, -25.6, -25.4, lib.materials.plasterInterior, 2.0, cols, col);
  placeBox(interiors, 'Elena_Bath_Div', -15.2, -15.0, 0, wallH - 0.1, -29.75, -26.8, lib.materials.plasterInterior, 2.0, cols, col);
  placeBox(interiors, 'Elena_Bath_Div2', -15.2, -11.75, 0, wallH - 0.1, -24.5, -24.3, lib.materials.plasterInterior, 2.0, cols, col);

  // Front door + terrace door + bedroom door
  const frontDoor = createHingedDoor('Elena_Front_Door', 1.65, 2.45, 0.08, 'left', lib, false);
  frontDoor.position.set(-9.18, 0.06, -9.6);
  doors.add(frontDoor);
  sk.movingParts.push({ id: 'vil_front_door', label: 'Elena Front Door', object: frontDoor, axis: 'rotY', closedValue: 0, openValue: -Math.PI * 0.48 });

  const terraceDoor = createHingedDoor('Elena_Terrace_Door', 2.1, 2.35, 0.08, 'right', lib, false);
  terraceDoor.position.set(-5.6, 0.06, -17.15);
  terraceDoor.rotation.y = Math.PI * 0.5;
  doors.add(terraceDoor);

  // === REAL BASEMENT HATCH, STAIR & WALLED CELLAR (X -13.55..-11.95, Z -18.5..-15.0) ===
  const cellarY = -2.4;
  placeBox(structure, 'Cellar_Floor', -16.5, -10.5, cellarY - 0.3, cellarY, -20.5, -14.0, lib.materials.coastalLimestone, 2.0);
  addCollisionBox(col, cols, 'floor_cellar', 'Underground Cellar Floor', -16.5, -10.5, cellarY - 0.3, cellarY, -20.5, -14.0);
  placeBox(structure, 'Cellar_Wall_W', -16.5, -16.25, cellarY, 0, -20.5, -14.0, lib.materials.coastalLimestone, 2.0);
  placeBox(structure, 'Cellar_Wall_E', -10.75, -10.5, cellarY, 0, -20.5, -14.0, lib.materials.coastalLimestone, 2.0);
  placeBox(structure, 'Cellar_Wall_N', -16.5, -10.5, cellarY, 0, -20.5, -20.25, lib.materials.coastalLimestone, 2.0);
  placeBox(structure, 'Cellar_Wall_S', -16.5, -10.5, cellarY, 0, -14.25, -14.0, lib.materials.coastalLimestone, 2.0);
  // Real curb frame around basement hatch opening
  placeBox(structure, 'Hatch_Curb_W', -13.68, -13.52, 0, 0.16, -18.55, -14.95, lib.materials.agedTimber, 1.2);
  placeBox(structure, 'Hatch_Curb_E', -11.98, -11.82, 0, 0.16, -18.55, -14.95, lib.materials.agedTimber, 1.2);
  placeBox(structure, 'Hatch_Curb_N', -13.68, -11.82, 0, 0.16, -18.62, -18.46, lib.materials.agedTimber, 1.2);

  // Hinged cellar hatch (pivots open cleanly along West edge!)
  const hatchPivot = new THREE.Group();
  hatchPivot.name = 'Elena_Cellar_Hatch';
  hatchPivot.position.set(-13.55, 0.16, -16.75);
  const hatchPanel = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 3.5), lib.materials.agedTimber);
  hatchPanel.position.set(0.78, 0.04, 0);
  hatchPanel.castShadow = true;
  hatchPivot.add(hatchPanel);
  const hatchHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.24), lib.materials.agedIron);
  hatchHandle.position.set(1.38, 0.1, 0);
  hatchPivot.add(hatchHandle);
  movingParts.add(hatchPivot);
  sk.movingParts.push({ id: 'vil_cellar_hatch', label: 'Cellar Hatch', object: hatchPivot, axis: 'rotZ', closedValue: 0, openValue: Math.PI * 0.48 });

  createStairFlight('Elena_Cellar_Stair', interiors, {
    originX: -12.75,
    originZ: -15.05,
    startY: 0,
    endY: cellarY,
    stepCount: 12,
    width: 1.2,
    runLength: 3.4,
    direction: '-z',
    material: lib.materials.agedTimber,
    stringerMaterial: lib.materials.ledgerWood,
  });

  // Cellar storage shelves & barrels
  const cellarShelf = createShelfUnit('Cellar_Shelves', 2.4, 1.9, 0.5, 4, lib, 'jars');
  cellarShelf.position.set(-15.5, cellarY, -19.2);
  props.add(cellarShelf);
  const cBarrel = createBarrel('Cellar_Barrel_1', 0.36, 0.88, lib);
  cBarrel.position.set(-11.4, cellarY, -19.5);
  props.add(cBarrel);

  // Living room, kitchen/dining, bedroom & bathroom realistic composite furniture
  const rug = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.025, 2.5), lib.materials.fabricCream);
  rug.position.set(-7.6, 0.07, -14.2);
  rug.receiveShadow = true;
  interiors.add(rug);
  const rugBorder = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.03, 2.1), lib.materials.fabricTerracotta);
  rugBorder.position.set(-7.6, 0.072, -14.2);
  interiors.add(rugBorder);
  const sofa = createSofa('Living_Sofa', lib.materials.fabricIndigo, lib.materials.fabricTerracotta, lib.materials.ledgerWood);
  sofa.position.set(-7.6, 0.06, -13.2);
  interiors.add(sofa);
  const coffeeTbl = createDesk('Living_Coffee_Table', 1.2, 0.48, 0.7, lib, false);
  coffeeTbl.position.set(-7.6, 0.06, -14.7);
  interiors.add(coffeeTbl);
  const island = createDesk('Kitchen_Island', 2.4, 0.92, 1.0, lib, false);
  island.position.set(-8.0, 0.06, -19.0);
  interiors.add(island);
  const kitchenCounter = createShelfUnit('Kitchen_Storage', 3.0, 2.0, 0.55, 3, lib, 'jars');
  kitchenCounter.position.set(-8.0, 0.06, -20.4);
  interiors.add(kitchenCounter);

  // Bedrooms + shared bathroom fixtures
  for (const [bi, bz] of [[-23.4, 0], [-27.8, 1]].map(([z, i]) => [i, z])) {
    const bed = createBed(
      `Elena_Bed_${bi + 1}`,
      lib.materials.ledgerWood,
      lib.materials.fabricCream,
      bi === 0 ? lib.materials.fabricIndigo : lib.materials.fabricTerracotta,
    );
    bed.position.set(-18.2, 0.06, bz);
    bed.rotation.y = Math.PI * 0.5;
    interiors.add(bed);
  }
  const tub = createBathtub('Bathroom_Tub', ext.whiteStucco, ext.poolWater, lib.materials.brass);
  tub.position.set(-12.5, 0.06, -28.6);
  interiors.add(tub);
  const vanity = createDesk('Bathroom_Vanity', 1.1, 0.85, 0.52, lib, false);
  vanity.position.set(-12.6, 0.06, -25.4);
  interiors.add(vanity);

  // Rear terrace & coastal pool
  placeBox(structure, 'Elena_Terrace', -11.5, -3.5, 0, 0.08, -29.0, -21.0, lib.materials.wornStonePaving, 2.2);
  placeBox(structure, 'Elena_Pool_Rim_N', -10.5, -4.4, 0, 0.22, -28.6, -28.2, lib.materials.coastalLimestone, 1.8);
  placeBox(structure, 'Elena_Pool_Rim_S', -10.5, -4.4, 0, 0.22, -23.0, -22.6, lib.materials.coastalLimestone, 1.8);
  placeBox(structure, 'Elena_Pool_Rim_W', -10.5, -10.1, 0, 0.22, -28.6, -22.6, lib.materials.coastalLimestone, 1.8);
  placeBox(structure, 'Elena_Pool_Rim_E', -4.8, -4.4, 0, 0.22, -28.6, -22.6, lib.materials.coastalLimestone, 1.8);
  const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.2), ext.poolWater);
  poolWater.rotation.x = -Math.PI * 0.5;
  poolWater.position.set(-7.45, 0.14, -25.6);
  props.add(poolWater);
  // Stainless pool entry rails + 2 poolside coastal sun loungers
  for (const lx of [-8.0, -7.2]) {
    const railCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(lx, 0.18, -22.9),
      new THREE.Vector3(lx, 0.85, -22.9),
      new THREE.Vector3(lx, 0.85, -23.35),
      new THREE.Vector3(lx, 0.14, -23.35),
    ]);
    props.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 12, 0.025, 6, false), lib.materials.brass));
  }
  for (const [lx, lz] of [[-10.8, -24.4], [-10.8, -26.8]]) {
    const lounger = createSunLounger(`Pool_Lounger_${lz}`, lib.materials.agedTimber, lib.materials.fabricCream, lib.materials.fabricIndigo);
    lounger.position.set(lx, 0.08, lz);
    lounger.rotation.y = Math.PI * 0.5;
    props.add(lounger);
  }
  // Limestone corner quoins on Elena's home & Neighbor house for authentic masonry corners
  for (const [qx, qz] of [[-5.55, -9.55], [-5.55, -20.95], [-15.45, -9.55], [-19.95, -29.95], [6.55, -4.55], [18.45, -4.55]]) {
    addCornerQuoins(structure, `Quoin_${qx}_${qz}`, qx, qz, wallH, lib.materials.coastalLimestone);
  }

  // Hideable roofs for Elena's L-shaped home
  const elenaRoofMain = createGableRoofMesh('Elena_Roof_Main', 10.2, 11.8, 2.1, 0.55, 0.22, lib.materials.terracottaTile);
  elenaRoofMain.position.set(-10.5, wallH, -15.25);
  roof.add(elenaRoofMain);
  const elenaRoofBed = createGableRoofMesh('Elena_Roof_BedWing', 8.8, 9.4, 1.9, 0.5, 0.22, lib.materials.terracottaTile);
  elenaRoofBed.position.set(-15.75, wallH, -25.5);
  roof.add(elenaRoofBed);

  // === DISTINCT NEIGHBOR HOUSE (East South: X 6.5..18.5, Z -14.5..-4.5) ===
  placeBox(structure, 'Neighbor_Body_S', 6.5, 18.5, 0, 3.2, -4.8, -4.5, lib.materials.ochrePlaster, 2.2, cols, col);
  placeBox(structure, 'Neighbor_Body_N', 6.5, 18.5, 0, 3.2, -14.5, -14.2, lib.materials.ochrePlaster, 2.2, cols, col);
  placeBox(structure, 'Neighbor_Body_E', 18.2, 18.5, 0, 3.2, -14.5, -4.5, lib.materials.ochrePlaster, 2.2, cols, col);
  placeBox(structure, 'Neighbor_Body_W1', 6.5, 6.8, 0, 3.2, -8.5, -4.5, lib.materials.ochrePlaster, 2.2, cols, col);
  placeBox(structure, 'Neighbor_Body_W2', 6.5, 6.8, 0, 3.2, -14.5, -10.5, lib.materials.ochrePlaster, 2.2, cols, col);
  placeBox(structure, 'Neighbor_Body_Lintel', 6.5, 6.8, 2.4, 3.2, -10.5, -8.5, lib.materials.ochrePlaster, 2.2);
  const nRoof = createGableRoofMesh('Neighbor_Roof', 12.2, 10.2, 2.2, 0.55, 0.22, ext.slateRoof);
  nRoof.position.set(12.5, 3.2, -9.5);
  roof.add(nRoof);
  const nDoor = createHingedDoor('Neighbor_Door', 1.5, 2.35, 0.08, 'left', lib, false);
  nDoor.position.set(6.65, 0, -10.45);
  nDoor.rotation.y = Math.PI * 0.5;
  doors.add(nDoor);
  const nTable = createDesk('Neighbor_Table', 2.0, 0.78, 1.0, lib, true);
  nTable.position.set(13.0, 0, -9.5);
  interiors.add(nTable);

  // === SMALL VILLAGE GENERAL STORE (East North: X 6.5..18.5, Z -31.5..-20.0) ===
  placeBox(structure, 'Store_Wall_S', 6.5, 18.5, 0, 3.5, -20.3, -20.0, lib.materials.weatheredLimewash, 2.2, cols, col);
  placeBox(structure, 'Store_Wall_N', 6.5, 18.5, 0, 3.5, -31.5, -31.2, lib.materials.weatheredLimewash, 2.2, cols, col);
  placeBox(structure, 'Store_Wall_E', 18.2, 18.5, 0, 3.5, -31.5, -20.0, lib.materials.weatheredLimewash, 2.2, cols, col);
  placeBox(structure, 'Store_Wall_W1', 6.5, 6.8, 0, 3.5, -24.5, -20.0, lib.materials.weatheredLimewash, 2.2, cols, col);
  placeBox(structure, 'Store_Wall_W2', 6.5, 6.8, 0, 3.5, -31.5, -26.7, lib.materials.weatheredLimewash, 2.2, cols, col);
  placeBox(structure, 'Store_Wall_Lintel', 6.5, 6.8, 2.6, 3.5, -26.7, -24.5, lib.materials.weatheredLimewash, 2.2);
  const storeAwning = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 6.2), lib.materials.fabricTerracotta);
  storeAwning.name = 'Store_Awning_Canopy';
  storeAwning.position.set(5.55, 2.6, -25.6);
  storeAwning.rotation.z = 0.24;
  storeAwning.castShadow = true;
  props.add(storeAwning);
  // Wall ledger beam & angled timber brackets supporting store awning flush to Store_Wall_W
  placeBox(props, 'Store_Awning_Ledger', 6.38, 6.52, 2.74, 2.9, -28.7, -22.5, lib.materials.agedTimber, 1.4);
  for (const bz of [-28.2, -25.6, -23.0]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.1), lib.materials.agedTimber);
    brace.name = `Store_Awning_Bracket_${bz}`;
    brace.position.set(5.72, 2.38, bz);
    brace.rotation.z = 0.46;
    brace.castShadow = true;
    props.add(brace);
    placeBox(props, `Store_Awning_Post_${bz}`, 6.38, 6.5, 1.98, 2.78, bz - 0.05, bz + 0.05, lib.materials.agedTimber, 1.0);
  }
  const storeRoof = createGableRoofMesh('Store_Roof', 12.2, 11.7, 2.1, 0.55, 0.22, lib.materials.terracottaTile);
  storeRoof.position.set(12.5, 3.5, -25.75);
  roof.add(storeRoof);
  const storeCounter = createDesk('Store_Counter', 3.4, 0.94, 0.8, lib, true);
  storeCounter.position.set(14.5, 0, -25.6);
  storeCounter.rotation.y = -Math.PI * 0.5;
  interiors.add(storeCounter);
  const storeShelf = createShelfUnit('Store_Shelves', 4.6, 2.3, 0.55, 4, lib, 'jars');
  storeShelf.position.set(12.5, 0, -30.7);
  interiors.add(storeShelf);
  const storeCrate = createCargoCrate('Store_Crate', 0.9, 0.72, 0.9, lib);
  storeCrate.position.set(5.3, 0, -21.8);
  props.add(storeCrate);

  // Planters, framed shuttered windows, coastal shrubs, lanterns & tropical palms
  const elenaWinS1 = createFramedWindow('Elena_Win_S1', 1.4, 1.15, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
  elenaWinS1.position.set(-12.6, 1.55, -9.48);
  props.add(elenaWinS1);
  const elenaWinE1 = createFramedWindow('Elena_Win_E1', 1.35, 1.15, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
  elenaWinE1.position.set(-5.48, 1.55, -12.3);
  elenaWinE1.rotation.y = Math.PI * 0.5;
  props.add(elenaWinE1);
  const elenaWinBed = createFramedWindow('Elena_Win_Bed', 1.2, 1.05, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
  elenaWinBed.position.set(-11.48, 1.6, -26.2);
  elenaWinBed.rotation.y = Math.PI * 0.5;
  props.add(elenaWinBed);
  const neighborWinS = createFramedWindow('Neighbor_Win_S', 1.3, 1.1, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone, ext.tealTrim);
  neighborWinS.position.set(12.2, 1.6, -4.48);
  props.add(neighborWinS);
  const storeWinW = createFramedWindow('Store_Win_W', 1.5, 1.2, lib.materials.agedTimber, ext.glassPane, lib.materials.coastalLimestone);
  storeWinW.position.set(6.48, 1.55, -22.2);
  storeWinW.rotation.y = -Math.PI * 0.5;
  props.add(storeWinW);

  // Coastal garden shrubs grounding lane walls & pool edges
  for (const [sx, sz, sr, sd] of [
    [-4.2, -5.0, 0.85, 2],
    [-4.5, -14.8, 0.72, 5],
    [-11.8, -32.2, 0.95, 8],
    [-16.2, -32.5, 0.82, 11],
    [5.2, -5.8, 0.78, 14],
    [5.2, -32.6, 0.88, 17],
  ]) {
    const shrub = createCoastalShrub(`Village_Shrub_${sx}_${sz}`, sr, ext.emeraldFoliage, sd);
    shrub.position.set(sx, 0, sz);
    props.add(shrub);
  }

  for (const [tx, tz, s] of [
    [-16.8, -6.2, 1],
    [-4.2, -31.8, 2.4],
    [5.6, -16.8, 3.7],
    [16.8, -17.5, 5.1],
  ]) {
    const palm = createTropicalPalm(`Village_Palm_${tx}_${tz}`, 5.2, lib.materials.barkRoot, ext.emeraldFoliage, s);
    palm.position.set(tx, 0, tz);
    props.add(palm);
  }
  // Broad-leaf garden shade tree & blooming terracotta coastal planters
  const shadeTree = createTropicalTree('Village_Garden_Tree', 5.8, lib.materials.barkRoot, ext.emeraldFoliage, 9);
  shadeTree.position.set(-16.8, 0, -32.6);
  props.add(shadeTree);
  for (const [px, pz, color] of [
    [-9.8, -6.7, 0xc84b7a],
    [-5.3, -6.7, 0xd85a38],
    [6.1, -24.1, 0xc84b7a],
    [6.1, -27.2, 0xe0a236],
  ]) {
    const planter = createPlanterBox(`Village_Planter_${px}_${pz}`, lib.materials.terracottaTile, ext.emeraldFoliage, color, 1.05);
    planter.position.set(px, 0, pz);
    props.add(planter);
  }
  const lantern = createLantern('Porch_Lantern', lib, true);
  lantern.position.set(-7.1, 2.2, -9.52);
  props.add(lantern);

  // Named level connection anchors
  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_VILLAGE_LANE_SOUTH', 0.5, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_VILLAGE_LANE_NORTH', 0.5, 0, -36, Math.PI);
    addAnchorEmpty(anchors, 'ANCHOR_ELENA_FRONT_DOOR', -8.35, 0.06, -9.6, 0);
    addAnchorEmpty(anchors, 'ANCHOR_ELENA_CELLAR_HATCH', -12.75, 0.06, -15.0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_GENERAL_STORE_ENTRY', 6.65, 0, -25.6, -Math.PI * 0.5);
  }

  sk.routeWaypoints.push(
    { id: 'v0', label: 'Village Lane South', x: 0.5, y: 0, z: -0.5 },
    { id: 'v1', label: 'Garden Gate Approach', x: 0.5, y: 0, z: -11.2 },
    { id: 'v2', label: 'Village Lane North', x: 0.5, y: 0, z: -34.5 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => {
      if (x > -13.55 && x < -11.95 && z < -15.0 && z > -18.5) {
        return Math.max(cellarY, ((z + 15.0) / -3.4) * cellarY);
      }
      if (x > -16.5 && x < -10.5 && z < -14.0 && z > -20.5 && z < -18.4) {
        return cellarY;
      }
      return 0;
    },
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
