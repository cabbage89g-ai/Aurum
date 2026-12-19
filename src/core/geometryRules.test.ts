import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blenderToGltfCoords,
  computeStairMetrics,
  gltfToBlenderCoords,
  LOCATION_SPECS,
  verifyClearance,
  verifyFootprint,
  verifyWalkingRoute,
} from './geometryRules';

test('glTF <-> Blender coordinate mapping preserves +Y inward in Blender and round-trips', () => {
  const threshold = { x: 0, y: 0, z: 0 };
  assert.deepEqual(gltfToBlenderCoords(threshold), { x: 0, y: 0, z: 0 });

  // Stepping inward in Three.js (-Z) maps directly to +Y inward in Blender Z-up
  const inwardPoint = { x: 2.5, y: 1.7, z: -15 };
  const inBlender = gltfToBlenderCoords(inwardPoint);
  assert.deepEqual(inBlender, { x: 2.5, y: 15, z: 1.7 });
  assert.deepEqual(blenderToGltfCoords(inBlender), inwardPoint);
});

test('all three location stairways connect to landings within tolerance and keep ergonomic ratios', () => {
  for (const spec of Object.values(LOCATION_SPECS)) {
    for (const stair of spec.stairs) {
      const m = computeStairMetrics(stair);
      assert.equal(m.landingConnected, true, `${spec.id} ${stair.label} landing mismatch`);
      assert.equal(m.ergonomic, true, `${spec.id} ${stair.label} non-ergonomic rise=${m.riserHeight}, tread=${m.treadDepth}`);
    }
  }
  // Specifically verify Cliffside Ruins grand stair is 10-14 steps
  const lookoutStair = LOCATION_SPECS.ruins.stairs.find((s) => s.id === 'ruins_lookout_steps');
  assert.ok(lookoutStair);
  assert.ok(lookoutStair.stepCount >= 10 && lookoutStair.stepCount <= 14);
});

test('all defined clearances satisfy location rules (1.5m warehouse, 2.0m/1.2m market, 1.2m/2.1m ruins)', () => {
  for (const spec of Object.values(LOCATION_SPECS)) {
    for (const c of spec.clearances) {
      const res = verifyClearance(c);
      assert.equal(res.passed, true, `${spec.id} ${c.label}: ${res.summary}`);
    }
  }
});

test('verifyFootprint flags out-of-spec dimensions and accepts near matches', () => {
  assert.equal(verifyFootprint(24.4, 32.2, 24, 32).passed, true);
  assert.equal(verifyFootprint(16, 32, 24, 32).passed, false);
});

test('verifyWalkingRoute confirms unobstructed path when doors open and detects blocked doorway', () => {
  const wall = {
    id: 'door_wall',
    label: 'Cargo Gate',
    minX: -2,
    maxX: 2,
    minZ: -10.2,
    maxZ: -9.8,
    minY: 0,
    maxY: 4,
    isDoorwayOpenWhen: 'open',
  };
  const route = [
    { id: 'a', label: 'Start', x: 0, y: 0, z: 0 },
    { id: 'b', label: 'Past Gate', x: 0, y: 0, z: -15 },
  ];
  assert.equal(verifyWalkingRoute(route, [wall]).passed, true);

  const solidWall = {
    ...wall,
    isDoorwayOpenWhen: undefined,
  };
  const blocked = verifyWalkingRoute(route, [solidWall]);
  assert.equal(blocked.passed, false);
  assert.match(blocked.blockedSegment ?? '', /Cargo Gate/);
});

test('all 11 asset packs are registered and Obsidian Vault catalog defines 100 unique rooms across 10 wings', async () => {
  const { LOCATION_ORDER } = await import('./geometryRules');
  const { generateVault100RoomCatalog, VAULT_WINGS } = await import('./vaultCatalog');
  assert.equal(LOCATION_ORDER.length, 11);
  assert.equal(VAULT_WINGS.length, 10);

  const rooms = generateVault100RoomCatalog();
  assert.equal(rooms.length, 100);
  const ids = new Set(rooms.map((r) => r.roomId));
  assert.equal(ids.size, 100);
  for (const r of rooms) {
    assert.ok(r.interactionAnchors.length >= 3, `${r.roomId} missing anchors`);
    assert.ok(r.widthM > 2 && r.depthM > 4 && r.heightM > 2.5, `${r.roomId} invalid dimensions`);
  }
});
