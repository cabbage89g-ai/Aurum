export type LocationId =
  | 'warehouse'
  | 'market'
  | 'ruins'
  | 'village'
  | 'beach'
  | 'harbor'
  | 'city'
  | 'highlands'
  | 'caldera'
  | 'vault'
  | 'entities';

export type PackCategory = 'original' | 'coastal' | 'world' | 'vault' | 'entities';

export type CameraPresetId = 'overview' | 'entrance' | 'interior' | 'walk';

export type TextureResolution = 1024 | 2048;

export type EntityAnimClipName = 'idle' | 'walk' | 'jog' | 'turn' | 'interact';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB2D {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
  isDoorwayOpenWhen?: string;
}

export interface StairSpec {
  id: string;
  label: string;
  startY: number;
  endY: number;
  stepCount: number;
  runLength: number;
  width: number;
  landingY: number;
}

export interface ClearanceSpec {
  id: string;
  label: string;
  measuredWidth: number;
  minRequiredWidth: number;
  measuredHeadroom?: number;
  minRequiredHeadroom?: number;
}

export interface ConnectionEdgeSpec {
  id: string;
  label: string;
  axis: 'x' | 'z';
  position: number;
  elevation: number;
  spanMin: number;
  spanMax: number;
  isLevel: boolean;
}

export interface RouteWaypoint {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
}

export interface CameraPresetSpec {
  id: Exclude<CameraPresetId, 'walk'>;
  label: string;
  position: Vec3;
  target: Vec3;
  hideRoof: boolean;
}

export interface MovingPartSpec {
  id: string;
  label: string;
  type: 'hingeY' | 'slideZ' | 'slideX';
  closedValue: number;
  openValue: number;
}

export interface LocationSpec {
  id: LocationId;
  code: string;
  category?: PackCategory;
  title: string;
  shortTitle: string;
  filenameSlug: string;
  subtitle: string;
  targetWidthX: number;
  targetDepthZ: number;
  minWalkWidth: number;
  minHeadroom: number;
  summaryPoints: string[];
  originNote: string;
  walkSpawn: { position: Vec3; yaw: number; pitch: number };
  cameras: Record<Exclude<CameraPresetId, 'walk'>, CameraPresetSpec>;
  stairs: StairSpec[];
  clearances: ClearanceSpec[];
  edges: ConnectionEdgeSpec[];
  movingPartLabel: string;
}

export interface VerificationCheckItem {
  id: string;
  category:
    | 'Scale'
    | 'Origin'
    | 'Textures'
    | 'Hierarchy'
    | 'Clearance'
    | 'Stairs'
    | 'Route'
    | 'Collision'
    | 'Anchors'
    | 'Animation';
  label: string;
  detail: string;
  passed: boolean;
}

export interface ReimportVerificationReport {
  locationId: LocationId;
  timestamp: string;
  textureResolution: TextureResolution;
  glbByteSize: number;
  collisionByteSize: number;
  lodByteSize: number;
  meshCount: number;
  triangleCount: number;
  materialCount: number;
  embeddedTextureCount: number;
  maxTextureSize: number;
  boundsMin: Vec3;
  boundsMax: Vec3;
  measuredWidthX: number;
  measuredDepthZ: number;
  measuredHeightY: number;
  namedGroupsFound: string[];
  anchorCount?: number;
  animationClipNames?: string[];
  checks: VerificationCheckItem[];
  allPassed: boolean;
}

export interface VaultRoomVariant {
  roomId: string;
  wingCode: string;
  wingName: string;
  roomNumber: number;
  title: string;
  archetype:
    | 'hero_chamber'
    | 'corridor_turn'
    | 'stair_transition'
    | 'service_tunnel'
    | 'hidden_return'
    | 'alcove_vault'
    | 'gallery_bridge'
    | 'cistern_room'
    | 'archive_cell'
    | 'tribunal_antechamber';
  widthM: number;
  depthM: number;
  heightM: number;
  elevationM: number;
  connections: string[];
  movingMechanism: string;
  props: string[];
  interactionAnchors: string[];
}
