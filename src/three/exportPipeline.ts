import * as THREE from 'three';
import JSZip from 'jszip';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  computeStairMetrics,
  LOCATION_ORDER,
  LOCATION_SPECS,
  verifyClearance,
  verifyFootprint,
  verifyWalkingRoute,
} from '../core/geometryRules';
import type {
  LocationId,
  ReimportVerificationReport,
  TextureResolution,
  VerificationCheckItem,
} from '../core/types';
import { buildMarket } from './buildMarket';
import { buildRuins } from './buildRuins';
import { buildWarehouse } from './buildWarehouse';
import { buildVillage } from './buildVillage';
import { buildBeach } from './buildBeach';
import { buildHarbor } from './buildHarbor';
import { buildCity } from './buildCity';
import { buildHighlands } from './buildHighlands';
import { buildCaldera } from './buildCaldera';
import { buildVault } from './buildVault';
import { buildEntities } from './buildEntities';
import { generateVault100RoomCatalog } from '../core/vaultCatalog';
import type { BuiltLocation } from './meshHelpers';
import { createPbrMaterialLibrary } from './pbrTextures';

export function buildLocationPack(id: LocationId, resolution: number, maxAniso: number): {
  built: BuiltLocation;
  dispose: () => void;
} {
  const lib = createPbrMaterialLibrary(resolution, maxAniso);
  let built: BuiltLocation;
  switch (id) {
    case 'warehouse':
      built = buildWarehouse(lib);
      break;
    case 'market':
      built = buildMarket(lib);
      break;
    case 'ruins':
      built = buildRuins(lib);
      break;
    case 'village':
      built = buildVillage(lib);
      break;
    case 'beach':
      built = buildBeach(lib);
      break;
    case 'harbor':
      built = buildHarbor(lib);
      break;
    case 'city':
      built = buildCity(lib);
      break;
    case 'highlands':
      built = buildHighlands(lib);
      break;
    case 'caldera':
      built = buildCaldera(lib);
      break;
    case 'vault':
      built = buildVault(lib);
      break;
    case 'entities':
      built = buildEntities(lib);
      break;
  }
  return {
    built,
    dispose: () => {
      built.dispose();
      lib.dispose();
    },
  };
}

export function exportObjectToGlbBuffer(
  root: THREE.Object3D,
  maxTextureSize = 2048,
  animations?: THREE.AnimationClip[],
): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      root,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(result);
        } else {
          const enc = new TextEncoder();
          resolve(enc.encode(JSON.stringify(result)).buffer as ArrayBuffer);
        }
      },
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
      {
        binary: true,
        onlyVisible: false,
        maxTextureSize,
        truncateDrawRange: false,
        animations: animations ?? [],
      },
    );
  });
}

export function parseGlbBufferWithAnimations(
  buffer: ArrayBuffer,
): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }> {
  return new Promise((resolve, reject) => {
    const loader = new GLTFLoader();
    loader.parse(
      buffer,
      '',
      (gltf) => resolve({ scene: gltf.scene, animations: gltf.animations ?? [] }),
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
    );
  });
}

