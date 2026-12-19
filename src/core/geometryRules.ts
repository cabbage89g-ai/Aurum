import type {
  AABB2D,
  ClearanceSpec,
  LocationId,
  LocationSpec,
  RouteWaypoint,
  StairSpec,
  Vec3,
} from './types';
import { REMAINING_LOCATION_SPECS } from './remainingSpecs';

/**
 * Converts a Three.js / glTF position (Y-up, -Z inward) to Blender coordinates (Z-up, +Y inward).
 * Matches Blender's default glTF 2.0 importer transform.
 */
export function gltfToBlenderCoords(v: Vec3): Vec3 {
  return {
    x: Number(v.x.toFixed(4)),
    y: Number((-v.z).toFixed(4)),
    z: Number(v.y.toFixed(4)),
  };
}

/**
 * Converts a Blender coordinate (Z-up, +Y inward) back to Three.js / glTF (Y-up, -Z inward).
 */
export function blenderToGltfCoords(v: Vec3): Vec3 {
  return {
    x: Number(v.x.toFixed(4)),
    y: Number(v.z.toFixed(4)),
    z: Number((-v.y).toFixed(4)),
  };
}

export function computeStairMetrics(spec: StairSpec) {
  const totalRise = spec.endY - spec.startY;
  const riserHeight = totalRise / spec.stepCount;
  const treadDepth = spec.runLength / spec.stepCount;
  const topY = spec.startY + riserHeight * spec.stepCount;
  const landingDelta = Math.abs(topY - spec.landingY);
  const ergonomic =
    Math.abs(riserHeight) >= 0.14 &&
    Math.abs(riserHeight) <= 0.24 &&
    treadDepth >= 0.26 &&
    treadDepth <= 0.52;
  const landingConnected = landingDelta <= 0.02;

  return {
    totalRise,
    riserHeight,
    treadDepth,
    topY,
    landingDelta,
    ergonomic,
    landingConnected,
  };
}

export function verifyClearance(c: ClearanceSpec): { passed: boolean; summary: string } {
  const widthOk = c.measuredWidth >= c.minRequiredWidth;
  const headOk =
    c.measuredHeadroom === undefined ||
    c.minRequiredHeadroom === undefined ||
    c.measuredHeadroom >= c.minRequiredHeadroom;
  const passed = widthOk && headOk;
  const headPart =
    c.measuredHeadroom !== undefined && c.minRequiredHeadroom !== undefined
      ? `, ${c.measuredHeadroom.toFixed(2)} m headroom (min ${c.minRequiredHeadroom.toFixed(1)} m)`
      : '';
  return {
    passed,
    summary: `${c.measuredWidth.toFixed(2)} m wide (min ${c.minRequiredWidth.toFixed(1)} m)${headPart}`,
  };
}

export function verifyFootprint(
  measuredWidthX: number,
  measuredDepthZ: number,
  targetWidthX: number,
  targetDepthZ: number,
  toleranceMeters = 3.5,
): { passed: boolean; deltaX: number; deltaZ: number } {
  const deltaX = Math.abs(measuredWidthX - targetWidthX);
  const deltaZ = Math.abs(measuredDepthZ - targetDepthZ);
  return {
    passed: deltaX <= toleranceMeters && deltaZ <= toleranceMeters,
    deltaX,
    deltaZ,
  };
}

export function isPointInsideCollider(
  x: number,
  y: number,
  z: number,
  collider: AABB2D,
  radius = 0.28,
  doorsOpen = false,
): boolean {
  if (doorsOpen && collider.isDoorwayOpenWhen) {
    return false;
  }
  const heightOverlap = y + 1.6 > collider.minY && y + 0.35 < collider.maxY;
  if (!heightOverlap) return false;
  return (
    x + radius > collider.minX &&
    x - radius < collider.maxX &&
    z + radius > collider.minZ &&
    z - radius < collider.maxZ
  );
}

/**
 * Checks whether a linear segment between two waypoints intersects any blocking collider
 * (sampling finely at 0.2m intervals). Assumes doors/panel can be opened during route checks.
 */
export function isSegmentClear(
  a: RouteWaypoint,
  b: RouteWaypoint,
  colliders: AABB2D[],
  doorsOpen = true,
  clearanceRadius = 0.32,
): { clear: boolean; blockedBy?: string } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dy, dz);
  const steps = Math.max(2, Math.ceil(dist / 0.2));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const pz = a.z + dz * t;
    for (const c of colliders) {
      if (isPointInsideCollider(px, py, pz, c, clearanceRadius, doorsOpen)) {
        return { clear: false, blockedBy: c.label };
      }
    }
  }
  return { clear: true };
}

