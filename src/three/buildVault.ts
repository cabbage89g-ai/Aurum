import * as THREE from 'three';
import { VAULT_WINGS } from '../core/vaultCatalog';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createCargoCrate,
  createLantern,
  createLocationSkeleton,
  createShelfUnit,
  createStairFlight,
  createUrn,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import type { PbrMaterialLibrary } from './pbrTextures';
import { createBrazier, createVaultArchRib } from './organicGeometry';

/**
 * Pack 10: Obsidian Vault — 10-Wing Underground Room & Passage Kit (64 × 46 m).
 * Central spine corridor connects 10 visually distinct hero chambers (5 West, 4 East,
 * plus the grand Obsidian Tribunal terminating the North axis), plus a hidden return
 * service tunnel along the East flank, moving sliding vault gates in real carved pockets,
 * and clearly named Anchor empties for interaction points (no puzzle code).
 */
export function buildVault(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('vault');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, roof, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Central spine corridor floor (X -2.8..2.8, Z -36..0)
  placeBox(structure, 'Vault_Spine_Floor', -3.0, 3.0, -0.5, 0, -46, 0, ext.obsidianStone, 2.8);
  addCollisionBox(col, cols, 'floor_spine', 'Vault Spine Corridor', -3.0, 3.0, -0.5, 0, -46, 0);
  // Subtle recessed gilded floor runner channels leading toward the Tribunal dais
  const runeRunnerMat = new THREE.MeshStandardMaterial({
    name: 'mat_vault_runner',
    color: 0xd4a948,
    emissive: 0xb48428,
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.7,
  });
  for (const rx of [-1.95, 1.95]) {
    placeBox(props, `Vault_Spine_Runner_${rx}`, rx - 0.06, rx + 0.06, 0.005, 0.025, -36.0, -0.5, runeRunnerMat, 1.0);
  }
  // Hideable spine ceiling
  placeBox(roof, 'Vault_Spine_Ceiling', -3.4, 3.4, 4.2, 4.7, -46, 0, lib.materials.layeredBasalt, 2.6);

  // Build first 9 hero chambers paired along West (0..4) & East (5..8), then Obsidian Tribunal (9) at North!
  const bayZs = [-4.2, -11.4, -18.6, -25.8, -33.0];

  for (let wi = 0; wi < 9; wi++) {
    const wing = VAULT_WINGS[wi];
    const isWest = wi < 5;
    const bz = bayZs[wi % 5];
    const minX = isWest ? -14.2 : 3.0;
    const maxX = isWest ? -3.0 : 14.2;
    const z0 = bz - 3.1;
    const z1 = bz + 3.1;
    const wallH = 4.2;
    const themeMat = new THREE.MeshStandardMaterial({
      name: `mat_vault_${wing.id}`,
      color: wing.themeColor,
      roughness: 0.72,
      metalness: 0.12,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      name: `mat_vault_accent_${wing.id}`,
      color: wing.accentColor,
      roughness: 0.35,
      metalness: 0.45,
      emissive: wing.accentColor,
      emissiveIntensity: 0.16,
    });

    // Chamber floor + walls + hideable ceiling
    placeBox(structure, `Vault_${wing.code}_Floor`, minX, maxX, -0.5, 0, z0, z1, themeMat, 2.4);
    addCollisionBox(col, cols, `floor_${wing.code}`, `${wing.name} Floor`, minX, maxX, -0.5, 0, z0, z1);
    placeBox(structure, `Vault_${wing.code}_Wall_S`, minX, maxX, 0, wallH, z1 - 0.35, z1, lib.materials.layeredBasalt, 2.4);
    placeBox(structure, `Vault_${wing.code}_Wall_N`, minX, maxX, 0, wallH, z0, z0 + 0.35, lib.materials.layeredBasalt, 2.4);
    const outerX0 = isWest ? minX : maxX - 0.4;
    const outerX1 = isWest ? minX + 0.4 : maxX;
    placeBox(structure, `Vault_${wing.code}_Wall_Outer`, outerX0, outerX1, 0, wallH, z0, z1, lib.materials.layeredBasalt, 2.4, cols, col);
    // Beveled vaulted arch portal framing each wing entry + gilded keystone boss & warm sconce
    const entryX = isWest ? -3.0 : 3.0;
    const arch = createVaultArchRib(`Vault_${wing.code}_Arch`, z1 - z0, wallH, 0.56, 0.72, lib.materials.layeredBasalt);
    arch.position.set(entryX, 0, bz);
    arch.rotation.y = Math.PI * 0.5;
    structure.add(arch);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.42, 0.42), ext.goldMetal);
    keystone.position.set(entryX, wallH - 0.28, bz);
    props.add(keystone);
    const sconce = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xff9d2e, emissiveIntensity: 1.3 }),
    );
    sconce.position.set(entryX + (isWest ? 0.36 : -0.36), 2.55, z1 - 0.55);
    props.add(sconce);
    placeBox(roof, `Vault_${wing.code}_Ceiling`, minX - 0.15, maxX + 0.15, wallH, wallH + 0.45, z0 - 0.15, z1 + 0.15, lib.materials.layeredBasalt, 2.6);

    // Distinct wing centerpiece props
    const cx = (minX + maxX) * 0.5;
    if (wing.code === 'TR') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.7, 12), accentMat);
      basin.position.set(cx, 0.35, bz);
      interiors.add(basin);
    } else if (wing.code === 'TO' || wing.code === 'FV') {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 2.6), ext.emeraldFoliage);
      planter.position.set(cx, 0.33, bz);
      interiors.add(planter);
    } else if (wing.code === 'GC') {
      for (const px of [cx - 1.8, cx, cx + 1.8]) {
        const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 3.6, 6), ext.glassPane);
        prism.position.set(px, 1.8, bz);
        interiors.add(prism);
      }
    } else if (wing.code === 'AO') {
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), accentMat);
      dome.position.set(cx, 0.0, bz);
      interiors.add(dome);
    } else if (wing.code === 'CU') {
      const crate = createCargoCrate(`Vault_${wing.code}_Crate`, 1.1, 0.9, 1.0, lib);
      crate.position.set(cx, 0, bz);
      interiors.add(crate);
    } else if (wing.code === 'KG' || wing.code === 'SD') {
      const sh = createShelfUnit(`Vault_${wing.code}_Shelf`, 3.4, 2.3, 0.55, 3, lib, 'ledgers');
      sh.position.set(isWest ? minX + 1.2 : maxX - 1.2, 0, bz);
      sh.rotation.y = isWest ? Math.PI * 0.5 : -Math.PI * 0.5;
      interiors.add(sh);
    } else {
      const urn = createUrn(`Vault_${wing.code}_Urn`, 0.36, 0.9, lib, false);
      urn.position.set(cx, 0, bz);
      interiors.add(urn);
    }

    // Clue/treasure display plinth + lantern inside every chamber
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.0, 0.85), ext.obsidianStone);
    plinth.position.set(isWest ? minX + 2.4 : maxX - 2.4, 0.5, z0 + 1.4);
    interiors.add(plinth);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 1), accentMat);
    orb.position.set(isWest ? minX + 2.4 : maxX - 2.4, 1.32, z0 + 1.4);
    interiors.add(orb);

    const lamp = createLantern(`Vault_${wing.code}_Lantern`, lib, false);
    lamp.position.set(cx, 3.6, bz);
    props.add(lamp);

    // Moving sliding vault gate with clear travel slot
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 2.5), themeMat);
    gate.name = `Vault_${wing.code}_Sliding_Gate`;
    gate.position.set(entryX, 1.5, bz);
    movingParts.add(gate);
    sk.movingParts.push({
      id: `vlt_gate_${wing.code}`,
      label: `${wing.name} Gate`,
      object: gate,
      axis: 'posZ',
      closedValue: bz,
      openValue: bz - 2.35,
    });

    if (anchors) {
      addAnchorEmpty(anchors, `ANCHOR_VLT_${wing.code}_ENTRY`, entryX + (isWest ? -1.4 : 1.4), 0, bz, isWest ? Math.PI * 0.5 : -Math.PI * 0.5);
      addAnchorEmpty(anchors, `ANCHOR_VLT_${wing.code}_INSPECT`, cx, 0, bz, 0);
    }
  }

  // Hidden Return Service Tunnel along East flank (X 14.2..16.2, Z -36..-8)
  placeBox(structure, 'Vault_Service_Floor', 14.2, 16.4, -0.5, 0, -37.0, -8.0, lib.materials.cobbleYard, 2.0);
  addCollisionBox(col, cols, 'floor_service_tunnel', 'Hidden Return Service Tunnel', 14.2, 16.4, -0.5, 0, -37.0, -8.0);
  placeBox(structure, 'Vault_Service_Wall_E', 16.4, 16.8, 0, 3.2, -37.0, -8.0, lib.materials.layeredBasalt, 2.2, cols, col);
  placeBox(roof, 'Vault_Service_Ceiling', 14.2, 16.8, 3.2, 3.55, -37.0, -8.0, lib.materials.layeredBasalt, 2.2);

  // === WING 10: OBSIDIAN TRIBUNAL (Grand Hero Chamber at North: X -12..12, Z -46..-36) ===
  placeBox(structure, 'Tribunal_Floor', -12.0, 12.0, -0.5, 0, -46.0, -36.0, ext.obsidianStone, 2.6);
  addCollisionBox(col, cols, 'floor_tribunal', 'Obsidian Tribunal Floor', -12.0, 12.0, -0.5, 0, -46.0, -36.0);
  placeBox(structure, 'Tribunal_Wall_W', -12.0, -11.5, 0, 5.6, -46.0, -36.0, ext.obsidianStone, 2.6, cols, col);
  placeBox(structure, 'Tribunal_Wall_E', 11.5, 12.0, 0, 5.6, -46.0, -36.0, ext.obsidianStone, 2.6, cols, col);
  placeBox(structure, 'Tribunal_Wall_N', -12.0, 12.0, 0, 5.6, -46.0, -45.5, ext.obsidianStone, 2.6, cols, col);
  placeBox(roof, 'Tribunal_Ceiling', -12.3, 12.3, 5.6, 6.2, -46.3, -35.7, ext.obsidianStone, 2.8);

  // Grand gothic obsidian arch framing the Tribunal entrance from the spine corridor
  const tribArch = createVaultArchRib('Tribunal_Grand_Arch', 7.4, 5.6, 0.86, 0.9, ext.obsidianStone);
  tribArch.position.set(0, 0, -36.0);
  structure.add(tribArch);

  // Stepped Tribunal Dais, Floor Medallion, Ceremonial Braziers & Tapered Beveled Obelisk Monoliths
  const medallion = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.45, 8), ext.goldMetal);
  medallion.rotation.x = -Math.PI * 0.5;
  medallion.position.set(0, 0.025, -38.2);
  interiors.add(medallion);
  for (const bx of [-3.2, 3.2]) {
    const br = createBrazier(`Tribunal_Brazier_${bx}`, ext.obsidianStone, lib.materials.agedIron);
    br.position.set(bx, 0, -37.2);
    props.add(br);
  }
  placeBox(interiors, 'Tribunal_Dais', -4.2, 4.2, 0, 1.2, -45.0, -41.0, ext.obsidianStone, 2.0);
  createStairFlight('Tribunal_Dais_Stair', interiors, {
    originX: 0, originZ: -38.9, startY: 0, endY: 1.2, stepCount: 6, width: 3.4, runLength: 2.1, direction: '-z', material: ext.obsidianStone,
  });
  for (const mx of [-6.8, -3.4, 3.4, 6.8]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 1.15), ext.obsidianStone);
    base.position.set(mx, 0.18, -43.05);
    interiors.add(base);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 4.2, 4), ext.obsidianStone);
    shaft.rotation.y = Math.PI * 0.25;
    shaft.position.set(mx, 2.46, -43.05);
    shaft.castShadow = true;
    interiors.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.65, 4), ext.goldMetal);
    tip.rotation.y = Math.PI * 0.25;
    tip.position.set(mx, 4.88, -43.05);
    interiors.add(tip);
  }
  const sealRing = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.14, 14, 32), ext.goldMetal);
  sealRing.position.set(0, 3.2, -44.8);
  interiors.add(sealRing);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_VLT_SPINE_ENTRY', 0, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_VLT_OT_DAIS', 0, 1.2, -42.5, 0);
    addAnchorEmpty(anchors, 'ANCHOR_VLT_SERVICE_EXIT', 15.3, 0, -37.0, 0);
  }

  sk.routeWaypoints.push(
    { id: 'vt0', label: 'Vault Spine Entry', x: 0, y: 0, z: -1.5 },
    { id: 'vt1', label: 'Vault Mid Spine', x: 0, y: 0, z: -20.0 },
    { id: 'vt2', label: 'Tribunal Threshold', x: 0, y: 0, z: -36.5 },
    { id: 'vt3', label: 'Tribunal Dais', x: 0, y: 1.2, z: -42.5 },
  );

  return {
    ...sk,
    getGroundHeight: (x, z) => {
      if (Math.abs(x) <= 4.2 && z <= -41.0) return 1.2;
      if (Math.abs(x) <= 1.8 && z < -38.9 && z > -41.0) return ((-38.9 - z) / 2.1) * 1.2;
      return 0;
    },
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
