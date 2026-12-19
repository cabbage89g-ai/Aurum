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
  createMineCart,
  createNaturalRockArch,
  createOrganicBoulder,
  createRidgeTent,
  createStratifiedCliffBlock,
  createTropicalTree,
} from './organicGeometry';

/**
 * Pack 08: Emerald Highlands — Forest, Mountains & Field Camp (48 × 38 m).
 * Excludes Cliffside Ruins (Pack 03). Includes modular jungle terrace, river canyon,
 * waterfall basin, suspension footbridge with walkable deck & catenary cables,
 * expedition camp, timber-supported mine entrance with rails, and secluded fictional
 * community with original dwellings, courtyard & rainwater collection basin.
 */
export function buildHighlands(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('highlands');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, roof, doors, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Lower south bank (Z -10..0, Y 0.0)
  placeBox(structure, 'Valley_Bank_South', -24, 24, -1.6, 0, -10.5, 0, lib.materials.mossGround, 3.6);
  addCollisionBox(col, cols, 'floor_south_bank', 'South River Bank', -24, 24, -1.6, 0, -10.5, 0);

  // River gorge bed (Z -18.5..-10.5, Y -1.6) + water sheet
  placeBox(structure, 'River_Bed', -24, 24, -2.0, -1.6, -18.5, -10.5, lib.materials.layeredBasalt, 3.2);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(48, 8.0), ext.seaWater);
  river.rotation.x = -Math.PI * 0.5;
  river.position.set(0, -1.18, -14.5);
  props.add(river);

  // North upper valley terrace (Z -38..-18.5, Y 0.0)
  placeBox(structure, 'Valley_Bank_North', -24, 24, -1.6, 0, -38.0, -18.5, lib.materials.mossGround, 3.6);
  addCollisionBox(col, cols, 'floor_north_bank', 'North Highland Bank', -24, 24, -1.6, 0, -38.0, -18.5);

  // === SUSPENSION FOOTBRIDGE (X -1.3..1.3, Z -18.5..-10.5) ===
  const brSpan = 8.0;
  for (let i = 0; i < 16; i++) {
    const zPos = -10.75 - i * 0.5;
    const archY = 0.14 + Math.sin((i / 15) * Math.PI) * 0.24;
    placeBox(structure, `Bridge_Plank_${i}`, -1.15, 1.15, archY - 0.08, archY, zPos - 0.2, zPos + 0.2, lib.materials.agedTimber, 1.2);
  }
  addCollisionBox(col, cols, 'floor_bridge', 'Suspension Bridge Deck', -1.2, 1.2, -0.2, 0.4, -18.6, -10.4);
  // Twin timber pylons
  for (const px of [-1.32, 1.32]) {
    for (const pz of [-10.4, -18.6]) {
      placeBox(structure, `Bridge_Pylon_${px}_${pz}`, px - 0.14, px + 0.14, 0, 2.8, pz - 0.14, pz + 0.14, lib.materials.ledgerWood, 1.2);
    }
    placeBox(structure, `Bridge_Beam_S_${px}`, -1.46, 1.46, 2.6, 2.82, -10.55, -10.25, lib.materials.ledgerWood, 1.2);
    placeBox(structure, `Bridge_Beam_N_${px}`, -1.46, 1.46, 2.6, 2.82, -18.75, -18.45, lib.materials.ledgerWood, 1.2);

    // Catenary suspension cable + vertical hangers
    const cablePts: THREE.Vector3[] = [];
    for (let s = 0; s <= 12; s++) {
      const t = s / 12;
      const cz = -10.4 - t * brSpan;
      const cy = 1.25 + Math.pow((t - 0.5) * 2, 2) * 1.45;
      cablePts.push(new THREE.Vector3(px, cy, cz));
      if (s > 0 && s < 12) {
        const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, cy - 0.2, 6), lib.materials.agedIron);
        hanger.position.set(px, (cy + 0.2) * 0.5, cz);
        structure.add(hanger);
      }
    }
    const cable = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePts), 24, 0.04, 6, false), lib.materials.agedIron);
    structure.add(cable);
  }

  // === WATERFALL BASIN & RIDGE LOOKOUT (Far East: X 12..23, Z -36..-19) ===
  const wfBack = createStratifiedCliffBlock('Waterfall_Cliff_Back', 15.0, 23.6, 0, 6.4, -37.5, -31.5, lib.materials.layeredBasalt, lib.materials.mossyBasalt, 11);
  structure.add(wfBack);
  addCollisionBox(col, cols, 'col_wf_back', 'Waterfall Cliff Back', 15.0, 23.6, 0, 6.4, -37.5, -31.5);
  const wfMid = createStratifiedCliffBlock('Waterfall_Ledge_Mid', 15.0, 23.6, 0, 2.75, -31.5, -24.8, lib.materials.mossyBasalt, lib.materials.mossGround, 23);
  structure.add(wfMid);
  for (const [bx, bz, br, bs] of [[15.3, -27.2, 0.95, 3], [22.6, -26.4, 1.1, 7], [17.2, -24.6, 0.72, 9], [21.2, -24.4, 0.85, 13]]) {
    const rock = createOrganicBoulder(`Waterfall_Boulder_${bx}`, br, 0.75, lib.materials.layeredBasalt, bs, 2);
    rock.position.set(bx, 0, bz);
    props.add(rock);
  }
  // Flanking boulders framing the waterfall chute naturally
  for (const [bx, by, bz, br, bs] of [[16.4, 2.2, -31.0, 1.05, 19], [21.6, 2.0, -31.1, 1.12, 27], [16.9, 5.1, -31.4, 0.85, 31], [21.1, 5.0, -31.5, 0.9, 37]]) {
    const cr = createOrganicBoulder(`Waterfall_SideRock_${bx}_${by}`, br, 0.8, lib.materials.mossyBasalt, bs, 2);
    cr.position.set(bx, by, bz);
    props.add(cr);
  }
  const fallMat = new THREE.MeshStandardMaterial({
    name: 'mat_waterfall_sheet',
    color: 0x3b9ab2,
    emissive: 0x164a5c,
    emissiveIntensity: 0.25,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  // Curved waterfall spill lip arching over the cliff top edge
  const lipGeo = new THREE.CylinderGeometry(1.15, 1.15, 3.6, 12, 1, true, 0, Math.PI * 0.5);
  lipGeo.rotateZ(Math.PI * 0.5);
  const fallLip = new THREE.Mesh(lipGeo, fallMat);
  fallLip.position.set(19.0, 5.15, -31.65);
  props.add(fallLip);
  // Main cascading translucent water veil
  const fallSheet = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 5.2), fallMat);
  fallSheet.position.set(19.0, 2.65, -30.52);
  fallSheet.rotation.x = -0.14;
  props.add(fallSheet);
  // Vertical streaked whitewater foam ribbons across the cascade
  for (const [fx, fw, fop] of [[-1.15, 0.42, 0.62], [-0.35, 0.68, 0.74], [0.55, 0.48, 0.68], [1.22, 0.34, 0.55]]) {
    const streak = new THREE.Mesh(
      new THREE.PlaneGeometry(fw, 5.15),
      new THREE.MeshStandardMaterial({
        color: 0xe6f4f8,
        roughness: 0.25,
        transparent: true,
        opacity: fop,
        side: THREE.DoubleSide,
      }),
    );
    streak.position.set(19.0 + fx, 2.65, -30.46);
    streak.rotation.x = -0.14;
    props.add(streak);
  }
  const basinPool = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.16, 18), ext.poolWater);
  basinPool.position.set(19.0, 0.08, -28.0);
  props.add(basinPool);
  // Organic clustered mist & foam spray puffs at plunge base
  for (const [mx, mz, mr] of [[17.6, -29.8, 0.58], [18.5, -29.5, 0.74], [19.4, -29.4, 0.68], [20.3, -29.7, 0.54], [19.0, -29.9, 0.62]]) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(mr, 10, 8), ext.seaFoam);
    puff.scale.set(1.25, 0.42, 1.05);
    puff.position.set(mx, 0.22, mz);
    props.add(puff);
  }
  // Ridge lookout stair, terrace & timber safety railings
  placeBox(structure, 'Ridge_Lookout_Deck', -4.0, 5.0, 0, 2.8, -38.0, -32.0, lib.materials.coastalLimestone, 2.2);
  addCollisionBox(col, cols, 'floor_ridge', 'Ridge Lookout Terrace', -4.0, 5.0, 0, 2.8, -38.0, -32.0);
  for (const [rx0, rx1] of [[-3.9, -0.7], [1.7, 4.9]]) {
    placeBox(structure, `Ridge_Rail_${rx0}`, rx0, rx1, 3.65, 3.76, -32.22, -32.06, lib.materials.agedTimber, 1.4);
    placeBox(structure, `Ridge_Post_${rx0}`, rx0 + 0.08, rx0 + 0.22, 2.8, 3.8, -32.22, -32.06, lib.materials.agedTimber, 1.0);
    placeBox(structure, `Ridge_PostEnd_${rx1}`, rx1 - 0.22, rx1 - 0.08, 2.8, 3.8, -32.22, -32.06, lib.materials.agedTimber, 1.0);
  }
  createStairFlight('Ridge_Lookout_Stair', structure, {
    originX: 0.5, originZ: -27.1, startY: 0, endY: 2.8, stepCount: 14, width: 2.0, runLength: 4.9, direction: '-z', material: lib.materials.coastalLimestone,
  });

  // === EXPEDITION FIELD CAMP (West Mid: X -18..-5, Z -28..-20) ===
  // Placed in props (not roof) so ridge tents stay visible in 45° cutaway overview!
  for (const [tx, tz, tint, yaw] of [
    [-10.2, -23.0, lib.materials.fabricCream, 0.35],
    [-14.8, -22.2, lib.materials.fabricIndigo, -0.45],
  ] as Array<[number, number, THREE.Material, number]>) {
    placeBox(structure, `Tent_Floor_${tx}`, tx - 1.5, tx + 1.5, 0, 0.08, tz - 1.5, tz + 1.5, lib.materials.agedTimber, 1.4);
    const tentRopeMat = new THREE.MeshStandardMaterial({ name: 'mat_tent_guyline', color: 0x9c8256, roughness: 0.92 });
    const tent = createRidgeTent(`Camp_Tent_${tx}`, 2.4, 2.8, 1.95, tint, lib.materials.agedTimber, tentRopeMat);
    tent.position.set(tx, 0.08, tz);
    tent.rotation.y = yaw;
    props.add(tent);
  }
  const campTable = createDesk('Expedition_Field_Table', 2.2, 0.78, 0.95, lib, true);
  campTable.position.set(-7.5, 0, -25.2);
  interiors.add(campTable);
  const campCrate = createCargoCrate('Expedition_Crate', 0.95, 0.75, 0.9, lib);
  campCrate.position.set(-6.0, 0, -22.5);
  props.add(campCrate);
  const campfire = createCampfire('Expedition_Campfire', lib.materials.layeredBasalt, lib.materials.agedTimber);
  campfire.position.set(-12.2, 0, -24.8);
  props.add(campfire);

  // === TIMBER-SUPPORTED MINE ENTRANCE WITH RAILS & ORE CART (Far West: X -23..-14, Z -36..-29) ===
  const mineL = createStratifiedCliffBlock('Mine_Rock_L', -23.5, -19.8, 0, 4.6, -36.5, -30.5, lib.materials.layeredBasalt, lib.materials.mossyBasalt, 31);
  structure.add(mineL);
  addCollisionBox(col, cols, 'col_mine_l', 'Mine Cliff L', -23.5, -19.8, 0, 4.6, -36.5, -30.5);
  const mineR = createStratifiedCliffBlock('Mine_Rock_R', -16.2, -13.2, 0, 4.6, -36.5, -30.5, lib.materials.layeredBasalt, lib.materials.mossyBasalt, 41);
  structure.add(mineR);
  addCollisionBox(col, cols, 'col_mine_r', 'Mine Cliff R', -16.2, -13.2, 0, 4.6, -36.5, -30.5);
  const mineArch = createNaturalRockArch('Mine_Rock_Roof', 9.0, 6.0, 3.05, 1.85, lib.materials.layeredBasalt, 47);
  mineArch.position.set(-18.2, 0, -33.5);
  roof.add(mineArch);
  // Timber portal frames
  for (const mz of [-30.6, -32.4, -34.2]) {
    placeBox(structure, `Mine_Post_L_${mz}`, -19.75, -19.5, 0, 2.8, mz - 0.14, mz + 0.14, lib.materials.agedTimber, 1.2);
    placeBox(structure, `Mine_Post_R_${mz}`, -16.5, -16.25, 0, 2.8, mz - 0.14, mz + 0.14, lib.materials.agedTimber, 1.2);
    placeBox(structure, `Mine_Header_${mz}`, -19.8, -16.2, 2.65, 2.9, mz - 0.15, mz + 0.15, lib.materials.agedTimber, 1.2);
  }
  // Mine cart rails & resting wooden ore cart
  for (const rx of [-18.4, -17.6]) {
    placeBox(props, `Mine_Rail_${rx}`, rx - 0.04, rx + 0.04, 0, 0.08, -36.0, -28.0, lib.materials.agedIron, 1.0);
  }
  const oreCart = createMineCart('Mine_Ore_Cart', lib.materials.ledgerWood, lib.materials.agedIron, lib.materials.layeredBasalt);
  oreCart.position.set(-18.0, 0.06, -29.1);
  props.add(oreCart);
  // Hinged mine gate
  const mineGate = createHingedDoor('Mine_Timber_Gate', 2.8, 2.55, 0.08, 'left', lib, true);
  mineGate.position.set(-19.45, 0, -30.6);
  doors.add(mineGate);
  sk.movingParts.push({ id: 'hld_mine_gate', label: 'Mine Gate', object: mineGate, axis: 'rotY', closedValue: 0, openValue: Math.PI * 0.52 });

  // === SECLUDED FICTIONAL HIGHLAND COMMUNITY (East-Mid: X 6..15, Z -32..-20) ===
  // Original rounded-stone & timber dwellings with stone base plinths + rainwater collection basin
  for (const [dx, dz, rad] of [[8.5, -24.0, 2.5], [12.5, -29.0, 2.2]]) {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(rad + 0.34, rad + 0.42, 0.24, 14), lib.materials.layeredBasalt);
    plinth.position.set(dx, 0.12, dz);
    structure.add(plinth);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad + 0.22, 2.8, 14, 1, true, 0.4, Math.PI * 2 - 0.8), lib.materials.coastalLimestone);
    wall.position.set(dx, 1.4, dz);
    wall.material.side = THREE.DoubleSide;
    wall.castShadow = true;
    structure.add(wall);
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(rad + 0.58, 2.1, 14), lib.materials.terracottaTile);
    roofCone.position.set(dx, 3.85, dz);
    roofCone.castShadow = true;
    roof.add(roofCone);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), lib.materials.agedTimber);
    finial.position.set(dx, 4.92, dz);
    roof.add(finial);
  }
  // Courtyard rainwater collection basin
  const rainBasin = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.72, 16), lib.materials.layeredBasalt);
  rainBasin.position.set(11.0, 0.36, -24.5);
  props.add(rainBasin);
  const rainWater = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.06, 16), ext.poolWater);
  rainWater.position.set(11.0, 0.68, -24.5);
  props.add(rainWater);

  // Tropical foliage, gorge boulders & shrubs
  for (const [tx, tz, s] of [[-12, -5.2, 1.2], [10, -4.8, 2.3], [16, -6.5, 3.7], [-20, -24, 4.9], [4.5, -22, 6.1]]) {
    const p = createTropicalPalm(`Highland_Palm_${tx}_${tz}`, 5.8, lib.materials.barkRoot, ext.emeraldFoliage, s);
    p.position.set(tx, 0, tz);
    props.add(p);
  }
  for (const [sx, sz, r, seed] of [[-7.2, -9.2, 0.9, 1.2], [6.5, -9.4, 0.85, 2.5], [13.2, -19.2, 0.92, 3.8], [-5.2, -19.5, 0.82, 5.1], [2.8, -23.5, 0.76, 6.4]]) {
    const shrub = createCoastalShrub(`Highland_Shrub_${sx}`, r, ext.emeraldFoliage, seed);
    shrub.position.set(sx, 0, sz);
    props.add(shrub);
  }
  for (const [bx, bz, r, seed] of [[-9.5, -14.2, 1.2, 14], [8.2, -15.4, 1.05, 19], [-16.4, -13.8, 1.35, 27]]) {
    const rock = createOrganicBoulder(`River_Boulder_${bx}`, r, 0.68, lib.materials.layeredBasalt, seed, 2);
    rock.position.set(bx, -1.5, bz);
    props.add(rock);
  }
  // Lush broad-leaf rainforest canopy trees giving rich highland forest density
  for (const [tx, tz, h, seed] of [[-17.8, -4.5, 6.2, 13], [-4.8, -4.8, 5.4, 21], [13.5, -2.8, 6.0, 29], [20.2, -5.5, 5.6, 37], [-11.5, -31.8, 5.8, 43], [14.2, -35.8, 5.4, 51]]) {
    const tree = createTropicalTree(`Highland_Tree_${tx}_${tz}`, h, lib.materials.barkRoot, ext.emeraldFoliage, seed);
    tree.position.set(tx, 0, tz);
    props.add(tree);
  }
  const lantern = createLantern('Bridge_Lantern', lib, false);
  lantern.position.set(1.32, 2.95, -10.4);
  props.add(lantern);
  const barrel = createBarrel('Camp_Barrel', 0.34, 0.86, lib);
  barrel.position.set(-8.6, 0, -22.2);
  props.add(barrel);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_HIGHLANDS_TRAILHEAD', 0, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_HIGHLANDS_MINE_PORTAL', -18.0, 0, -30.5, 0);
    addAnchorEmpty(anchors, 'ANCHOR_HIGHLANDS_RIDGE_NORTH', 0.5, 2.8, -38.0, Math.PI);
  }

  sk.routeWaypoints.push(
    { id: 'hl0', label: 'South Trailhead', x: 0, y: 0, z: -1.5 },
    { id: 'hl1', label: 'Suspension Bridge Entry', x: 0, y: 0, z: -9.5 },
    { id: 'hl2', label: 'Suspension Bridge Exit', x: 0, y: 0, z: -19.5 },
    { id: 'hl3', label: 'Ridge Lookout Base', x: 0.5, y: 0, z: -26.5 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => {
      if (z <= -32.0 && x >= -4.0 && x <= 5.0) return 2.8;
      if (z < -27.1 && z > -32.0 && x >= -0.6 && x <= 1.6) {
        return Math.min(2.8, ((-27.1 - z) / 4.9) * 2.8);
      }
      if (z < -10.5 && z > -18.5 && Math.abs(x) <= 1.2) return 0.25;
      return 0;
    },
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