export function verifyWalkingRoute(
  waypoints: RouteWaypoint[],
  colliders: AABB2D[],
  clearanceRadius = 0.32,
): { passed: boolean; segmentsChecked: number; blockedSegment?: string } {
  if (waypoints.length < 2) {
    return { passed: false, segmentsChecked: 0, blockedSegment: 'Insufficient waypoints' };
  }
  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const result = isSegmentClear(a, b, colliders, true, clearanceRadius);
    if (!result.clear) {
      return {
        passed: false,
        segmentsChecked: i + 1,
        blockedSegment: `${a.label} → ${b.label} blocked by ${result.blockedBy}`,
      };
    }
  }
  return { passed: true, segmentsChecked: waypoints.length - 1 };
}

export const LOCATION_SPECS: Record<LocationId, LocationSpec> = {
  warehouse: {
    id: 'warehouse',
    code: '01',
    title: 'Old Harbor Customs Warehouse & Loading Yard',
    shortTitle: 'Customs Warehouse',
    filenameSlug: 'aurum_harbor_customs_warehouse',
    subtitle: '24 × 32 m · Limestone, limewash, timber trusses, terracotta & dock edge',
    targetWidthX: 24,
    targetDepthZ: 32,
    minWalkWidth: 1.5,
    minHeadroom: 2.4,
    originNote: 'Origin (0,0,0) at street entrance threshold · Blender +Y inward (glTF -Z)',
    movingPartLabel: 'Gates & Doors',
    summaryPoints: [
      'Street entrance → covered inspection porch → customs office → freight hall → wide cargo gate → loading yard',
      'Separate records room with hinged door, tall ledger shelves & archive desk',
      'Upstairs inspection gallery at +3.8 m with timber stairs & landings at both ends',
      'Straight level dock connection edge at rear with bollards and no ocean terrain',
    ],
    walkSpawn: {
      position: { x: 0, y: 0, z: 3.4 },
      yaw: 0,
      pitch: -0.02,
    },
    cameras: {
      overview: {
        id: 'overview',
        label: '45° Cutaway',
        position: { x: 25, y: 23, z: 12 },
        target: { x: -1, y: 1.8, z: -15.5 },
        hideRoof: true,
      },
      entrance: {
        id: 'entrance',
        label: 'Eye-Level Entrance',
        position: { x: 0.6, y: 2.1, z: 12.2 },
        target: { x: 0, y: 3.3, z: -7 },
        hideRoof: false,
      },
      interior: {
        id: 'interior',
        label: 'Freight Hall',
        position: { x: 4.8, y: 2.15, z: -11.4 },
        target: { x: -3.8, y: 2.6, z: -20.5 },
        hideRoof: false,
      },
    },
    stairs: [
      {
        id: 'wh_stair_south',
        label: 'Gallery Stair (South End)',
        startY: 0,
        endY: 3.8,
        stepCount: 19,
        runLength: 5.5,
        width: 1.7,
        landingY: 3.8,
      },
      {
        id: 'wh_stair_north',
        label: 'Gallery Stair (North End)',
        startY: 0,
        endY: 3.8,
        stepCount: 19,
        runLength: 5.5,
        width: 1.7,
        landingY: 3.8,
      },
    ],
    clearances: [
      {
        id: 'wh_front_door',
        label: 'Street Entrance Double Door',
        measuredWidth: 3.0,
        minRequiredWidth: 1.5,
        measuredHeadroom: 3.4,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'wh_office_door',
        label: 'Customs Office → Freight Hall Arch',
        measuredWidth: 2.6,
        minRequiredWidth: 1.5,
        measuredHeadroom: 3.2,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'wh_records_door',
        label: 'Records Room Doorway',
        measuredWidth: 1.65,
        minRequiredWidth: 1.5,
        measuredHeadroom: 2.5,
        minRequiredHeadroom: 2.1,
      },
      {
        id: 'wh_cargo_corridor',
        label: 'Freight Hall Cargo Route',
        measuredWidth: 4.4,
        minRequiredWidth: 1.5,
        measuredHeadroom: 7.0,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'wh_cargo_gate',
        label: 'Wide Rear Cargo Gate',
        measuredWidth: 4.8,
        minRequiredWidth: 1.5,
        measuredHeadroom: 4.2,
        minRequiredHeadroom: 3.0,
      },
      {
        id: 'wh_gallery_walk',
        label: 'Upper Inspection Gallery',
        measuredWidth: 2.35,
        minRequiredWidth: 1.5,
        measuredHeadroom: 3.0,
        minRequiredHeadroom: 2.1,
      },
    ],
    edges: [
      {
        id: 'wh_street_edge',
        label: 'Street Entrance Threshold',
        axis: 'z',
        position: 0,
        elevation: 0,
        spanMin: -6,
        spanMax: 6,
        isLevel: true,
      },
      {
        id: 'wh_dock_edge',
        label: 'Dock Connection Edge',
        axis: 'z',
        position: -32,
        elevation: 0,
        spanMin: -12,
        spanMax: 12,
        isLevel: true,
      },
    ],
  },

  market: {
    id: 'market',
    code: '02',
    title: 'Aurum City Market Courtyard',
    shortTitle: 'Market Courtyard',
    filenameSlug: 'aurum_city_market_courtyard',
    subtitle: '36 × 30 m · Ochre plaster, limestone arcades, four shops, fountain & balcony',
    targetWidthX: 36,
    targetDepthZ: 30,
    minWalkWidth: 1.2,
    minHeadroom: 2.4,
    originNote: 'Origin (0,0,0) at main entrance threshold · Blender +Y inward (glTF -Z)',
    movingPartLabel: 'Gates & Doors',
    summaryPoints: [
      'Main plaza entrance → central octagonal fountain → side alley & rear service gate',
      'Four distinct visitable shops (grocer, tailor, tool merchant, café), each with its own back room',
      'Usable upper courtyard balcony at +3.6 m with stone staircase, landing & balustrade',
      '2.0 m+ clear courtyard routes, 1.2 m+ shop interior routes, straight level connection edges',
    ],
    walkSpawn: {
      position: { x: 0, y: 0, z: 3.2 },
      yaw: 0,
      pitch: -0.02,
    },
    cameras: {
      overview: {
        id: 'overview',
        label: '45° Cutaway',
        position: { x: 29, y: 26, z: 14 },
        target: { x: 0, y: 1.8, z: -15 },
        hideRoof: true,
      },
      entrance: {
        id: 'entrance',
        label: 'Eye-Level Entrance',
        position: { x: 0.3, y: 1.72, z: 6.2 },
        target: { x: 0, y: 2.2, z: -14 },
        hideRoof: false,
      },
      interior: {
        id: 'interior',
        label: 'Courtyard & Café',
        position: { x: -4.2, y: 1.85, z: -12.8 },
        target: { x: 11.8, y: 1.7, z: -20.5 },
        hideRoof: false,
      },
    },
    stairs: [
      {
        id: 'mkt_balcony_stair',
        label: 'Courtyard Balcony Staircase',
        startY: 0,
        endY: 3.6,
        stepCount: 18,
        runLength: 5.4,
        width: 1.8,
        landingY: 3.6,
      },
    ],
    clearances: [
      {
        id: 'mkt_main_route',
        label: 'Main Courtyard Route (around Fountain)',
        measuredWidth: 4.8,
        minRequiredWidth: 2.0,
        measuredHeadroom: 99,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_side_alley',
        label: 'East Side Alley',
        measuredWidth: 4.0,
        minRequiredWidth: 2.0,
        measuredHeadroom: 3.9,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_service_gate',
        label: 'Rear Service Gate',
        measuredWidth: 4.2,
        minRequiredWidth: 2.0,
        measuredHeadroom: 3.8,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_grocer_route',
        label: 'Grocer Interior & Back Room',
        measuredWidth: 1.85,
        minRequiredWidth: 1.2,
        measuredHeadroom: 3.2,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_tailor_route',
        label: 'Tailor Interior & Back Room',
        measuredWidth: 1.9,
        minRequiredWidth: 1.2,
        measuredHeadroom: 3.2,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_tools_route',
        label: 'Tool Merchant Interior & Back Room',
        measuredWidth: 1.8,
        minRequiredWidth: 1.2,
        measuredHeadroom: 3.2,
        minRequiredHeadroom: 2.4,
      },
      {
        id: 'mkt_cafe_route',
        label: 'Café Interior & Back Kitchen',
        measuredWidth: 1.95,
        minRequiredWidth: 1.2,
        measuredHeadroom: 3.2,
        minRequiredHeadroom: 2.4,
      },
    ],
    edges: [
      {
        id: 'mkt_main_edge',
        label: 'Main Entrance Edge',
        axis: 'z',
        position: 0,
        elevation: 0,
        spanMin: -5,
        spanMax: 5,
        isLevel: true,
      },
      {
        id: 'mkt_alley_edge',
        label: 'East Side Alley Edge',
        axis: 'x',
        position: 18,
        elevation: 0,
        spanMin: -16.8,
        spanMax: -12.0,
        isLevel: true,
      },
      {
        id: 'mkt_rear_edge',
        label: 'Rear Service Gate Edge',
        axis: 'z',
        position: -30,
        elevation: 0,
        spanMin: -4,
        spanMax: 4,
        isLevel: true,
      },
    ],
  },

  ruins: {
    id: 'ruins',
    code: '03',
    title: 'Emerald Highlands Cliffside Ruins',
    shortTitle: 'Cliffside Ruins',
    filenameSlug: 'aurum_highlands_cliffside_ruins',
    subtitle: '28 × 40 m · Layered basalt, mossy stone arch, 13-step lookout, loop ramp & secret panel',
    targetWidthX: 28,
    targetDepthZ: 40,
    minWalkWidth: 1.2,
    minHeadroom: 2.1,
    originNote: 'Origin (0,0,0) at main jungle trail entry · Blender +Y inward (glTF -Z)',
    movingPartLabel: 'Sliding Stone Panel',
    summaryPoints: [
      'Jungle trail entry → sunken courtyard → open stone arch → 13-step grand stair → upper lookout',
      'Continuous loop ramp corridor returns along the East cliff back to the sunken courtyard',
      'Side chamber with broken urns, shelves & movable sliding stone panel in a real carved groove',
      'Local layered basalt cliff support with parapets, exposed roots & two level connection edges',
    ],
    walkSpawn: {
      position: { x: 0, y: 0, z: 3.4 },
      yaw: 0,
      pitch: -0.04,
    },
    cameras: {
      overview: {
        id: 'overview',
        label: '45° Cutaway',
        position: { x: 30, y: 27, z: 14 },
        target: { x: -0.5, y: 0.8, z: -20 },
        hideRoof: true,
      },
      entrance: {
        id: 'entrance',
        label: 'Eye-Level Entrance',
        position: { x: 0.3, y: 1.72, z: 6.2 },
        target: { x: 0, y: 1.6, z: -18 },
        hideRoof: false,
      },
      interior: {
        id: 'interior',
        label: 'Side Chamber & Panel',
        position: { x: -8.3, y: 1.28, z: -11.4 },
        target: { x: -13.0, y: 0.85, z: -14.2 },
        hideRoof: false,
      },
    },
    stairs: [
      {
        id: 'ruins_entry_steps',
        label: 'Sunken Courtyard Descent',
        startY: 0,
        endY: -0.4,
        stepCount: 2,
        runLength: 0.9,
        width: 3.2,
        landingY: -0.4,
      },
      {
        id: 'ruins_lookout_steps',
        label: 'Upper Lookout Stairway (13 steps)',
        startY: -0.4,
        endY: 2.2,
        stepCount: 13,
        runLength: 5.46,
        width: 3.2,
        landingY: 2.2,
      },
    ],
    clearances: [
      {
        id: 'ruins_main_arch',
        label: 'Open Stone Archway',
        measuredWidth: 2.8,
        minRequiredWidth: 1.2,
        measuredHeadroom: 3.4,
        minRequiredHeadroom: 2.1,
      },
      {
        id: 'ruins_chamber_door',
        label: 'Side Chamber Entrance Arch',
        measuredWidth: 1.9,
        minRequiredWidth: 1.2,
        measuredHeadroom: 2.65,
        minRequiredHeadroom: 2.1,
      },
      {
        id: 'ruins_secret_panel',
        label: 'Hidden Recess Behind Sliding Panel',
        measuredWidth: 1.45,
        minRequiredWidth: 1.2,
        measuredHeadroom: 2.2,
        minRequiredHeadroom: 2.1,
      },
      {
        id: 'ruins_loop_ramp',
        label: 'East Loop Ramp Corridor',
        measuredWidth: 2.4,
        minRequiredWidth: 1.2,
        measuredHeadroom: 2.9,
        minRequiredHeadroom: 2.1,
      },
    ],
    edges: [
      {
        id: 'ruins_entry_edge',
        label: 'Main Jungle Trail Entry Edge',
        axis: 'z',
        position: 0,
        elevation: 0,
        spanMin: -3.2,
        spanMax: 3.2,
        isLevel: true,
      },
      {
        id: 'ruins_rear_edge',
        label: 'Upper Rear Trail Edge',
        axis: 'z',
        position: -40,
        elevation: 2.2,
        spanMin: -3.2,
        spanMax: 3.2,
        isLevel: true,
      },
    ],
  },
  ...REMAINING_LOCATION_SPECS,
};

export const LOCATION_ORDER: LocationId[] = [
  'warehouse',
  'market',
  'ruins',
  'village',
  'beach',
  'harbor',
  'city',
  'highlands',
  'caldera',
  'vault',
  'entities',
];