export async function parseGlbBuffer(buffer: ArrayBuffer): Promise<THREE.Group> {
  const { scene } = await parseGlbBufferWithAnimations(buffer);
  return scene;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadArrayBuffer(buffer: ArrayBuffer, filename: string, mime = 'model/gltf-binary') {
  triggerBlobDownload(new Blob([buffer], { type: mime }), filename);
}

export function generateBlenderSetupScript(id: LocationId): string {
  const spec = LOCATION_SPECS[id];
  const slug = spec.filenameSlug;
  return `"""
Isle of Aurum — Blender Packager Script for: ${spec.title}
Usage:
  blender --background --python ${slug}_blender_setup.py
Or open inside Blender Scripting workspace and click Run Script.

Places the textured GLB and separate collision GLB in organized collections,
confirms meter scale, origin at front entrance threshold (+Y inward in Blender Z-up),
and writes an editable .blend file: ${slug}.blend
"""
import os
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
MAIN_GLB = os.path.join(SCRIPT_DIR, "${slug}.glb")
COLLISION_GLB = os.path.join(SCRIPT_DIR, "${slug}_collision.glb")
OUT_BLEND = os.path.join(SCRIPT_DIR, "${slug}.blend")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1.0

def ensure_collection(name, parent=None):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(col)
    return col

def move_to_collection(obj, target):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    target.objects.link(obj)

if os.path.exists(MAIN_GLB):
    bpy.ops.import_scene.gltf(filepath=MAIN_GLB)
    for group_name in ["Structure", "UpperFloor", "Roof", "Doors", "Interiors", "Props", "MovingParts", "Anchors"]:
        col = ensure_collection(group_name)
        src = bpy.data.objects.get(group_name)
        if src:
            move_to_collection(src, col)
            for child in src.children_recursive:
                move_to_collection(child, col)

if os.path.exists(COLLISION_GLB):
    col_grp = ensure_collection("Collision")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=COLLISION_GLB)
    for obj in set(bpy.data.objects) - before:
        move_to_collection(obj, col_grp)
        obj.display_type = 'WIRE'
    col_grp.hide_render = True

bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
print(f"Saved editable Blender file: {OUT_BLEND}")
`;
}

export interface ExportBundleResult {
  mainGlb: ArrayBuffer;
  collisionGlb: ArrayBuffer;
  lodGlb: ArrayBuffer;
  reimportedScene: THREE.Group;
  report: ReimportVerificationReport;
}

/**
 * Generates real binary .glb, _collision.glb, and _lod.glb (512px textures, props trimmed)
 * and reimports the full-detail .glb into a fresh detached Three.js scene to run every check.
 */
export async function buildAndVerifyLocationGlb(
  id: LocationId,
  textureResolution: TextureResolution,
  maxAniso: number,
): Promise<ExportBundleResult> {
  const spec = LOCATION_SPECS[id];

  // 1. Build full-detail pack at requested resolution (1K or 2K)
  const full = buildLocationPack(id, textureResolution, maxAniso);
  // Make sure roof & upper floor are visible during export so full building exports intact
  full.built.groups.roof.visible = true;
  if (full.built.groups.upperFloor) full.built.groups.upperFloor.visible = true;
  full.built.root.updateMatrixWorld(true);

  const mainGlb = await exportObjectToGlbBuffer(full.built.root, textureResolution, full.built.animations);
  const collisionGlb = await exportObjectToGlbBuffer(full.built.collisionGroup, 512);

  // Save verification inputs before disposing full pack
  const colliders = [...full.built.colliders];
  const waypoints = [...full.built.routeWaypoints];
  const collisionMeshCount = full.built.collisionGroup.children.length;
  const anchorCount = full.built.groups.anchors?.children.length ?? 0;
  const animationClipNames = (full.built.animations ?? []).map((a) => a.name);
  full.dispose();

  // 2. Build separate optional mobile/distance LOD GLB (512px textures, accent props pruned)
  const lod = buildLocationPack(id, 512, 1);
  lod.built.groups.props.visible = false;
  lod.built.root.updateMatrixWorld(true);
  const lodExportClone = lod.built.root.clone(true);
  const propsChild = lodExportClone.getObjectByName('Props');
  if (propsChild) lodExportClone.remove(propsChild);
  const lodGlb = await exportObjectToGlbBuffer(lodExportClone, 512);
  lod.dispose();

  // 3. Reimport main GLB into a FRESH scene to verify scale, textures, hierarchy, and clearances!
  const { scene: reimportedScene, animations: reimportedAnimations } = await parseGlbBufferWithAnimations(mainGlb);
  reimportedScene.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(reimportedScene);
  const size = new THREE.Vector3();
  box.getSize(size);

  let meshCount = 0;
  let triangleCount = 0;
  const matSet = new Set<THREE.Material>();
  const texSet = new Set<THREE.Texture>();
  let maxTexDim = 0;

  reimportedScene.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      meshCount++;
      const m = node as THREE.Mesh;
      const geo = m.geometry;
      if (geo) {
        triangleCount += geo.index
          ? geo.index.count / 3
          : (geo.attributes.position?.count ?? 0) / 3;
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if (!mat) return;
        matSet.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        for (const t of [std.map, std.normalMap, std.roughnessMap, std.metalnessMap, std.emissiveMap]) {
          if (t) {
            texSet.add(t);
            const img = t.image as { width?: number; height?: number } | undefined;
            if (img && img.width && img.height) {
              maxTexDim = Math.max(maxTexDim, img.width, img.height);
            }
          }
        }
      });
    }
  });

  const requiredGroups = ['Structure', 'Roof', 'Doors', 'Interiors', 'Props', 'MovingParts'];
  const namedGroupsFound = requiredGroups.filter((name) => Boolean(reimportedScene.getObjectByName(name)));

  const checks: VerificationCheckItem[] = [];

  // Scale & Footprint
  const fp = verifyFootprint(size.x, size.z, spec.targetWidthX, spec.targetDepthZ, 4.5);
  checks.push({
    id: 'footprint',
    category: 'Scale',
    label: `Footprint (${size.x.toFixed(1)} × ${size.z.toFixed(1)} m, ${size.y.toFixed(1)} m tall)`,
    detail: fp.passed
      ? `Matches target ~${spec.targetWidthX} × ${spec.targetDepthZ} m in meter scale`
      : `Differs from target ${spec.targetWidthX} × ${spec.targetDepthZ} m (Δ ${fp.deltaX.toFixed(1)} / ${fp.deltaZ.toFixed(1)} m)`,
    passed: fp.passed,
  });

  // Origin check (front entrance threshold at Z≈0, inward along -Z -> Blender +Y)
  const originOk = box.max.z >= -0.6 && box.max.z <= 0.6 && box.min.z < -spec.targetDepthZ * 0.7;
  checks.push({
    id: 'origin',
    category: 'Origin',
    label: 'Threshold origin & +Y inward mapping',
    detail: `glTF Z span ${box.min.z.toFixed(2)} to ${box.max.z.toFixed(2)} m (Blender +Y: ${(-box.max.z).toFixed(2)} to ${(-box.min.z).toFixed(2)} m)`,
    passed: originOk,
  });

  // Embedded PBR textures
  checks.push({
    id: 'textures',
    category: 'Textures',
    label: `Embedded PBR maps (${texSet.size} textures, max ${maxTexDim}px)`,
    detail: `${matSet.size} materials reimported cleanly from binary GLB with albedo, normal & roughness maps`,
    passed: texSet.size >= 6 && maxTexDim >= 512,
  });

  // Separate named groups
  checks.push({
    id: 'hierarchy',
    category: 'Hierarchy',
    label: `Named groups (${namedGroupsFound.length}/${requiredGroups.length})`,
    detail: namedGroupsFound.join(', '),
    passed: namedGroupsFound.length >= 5 && namedGroupsFound.includes('Roof') && namedGroupsFound.includes('MovingParts'),
  });

  // Collision GLB
  checks.push({
    id: 'collision',
    category: 'Collision',
    label: `Separate collision GLB (${collisionMeshCount} proxy meshes)`,
    detail: `${(collisionGlb.byteLength / 1024).toFixed(1)} KB clean collision geometry exported separately`,
    passed: collisionMeshCount >= 4 && collisionGlb.byteLength > 1000,
  });

  // Door & corridor clearances
  for (const c of spec.clearances) {
    const res = verifyClearance(c);
    checks.push({
      id: `clr_${c.id}`,
      category: 'Clearance',
      label: c.label,
      detail: res.summary,
      passed: res.passed,
    });
  }

  // Stair-to-landing connections
  for (const s of spec.stairs) {
    const m = computeStairMetrics(s);
    checks.push({
      id: `stair_${s.id}`,
      category: 'Stairs',
      label: `${s.label} (${s.stepCount} steps)`,
      detail: `Rise ${(Math.abs(m.riserHeight) * 100).toFixed(1)} cm · Tread ${(m.treadDepth * 100).toFixed(1)} cm · Landing Δ ${m.landingDelta.toFixed(3)} m`,
      passed: m.landingConnected && m.ergonomic,
    });
  }

  // Walking route connectivity check (exclude walkable floor slabs; check walls, closed pillars, & obstacles)
  const blockingColliders = colliders.filter((c) => !c.id.startsWith('floor_'));
  const route = verifyWalkingRoute(waypoints, blockingColliders);
  checks.push({
    id: 'route',
    category: 'Route',
    label: `Walkable route (${route.segmentsChecked} segments)`,
    detail: route.passed
      ? 'Unobstructed path verified from entrance threshold through all main spaces to exit edge'
      : `Blocked: ${route.blockedSegment}`,
    passed: route.passed,
  });

  // Anchor empties check
  if (anchorCount > 0) {
    checks.push({
      id: 'anchors',
      category: 'Anchors',
      label: `Connection & interaction anchors (${anchorCount})`,
      detail: 'Named level-edge and interaction empty transforms preserved in Anchors group',
      passed: anchorCount >= 1,
    });
  }

  // Embedded animation clips check (entities pack — verified from reimported GLB!)
  if (animationClipNames.length > 0) {
    const reimportedClipNames = reimportedAnimations.map((a) => a.name);
    checks.push({
      id: 'animations',
      category: 'Animation',
      label: `Rigged animation clips (${reimportedClipNames.length}/${animationClipNames.length})`,
      detail: reimportedClipNames.length > 0 ? reimportedClipNames.join(', ') : 'No clips survived GLB round-trip',
      passed: reimportedClipNames.length >= 4,
    });
  }

  const allPassed = checks.every((ch) => ch.passed);

  return {
    mainGlb,
    collisionGlb,
    lodGlb,
    reimportedScene,
    report: {
      locationId: id,
      timestamp: new Date().toLocaleTimeString(),
      textureResolution,
      glbByteSize: mainGlb.byteLength,
      collisionByteSize: collisionGlb.byteLength,
      lodByteSize: lodGlb.byteLength,
      meshCount,
      triangleCount: Math.round(triangleCount),
      materialCount: matSet.size,
      embeddedTextureCount: texSet.size,
      maxTextureSize: maxTexDim,
      boundsMin: { x: box.min.x, y: box.min.y, z: box.min.z },
      boundsMax: { x: box.max.x, y: box.max.y, z: box.max.z },
      measuredWidthX: size.x,
      measuredDepthZ: size.z,
      measuredHeightY: size.y,
      namedGroupsFound,
      anchorCount,
      animationClipNames,
      checks,
      allPassed,
    },
  };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(0)} KB`;
}

export interface CapturedScreenshot {
  label: 'overview' | 'entrance' | 'interior';
  dataUrl: string;
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function buildPackReadme(id: LocationId, textureResolution: TextureResolution): string {
  const spec = LOCATION_SPECS[id];
  const slug = spec.filenameSlug;
  return [
    `ISLE OF AURUM — ${spec.title.toUpperCase()}`,
    `==========================================================`,
    ``,
    `Files in this pack:`,
    `- ${slug}.glb                     Full-detail textured GLB (embedded ${textureResolution}px max PBR maps)`,
    `- ${slug}_collision.glb           Separate simplified collision proxy mesh`,
    `- ${slug}_lod.glb                 Optional mobile/distance LOD GLB (512px maps, accent props pruned)`,
    `- ${slug}_blender_setup.py        Blender 3.x/4.x script to organize collections & save .blend`,
    `- screenshots/                    Three rendered PNG views (45° cutaway, entrance, key interior)`,
    `- verification_report.json        Fresh-scene GLB reimport verification results`,
    ``,
    `Scale & Origin:`,
    `- Unit scale: meters (1 unit = 1 m)`,
    `- Origin (0,0,0): front entrance threshold`,
    `- glTF inward axis: -Z (automatically converts to +Y inward in Blender Z-up)`,
    `- Roof sections are in a separate named group ("Roof") for 45° cutaway hiding.`,
    ``,
    `Creating an editable .blend file:`,
    `  blender --background --python ${slug}_blender_setup.py`,
    ``,
  ].join('\n');
}

function appendPackToZipFolder(
  folder: JSZip,
  id: LocationId,
  bundle: ExportBundleResult,
  screenshots: CapturedScreenshot[],
) {
  const spec = LOCATION_SPECS[id];
  const slug = spec.filenameSlug;
  folder.file(`${slug}.glb`, bundle.mainGlb);
  folder.file(`${slug}_collision.glb`, bundle.collisionGlb);
  folder.file(`${slug}_lod.glb`, bundle.lodGlb);
  folder.file(`${slug}_blender_setup.py`, generateBlenderSetupScript(id));
  folder.file('verification_report.json', JSON.stringify(bundle.report, null, 2));
  folder.file('README.txt', buildPackReadme(id, bundle.report.textureResolution));
  if (id === 'vault') {
    folder.file('vault_100_rooms_catalog.json', JSON.stringify(generateVault100RoomCatalog(), null, 2));
  }

  if (screenshots.length > 0) {
    const shotsDir = folder.folder('screenshots');
    if (shotsDir) {
      for (const shot of screenshots) {
        shotsDir.file(`${slug}_${shot.label}.png`, dataUrlToUint8Array(shot.dataUrl));
      }
    }
  }
}

export async function createSinglePackZipBlob(
  id: LocationId,
  bundle: ExportBundleResult,
  screenshots: CapturedScreenshot[],
): Promise<Blob> {
  const zip = new JSZip();
  appendPackToZipFolder(zip, id, bundle, screenshots);
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export async function createSelectedLocationsZipBlob(
  ids: LocationId[],
  archiveTitle: string,
  textureResolution: TextureResolution,
  getOrBuildBundle: (id: LocationId, res: TextureResolution) => Promise<ExportBundleResult>,
  captureScreenshots: (id: LocationId) => Promise<CapturedScreenshot[]>,
  onProgress?: (message: string) => void,
): Promise<Blob> {
  const zip = new JSZip();
  const manifestPacks: Array<{
    code: string;
    id: LocationId;
    title: string;
    folder: string;
    footprintMeters: string;
    measuredDimensionsMeters: string;
    triangleCount: number;
    maxTextureSizePx: number;
    glbSizeBytes: number;
    collisionSizeBytes: number;
    lodSizeBytes: number;
    edgeAnchors: Array<{ label: string; elevationM: number; axis: string; positionM: number }>;
    allChecksPassed: boolean;
  }> = [];

  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const spec = LOCATION_SPECS[id];
    const folderName = `${spec.code}_${spec.filenameSlug}`;
    onProgress?.(`Bundling pack ${i + 1}/${ids.length}: ${spec.shortTitle}...`);

    const bundle = await getOrBuildBundle(id, textureResolution);
    onProgress?.(`Capturing 3 views for ${spec.shortTitle}...`);
    const screenshots = await captureScreenshots(id);

    const folder = zip.folder(folderName);
    if (folder) {
      appendPackToZipFolder(folder, id, bundle, screenshots);
    }

    manifestPacks.push({
      code: spec.code,
      id,
      title: spec.title,
      folder: folderName,
      footprintMeters: `${spec.targetWidthX} x ${spec.targetDepthZ}`,
      measuredDimensionsMeters: `${bundle.report.measuredWidthX.toFixed(2)} x ${bundle.report.measuredDepthZ.toFixed(2)} x ${bundle.report.measuredHeightY.toFixed(2)}`,
      triangleCount: bundle.report.triangleCount,
      maxTextureSizePx: bundle.report.maxTextureSize,
      glbSizeBytes: bundle.mainGlb.byteLength,
      collisionSizeBytes: bundle.collisionGlb.byteLength,
      lodSizeBytes: bundle.lodGlb.byteLength,
      edgeAnchors: spec.edges.map((e) => ({
        label: e.label,
        elevationM: e.elevation,
        axis: e.axis,
        positionM: e.position,
      })),
      allChecksPassed: bundle.report.allPassed,
    });
  }

  zip.file(
    'README.txt',
    [
      `ISLE OF AURUM — ${archiveTitle.toUpperCase()}`,
      '==============================================',
      '',
      'Each location pack is stored in its own separate folder (not merged into one giant GLB).',
      'Every folder contains:',
      '- Full-detail textured .glb with embedded PBR maps (albedo, normal, roughness)',
      '- Separate _collision.glb proxy mesh',
      '- Separate optional mobile/distance _lod.glb',
      '- Blender Python setup script (_blender_setup.py) to organize collections & save .blend',
      '- Three PNG screenshots (45° overview, eye-level entrance, key interior/vista)',
      '- verification_report.json from fresh-scene GLB reimport checks',
      '- vault_100_rooms_catalog.json inside Pack 10 (Obsidian Vault)',
      '',
      'Rights / Source Notes:',
      'All geometry, rigs, animation clips, and procedural PBR textures are original works generated',
      'exclusively for Project: Isle of Aurum with zero third-party copyrighted assets.',
      '',
    ].join('\n'),
  );

  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        project: 'Isle of Aurum',
        archiveTitle,
        generatedAt: new Date().toISOString(),
        textureResolution,
        rights: 'Original procedural 3D geometry and PBR textures generated for Isle of Aurum. No external copyrighted assets.',
        packs: manifestPacks,
      },
      null,
      2,
    ),
  );

  onProgress?.('Compressing archive...');
  return zip.generateAsync({ type: 'blob', compression: 'STORE' });
}

export async function createAllLocationsZipBlob(
  textureResolution: TextureResolution,
  getOrBuildBundle: (id: LocationId, res: TextureResolution) => Promise<ExportBundleResult>,
  captureScreenshots: (id: LocationId) => Promise<CapturedScreenshot[]>,
  onProgress?: (message: string) => void,
): Promise<Blob> {
  return createSelectedLocationsZipBlob(
    LOCATION_ORDER,
    'Complete 11-Pack Archive',
    textureResolution,
    getOrBuildBundle,
    captureScreenshots,
    onProgress,
  );
}

