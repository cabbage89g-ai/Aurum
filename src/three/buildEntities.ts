import * as THREE from 'three';
import { createExtendedMaterials } from './extendedMaterials';
import {
  addAnchorEmpty,
  addCollisionBox,
  createCargoCrate,
  createLantern,
  createLocationSkeleton,
  createRopeCoil,
  disposeObjectTree,
  placeBox,
  type BuiltLocation,
} from './meshHelpers';
import { createBoatHullShape } from './organicGeometry';
import type { PbrMaterialLibrary } from './pbrTextures';

interface CharacterSpec {
  name: string;
  x: number;
  z: number;
  height: number;
  shoulderW: number;
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  hairStyle: 'short' | 'ponytail' | 'hat' | 'bun';
  hasPack?: boolean;
}

/**
 * Builds an articulated adult human character with tapered LatheGeometry torso,
 * shoulder caps, belt, rounded head/ears/nose/eyes, sculpted boots, and optional backpack.
 * Node names match quaternion AnimationClip targets exactly.
 */
function buildArticulatedCharacter(spec: CharacterSpec): THREE.Group {
  const root = new THREE.Group();
  root.name = `CHAR_${spec.name}`;
  root.position.set(spec.x, 0, spec.z);

  const skinMat = new THREE.MeshStandardMaterial({ name: `mat_skin_${spec.name}`, color: spec.skin, roughness: 0.68 });
  const shirtMat = new THREE.MeshStandardMaterial({ name: `mat_shirt_${spec.name}`, color: spec.shirt, roughness: 0.82 });
  const pantsMat = new THREE.MeshStandardMaterial({ name: `mat_pants_${spec.name}`, color: spec.pants, roughness: 0.86 });
  const hairMat = new THREE.MeshStandardMaterial({ name: `mat_hair_${spec.name}`, color: spec.hair, roughness: 0.76 });
  const leatherMat = new THREE.MeshStandardMaterial({ name: `mat_leather_${spec.name}`, color: 0x3a2a1e, roughness: 0.62 });
  const shoeMat = new THREE.MeshStandardMaterial({ name: `mat_shoe_${spec.name}`, color: 0x26211d, roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ name: `mat_eye_${spec.name}`, color: 0x1d1f24, roughness: 0.35 });

  const s = spec.height / 1.78;
  const hips = new THREE.Group();
  hips.name = `${spec.name}_Hips`;
  hips.position.set(0, 0.94 * s, 0);
  root.add(hips);

  // Sculpted pelvis & leather belt
  const pelvis = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.11 * s, -0.09 * s),
      new THREE.Vector2(0.16 * s, -0.01 * s),
      new THREE.Vector2(0.155 * s, 0.08 * s),
    ], 12),
    pantsMat,
  );
  pelvis.scale.set(1.06, 1.0, 0.68);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.158 * s, 0.16 * s, 0.048 * s, 12), leatherMat);
  belt.scale.set(1.07, 1.0, 0.7);
  belt.position.set(0, 0.075 * s, 0);
  hips.add(belt);
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.055 * s, 0.042 * s, 0.025 * s),
    new THREE.MeshStandardMaterial({ color: 0xc9a34e, metalness: 0.85, roughness: 0.25 }),
  );
  buckle.position.set(0, 0.075 * s, 0.11 * s);
  hips.add(buckle);

  // Spine -> Chest -> Neck -> Head
  const spine = new THREE.Group();
  spine.name = `${spec.name}_Spine`;
  spine.position.set(0, 0.08 * s, 0);
  hips.add(spine);

  // Anatomical tapered torso (waist -> ribcage -> broad chest -> collar)
  const torsoPts = [
    new THREE.Vector2(0.145 * s, 0.0),
    new THREE.Vector2(0.135 * s, 0.12 * s),
    new THREE.Vector2(spec.shoulderW * 0.38, 0.32 * s),
    new THREE.Vector2(spec.shoulderW * 0.43, 0.43 * s),
    new THREE.Vector2(0.095 * s, 0.49 * s),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 14), shirtMat);
  torso.scale.set(1.05, 1.0, 0.66);
  torso.castShadow = true;
  spine.add(torso);

  // Shirt collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.08 * s, 0.018 * s, 6, 12), shirtMat);
  collar.rotation.x = Math.PI * 0.5;
  collar.position.set(0, 0.485 * s, 0);
  spine.add(collar);

  // Optional explorer backpack
  if (spec.hasPack) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.36 * s, 0.15 * s), leatherMat);
    pack.position.set(0, 0.28 * s, -0.17 * s);
    pack.castShadow = true;
    spine.add(pack);
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.29 * s, 10), pantsMat);
    flap.rotation.z = Math.PI * 0.5;
    flap.position.set(0, 0.44 * s, -0.17 * s);
    spine.add(flap);

    // Crossbody leather strap connecting shoulder to hip belt
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.105 * s, 0.455 * s, -0.05 * s),
      new THREE.Vector3(-0.075 * s, 0.46 * s, 0.095 * s),
      new THREE.Vector3(0.02 * s, 0.26 * s, 0.118 * s),
      new THREE.Vector3(0.118 * s, 0.075 * s, 0.088 * s),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapCurve, 12, 0.014 * s, 6, false), leatherMat);
    spine.add(strap);
  }

  // Tapered neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * s, 0.062 * s, 0.11 * s, 10), skinMat);
  neck.position.set(0, 0.52 * s, 0);
  spine.add(neck);

  // Head group
  const head = new THREE.Group();
  head.name = `${spec.name}_Head`;
  head.position.set(0, 0.665 * s, 0);
  spine.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112 * s, 16, 14), skinMat);
  skull.scale.set(0.9, 1.08, 0.96);
  skull.castShadow = true;
  head.add(skull);

  // Subtle jaw, nose, ears & eyes for grounded human read
  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * s, 0.048 * s, 0.07 * s, 10), skinMat);
  jaw.position.set(0, -0.075 * s, 0.02 * s);
  jaw.scale.set(1.0, 1.0, 0.92);
  head.add(jaw);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018 * s, 0.046 * s, 6), skinMat);
  nose.rotation.x = Math.PI * 0.52;
  nose.position.set(0, -0.008 * s, 0.108 * s);
  head.add(nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 6, 6), skinMat);
    ear.scale.set(0.55, 1.2, 0.85);
    ear.position.set(side * 0.098 * s, -0.005 * s, 0);
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012 * s, 6, 6), eyeMat);
    eye.position.set(side * 0.036 * s, 0.016 * s, 0.098 * s);
    head.add(eye);
    // Subtle arched eyebrow
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.032 * s, 0.009 * s, 0.012 * s), hairMat);
    brow.position.set(side * 0.036 * s, 0.036 * s, 0.098 * s);
    brow.rotation.z = side * -0.14;
    head.add(brow);
  }
  // Subtle mouth crease
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.042 * s, 0.007 * s, 0.01 * s),
    new THREE.MeshStandardMaterial({ color: 0x7b4e3e, roughness: 0.72 }),
  );
  mouth.position.set(0, -0.046 * s, 0.098 * s);
  head.add(mouth);

  // Sculpted hair & hats
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.118 * s, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), hairMat);
  hairCap.scale.set(0.93, 1.04, 1.0);
  hairCap.position.set(0, 0.016 * s, -0.012 * s);
  head.add(hairCap);
  if (spec.hairStyle === 'ponytail') {
    const tail = new THREE.Mesh(
      new THREE.LatheGeometry([
        new THREE.Vector2(0.015 * s, -0.22 * s),
        new THREE.Vector2(0.042 * s, -0.1 * s),
        new THREE.Vector2(0.03 * s, 0),
      ], 10),
      hairMat,
    );
    tail.position.set(0, -0.01 * s, -0.11 * s);
    tail.rotation.x = -0.35;
    head.add(tail);
  } else if (spec.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.055 * s, 10, 8), hairMat);
    bun.position.set(0, 0.05 * s, -0.115 * s);
    head.add(bun);
  } else if (spec.hairStyle === 'hat') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * s, 0.125 * s, 0.095 * s, 14), leatherMat);
    crown.position.set(0, 0.088 * s, 0);
    head.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.215 * s, 0.21 * s, 0.02 * s, 18), leatherMat);
    brim.position.set(0, 0.052 * s, 0);
    head.add(brim);
  }

  // Arms with rounded shoulder deltoid, tapered upper/forearm, wrist cuff & hand
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.name = `${spec.name}_${side < 0 ? 'Left' : 'Right'}Arm`;
    arm.position.set(side * (spec.shoulderW * 0.435), 0.415 * s, 0);
    spine.add(arm);

    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.044 * s, 10, 8), shirtMat);
    shoulder.scale.set(0.95, 0.88, 0.92);
    shoulder.castShadow = true;
    arm.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.043 * s, 0.038 * s, 0.28 * s, 10), shirtMat);
    upper.position.set(0, -0.14 * s, 0);
    upper.castShadow = true;
    arm.add(upper);

    // Rolled shirt sleeve cuff ring
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.041 * s, 0.01 * s, 6, 12), shirtMat);
    cuff.rotation.x = Math.PI * 0.5;
    cuff.position.set(0, -0.255 * s, 0);
    arm.add(cuff);

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.042 * s, 8, 6), skinMat);
    elbow.position.set(0, -0.28 * s, 0);
    arm.add(elbow);

    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.041 * s, 0.032 * s, 0.25 * s, 10), skinMat);
    fore.position.set(0, -0.405 * s, 0);
    fore.castShadow = true;
    arm.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.036 * s, 8, 6), skinMat);
    hand.scale.set(0.75, 1.18, 0.95);
    hand.position.set(0, -0.545 * s, 0.008 * s);
    arm.add(hand);
  }

  // Legs with tapered thigh, knee joint, calf muscle & rounded coastal boot
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.name = `${spec.name}_${side < 0 ? 'Left' : 'Right'}UpLeg`;
    leg.position.set(side * 0.095 * s, -0.045 * s, 0);
    hips.add(leg);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078 * s, 0.058 * s, 0.44 * s, 10), pantsMat);
    thigh.position.set(0, -0.22 * s, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.056 * s, 8, 6), pantsMat);
    knee.position.set(0, -0.44 * s, 0.008 * s);
    leg.add(knee);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.058 * s, 0.042 * s, 0.39 * s, 10), pantsMat);
    calf.position.set(0, -0.635 * s, 0);
    calf.castShadow = true;
    leg.add(calf);

    // Boot heel + rounded toe
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * s, 0.052 * s, 0.1 * s, 10), shoeMat);
    bootShaft.position.set(0, -0.84 * s, 0);
    leg.add(bootShaft);
    const footSole = new THREE.Mesh(new THREE.BoxGeometry(0.098 * s, 0.068 * s, 0.18 * s), shoeMat);
    footSole.position.set(0, -0.862 * s, 0.032 * s);
    footSole.castShadow = true;
    leg.add(footSole);
    const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.048 * s, 10, 8), shoeMat);
    toeCap.scale.set(1.02, 0.72, 1.15);
    toeCap.position.set(0, -0.864 * s, 0.12 * s);
    leg.add(toeCap);
  }

  return root;
}

function quatTrack(
  nodeName: string,
  axis: 'x' | 'y' | 'z',
  times: number[],
  angles: number[],
): THREE.QuaternionKeyframeTrack {
  const q = new THREE.Quaternion();
  const ax =
    axis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : axis === 'y'
        ? new THREE.Vector3(0, 1, 0)
        : new THREE.Vector3(0, 0, 1);
  const values: number[] = [];
  for (const angle of angles) {
    q.setFromAxisAngle(ax, angle);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${nodeName}.quaternion`, times, values);
}

function buildClipsForCharacters(names: string[]): THREE.AnimationClip[] {
  const clips: Record<'idle' | 'walk' | 'jog' | 'turn' | 'interact', THREE.KeyframeTrack[]> = {
    idle: [],
    walk: [],
    jog: [],
    turn: [],
    interact: [],
  };

  const tIdle = [0, 1.0, 2.0];
  const tWalk = [0, 0.25, 0.5, 0.75, 1.0];
  const tJog = [0, 0.16, 0.32, 0.48, 0.64];
  const tTurn = [0, 0.5, 1.0];
  const tInt = [0, 0.45, 0.9, 1.4];

  for (const n of names) {
    clips.idle.push(
      quatTrack(`${n}_Spine`, 'x', tIdle, [0, 0.03, 0]),
      quatTrack(`${n}_LeftArm`, 'x', tIdle, [0.02, -0.03, 0.02]),
      quatTrack(`${n}_RightArm`, 'x', tIdle, [0.02, -0.03, 0.02]),
    );
    clips.walk.push(
      quatTrack(`${n}_LeftUpLeg`, 'x', tWalk, [0, 0.45, 0, -0.45, 0]),
      quatTrack(`${n}_RightUpLeg`, 'x', tWalk, [0, -0.45, 0, 0.45, 0]),
      quatTrack(`${n}_LeftArm`, 'x', tWalk, [0, -0.38, 0, 0.38, 0]),
      quatTrack(`${n}_RightArm`, 'x', tWalk, [0, 0.38, 0, -0.38, 0]),
    );
    clips.jog.push(
      quatTrack(`${n}_LeftUpLeg`, 'x', tJog, [0, 0.72, 0, -0.72, 0]),
      quatTrack(`${n}_RightUpLeg`, 'x', tJog, [0, -0.72, 0, 0.72, 0]),
      quatTrack(`${n}_LeftArm`, 'x', tJog, [-0.25, -0.82, -0.25, 0.48, -0.25]),
      quatTrack(`${n}_RightArm`, 'x', tJog, [-0.25, 0.48, -0.25, -0.82, -0.25]),
      quatTrack(`${n}_Spine`, 'x', tJog, [0.14, 0.18, 0.14, 0.18, 0.14]),
    );
    clips.turn.push(
      quatTrack(`${n}_Hips`, 'y', tTurn, [0, Math.PI * 0.5, 0]),
      quatTrack(`${n}_Head`, 'y', tTurn, [0, 0.25, 0]),
    );
    clips.interact.push(
      quatTrack(`${n}_RightArm`, 'x', tInt, [0, -1.15, -1.05, 0]),
      quatTrack(`${n}_Spine`, 'x', tInt, [0, 0.16, 0.14, 0]),
    );
  }

  return [
    new THREE.AnimationClip('idle', 2.0, clips.idle),
    new THREE.AnimationClip('walk', 1.0, clips.walk),
    new THREE.AnimationClip('jog', 0.64, clips.jog),
    new THREE.AnimationClip('turn', 1.0, clips.turn),
    new THREE.AnimationClip('interact', 1.4, clips.interact),
  ];
}

/**
 * Builds a realistic sculpted Docked Coastal Ferry with pointed ExtrudeGeometry bow,
 * rubbing strake, teak deck, safety stanchions, chamfered wheelhouse bridge with dark glazing,
 * life rings, radar mast, exhaust funnel, and stern rudder.
 */
function buildDockedFerry(
  lib: PbrMaterialLibrary,
  ext: ReturnType<typeof createExtendedMaterials>,
  movingParts: THREE.Group,
): { group: THREE.Group; rudder: THREE.Object3D } {
  const ferry = new THREE.Group();
  ferry.name = 'Vehicle_Docked_Ferry';

  // Tapered maritime hull extruded vertically from XY shape
  const hullShape = createBoatHullShape(2.35, 11.8, 0.82);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.18,
    bevelEnabled: true,
    bevelSize: 0.08,
    bevelThickness: 0.08,
    bevelSegments: 2,
    curveSegments: 16,
  });
  hullGeo.rotateX(-Math.PI * 0.5);
  hullGeo.rotateY(Math.PI);
  const fHull = new THREE.Mesh(hullGeo, ext.paintedHullBlue);
  fHull.position.set(0, 0.08, 0);
  fHull.castShadow = true;
  fHull.receiveShadow = true;
  ferry.add(fHull);

  // Red anti-fouling lower boot stripe & white rubbing strake along hull rim
  const stripeGeo = new THREE.ExtrudeGeometry(createBoatHullShape(2.41, 11.95, 0.82), {
    depth: 0.16,
    bevelEnabled: false,
    curveSegments: 16,
  });
  stripeGeo.rotateX(-Math.PI * 0.5);
  stripeGeo.rotateY(Math.PI);
  const fStripe = new THREE.Mesh(stripeGeo, ext.paintedHullRed);
  fStripe.position.set(0, 1.02, 0);
  ferry.add(fStripe);

  // Teak deck inset
  const deckGeo = new THREE.ExtrudeGeometry(createBoatHullShape(2.14, 11.2, 0.82), {
    depth: 0.12,
    bevelEnabled: false,
    curveSegments: 16,
  });
  deckGeo.rotateX(-Math.PI * 0.5);
  deckGeo.rotateY(Math.PI);
  const fDeck = new THREE.Mesh(deckGeo, lib.materials.agedTimber);
  fDeck.position.set(0, 1.24, 0);
  fDeck.receiveShadow = true;
  ferry.add(fDeck);

  // Passenger cabin + upper chamfered wheelhouse bridge
  const lowerCabin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.5, 4.9), ext.whiteStucco);
  lowerCabin.position.set(0, 2.08, -1.25);
  lowerCabin.castShadow = true;
  ferry.add(lowerCabin);
  const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.14, 5.04), ext.paintedHullBlue);
  lowerTrim.position.set(0, 2.84, -1.25);
  ferry.add(lowerTrim);

  // Forward-sloped wheelhouse bridge profile
  const brShape = new THREE.Shape();
  brShape.moveTo(-1.35, 0);
  brShape.lineTo(1.55, 0);
  brShape.lineTo(1.18, 1.05);
  brShape.lineTo(-1.25, 1.05);
  brShape.closePath();
  const brGeo = new THREE.ExtrudeGeometry(brShape, { depth: 2.7, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 });
  brGeo.translate(0, 0, -1.35);
  brGeo.rotateY(Math.PI * 0.5);
  const bridge = new THREE.Mesh(brGeo, ext.whiteStucco);
  bridge.position.set(0, 2.88, -0.45);
  bridge.castShadow = true;
  ferry.add(bridge);

  // Tinted panoramic wheelhouse windshield with glazing mullions & cabin windows
  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.56, 0.1), ext.glassPane);
  bridgeGlass.position.set(0, 3.44, 0.94);
  bridgeGlass.rotation.x = -0.34;
  ferry.add(bridgeGlass);
  for (const mx of [-0.62, 0, 0.62]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.13), ext.whiteStucco);
    mullion.position.set(mx, 3.44, 0.95);
    mullion.rotation.x = -0.34;
    ferry.add(mullion);
  }
  for (const sx of [-1.67, 1.67]) {
    for (const wz of [-2.85, -1.35, 0.15]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.62, 1.02), ext.glassPane);
      win.position.set(sx, 2.18, wz);
      ferry.add(win);
      const sMullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.64, 0.045), ext.whiteStucco);
      sMullion.position.set(sx, 2.18, wz);
      ferry.add(sMullion);
    }
  }
  // Forward bulkhead windows, centered cabin door with brass knob & porthole
  for (const fx of [-0.95, 0.95]) {
    const fWin = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.08), ext.glassPane);
    fWin.position.set(fx, 2.2, 1.22);
    ferry.add(fWin);
    const fMul = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.6, 0.11), ext.whiteStucco);
    fMul.position.set(fx, 2.2, 1.22);
    ferry.add(fMul);
  }
  const fDoor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.32, 0.09), lib.materials.agedTimber);
  fDoor.position.set(0, 1.96, 1.22);
  ferry.add(fDoor);
  const fKnob = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), lib.materials.brass);
  fKnob.position.set(0.28, 1.92, 1.28);
  ferry.add(fKnob);
  const fPort = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 14), lib.materials.brass);
  fPort.position.set(0, 2.28, 1.27);
  ferry.add(fPort);
  const fPortGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.04, 14), ext.glassPane);
  fPortGlass.rotation.x = Math.PI * 0.5;
  fPortGlass.position.set(0, 2.28, 1.26);
  ferry.add(fPortGlass);

  for (const sx of [-1.67, 1.67]) {
    // Mid-to-stern stanchions & top rail tucked cleanly inside hull beam
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 6.6), ext.whiteStucco);
    rail.position.set(sx * 1.18, 1.98, -1.7);
    ferry.add(rail);
    for (const pz of [-4.9, -3.2, -1.5, 0.2, 1.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.66, 6), ext.whiteStucco);
      post.position.set(sx * 1.18, 1.66, pz);
      ferry.add(post);
    }
    // Orange life-ring hanging on cabin flank
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.065, 8, 16), ext.paintedHullRed);
    ring.rotation.y = Math.PI * 0.5;
    ring.position.set(sx + Math.sign(sx) * 0.08, 2.12, -2.05);
    ferry.add(ring);
  }

  // Bridge visor roof + funnel stack with soot cap + radar radome & navigation lamps
  const fRoof = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 3.25), ext.paintedHullRed);
  fRoof.position.set(0, 3.98, -0.42);
  ferry.add(fRoof);
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.15, 12), ext.paintedHullRed);
  funnel.position.set(0, 3.38, -2.55);
  funnel.castShadow = true;
  ferry.add(funnel);
  const sootCap = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.335, 0.22, 12), lib.materials.agedIron);
  sootCap.position.set(0, 3.92, -2.55);
  ferry.add(sootCap);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 1.35, 8), lib.materials.agedIron);
  mast.position.set(0, 4.65, -0.15);
  ferry.add(mast);
  const radome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), ext.whiteStucco);
  radome.scale.set(1.0, 0.58, 1.0);
  radome.position.set(0, 4.88, -0.15);
  ferry.add(radome);
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.12), ext.whiteStucco);
  radarBar.position.set(0, 5.26, -0.15);
  ferry.add(radarBar);

  // Port (red) and Starboard (green) navigation lamps on bridge wings
  const portLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xe63946, emissive: 0xc92a2a, emissiveIntensity: 0.7 }),
  );
  portLamp.position.set(-1.46, 4.1, 0.72);
  ferry.add(portLamp);
  const stbdLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x2ec4b6, emissive: 0x1b9aaa, emissiveIntensity: 0.7 }),
  );
  stbdLamp.position.set(1.46, 4.1, 0.72);
  ferry.add(stbdLamp);

  // Foredeck mooring cleat, coiled rope & aft deck cargo crate
  const cleatStem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), lib.materials.agedIron);
  cleatStem.position.set(0, 1.43, 3.85);
  ferry.add(cleatStem);
  const cleatBar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.62, 8), lib.materials.agedIron);
  cleatBar.rotation.z = Math.PI * 0.5;
  cleatBar.position.set(0, 1.52, 3.85);
  ferry.add(cleatBar);
  const bowRope = createRopeCoil('Ferry_Bow_Rope', 0.36, lib);
  bowRope.position.set(-0.72, 1.36, 2.75);
  ferry.add(bowRope);
  const aftCrate = createCargoCrate('Ferry_Aft_Crate', 0.85, 0.62, 0.7, lib);
  aftCrate.position.set(0.68, 1.36, -4.45);
  ferry.add(aftCrate);

  // Sculpted stern rudder
  const fRudder = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.85), lib.materials.agedIron);
  fRudder.name = 'Ferry_Rudder';
  fRudder.position.set(0, 0.5, -6.15);
  movingParts.add(fRudder);
  ferry.add(fRudder);

  return { group: ferry, rudder: fRudder };
}

/**
 * Builds a realistic curved-bow open wooden Fishing Skiff with gunwale trim,
 * bow locker, thwart benches, stern rudder, and resting wooden oars.
 */
function buildFishingSkiff(lib: PbrMaterialLibrary, ext: ReturnType<typeof createExtendedMaterials>): THREE.Group {
  const skiff = new THREE.Group();
  skiff.name = 'Vehicle_Fishing_Skiff';

  // Outer hull bottom & curved gunwale rim built with hollow shape hole!
  const outer = createBoatHullShape(1.06, 5.3, 0.72);
  const floorGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.16, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 16 });
  floorGeo.rotateX(-Math.PI * 0.5);
  floorGeo.rotateY(Math.PI);
  const floor = new THREE.Mesh(floorGeo, lib.materials.agedTimber);
  floor.position.set(0, 0.04, 0);
  floor.castShadow = true;
  floor.receiveShadow = true;
  skiff.add(floor);

  // Hollow side wall ring (outer hull minus inner cockpit hole!)
  const wallShape = createBoatHullShape(1.06, 5.3, 0.72);
  const hole = new THREE.Path();
  const hLen = 2.25;
  const hw = 0.88;
  hole.moveTo(-hw * 0.72, -hLen);
  hole.lineTo(hw * 0.72, -hLen);
  hole.bezierCurveTo(hw * 1.04, -hLen * 0.35, hw * 1.02, hLen * 0.32, 0, hLen);
  hole.bezierCurveTo(-hw * 1.02, hLen * 0.32, -hw * 1.04, -hLen * 0.35, -hw * 0.72, -hLen);
  wallShape.holes.push(hole);
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.52, bevelEnabled: false, curveSegments: 16 });
  wallGeo.rotateX(-Math.PI * 0.5);
  wallGeo.rotateY(Math.PI);
  const walls = new THREE.Mesh(wallGeo, lib.materials.agedTimber);
  walls.position.set(0, 0.16, 0);
  walls.castShadow = true;
  skiff.add(walls);

  // Blue painted gunwale cap rail
  const railGeo = new THREE.ExtrudeGeometry(wallShape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 16 });
  railGeo.rotateX(-Math.PI * 0.5);
  railGeo.rotateY(Math.PI);
  const gunwale = new THREE.Mesh(railGeo, ext.paintedHullBlue);
  gunwale.position.set(0, 0.68, 0);
  skiff.add(gunwale);

  // Thwart rowing benches + bow seat locker
  for (const [sz, w] of [[-1.35, 1.48], [0.1, 1.82], [1.4, 1.2]] as Array<[number, number]>) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.38), lib.materials.ledgerWood);
    bench.position.set(0, 0.48, sz);
    skiff.add(bench);
  }
  // Pair of oars resting cleanly inside hull
  for (const ox of [-0.54, 0.54]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 6), lib.materials.ledgerWood);
    shaft.rotation.x = Math.PI * 0.5;
    shaft.position.set(ox, 0.55, -0.2);
    skiff.add(shaft);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.52), ext.paintedHullRed);
    blade.position.set(ox, 0.55, -1.55);
    skiff.add(blade);
  }
  // Brass oarlocks on both gunwales, fish crate midships & bow coiled rope
  for (const ox of [-0.94, 0.94]) {
    const lockPin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.08, 8), lib.materials.brass);
    lockPin.position.set(ox, 0.78, -0.15);
    skiff.add(lockPin);
    const lockU = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI), lib.materials.brass);
    lockU.rotation.z = Math.PI;
    lockU.position.set(ox, 0.85, -0.15);
    skiff.add(lockU);
  }
  const fishCrate = createCargoCrate('Skiff_Fish_Crate', 0.54, 0.32, 0.38, lib);
  fishCrate.position.set(0, 0.2, -0.72);
  skiff.add(fishCrate);
  const skiffRope = createRopeCoil('Skiff_Bow_Rope', 0.22, lib);
  skiffRope.position.set(0, 0.2, 1.92);
  skiff.add(skiffRope);

  const skRudder = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.52), lib.materials.agedIron);
  skRudder.name = 'Skiff_Rudder';
  skRudder.position.set(0, 0.32, -2.85);
  skiff.add(skRudder);

  return skiff;
}

/**
 * Builds a realistic Compact Island Utility Truck with sloped hood, angled windshield cab,
 * fender flares, alloy wheels, bumper/grille/headlights, side mirrors, roof rack, and slatted cargo bed.
 */
function buildUtilityTruck(
  lib: PbrMaterialLibrary,
  ext: ReturnType<typeof createExtendedMaterials>,
): { group: THREE.Group; door: THREE.Object3D } {
  const utv = new THREE.Group();
  utv.name = 'Vehicle_Utility_Truck';

  // Sculpted side-profile body (hood -> sloped windshield -> flat cab roof -> drop to bed)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.95, 0.42);
  bodyShape.lineTo(1.98, 0.42);
  bodyShape.lineTo(1.98, 0.96);
  bodyShape.lineTo(1.06, 1.08);
  bodyShape.lineTo(0.68, 1.88);
  bodyShape.lineTo(-0.55, 1.88);
  bodyShape.lineTo(-0.55, 0.98);
  bodyShape.lineTo(-1.95, 0.98);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.78,
    bevelEnabled: true,
    bevelSize: 0.06,
    bevelThickness: 0.06,
    bevelSegments: 2,
  });
  bodyGeo.translate(0, 0, -0.89);
  bodyGeo.rotateY(Math.PI * 0.5);
  const body = new THREE.Mesh(bodyGeo, ext.paintedHullBlue);
  body.castShadow = true;
  body.receiveShadow = true;
  utv.add(body);

  // Sloped tinted windshield, wiper blades & rear/side cab glass
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.68, 0.08), ext.glassPane);
  windshield.position.set(0, 1.48, 0.92);
  windshield.rotation.x = -0.44;
  utv.add(windshield);
  for (const wx of [-0.36, 0.32]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.025, 0.03), lib.materials.agedIron);
    wiper.position.set(wx, 1.24, 1.07);
    wiper.rotation.x = -0.44;
    wiper.rotation.z = 0.22;
    utv.add(wiper);
  }
  const rearWin = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.52, 0.08), ext.glassPane);
  rearWin.position.set(0, 1.54, -0.62);
  utv.add(rearWin);

  // Twin cab seats & steering wheel visible behind glass
  for (const sx of [-0.38, 0.38]) {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.14), ext.rubberTire);
    seatBack.position.set(sx, 1.38, -0.22);
    utv.add(seatBack);
  }
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 6, 14), ext.rubberTire);
  steeringWheel.position.set(-0.38, 1.32, 0.54);
  steeringWheel.rotation.x = -0.55;
  utv.add(steeringWheel);

  // Open cargo bed timber deck, spare tire, cargo crate + raised wooden side rails
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.08, 1.32), lib.materials.agedTimber);
  bedFloor.position.set(0, 1.02, -1.26);
  utv.add(bedFloor);
  const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.22, 16), ext.rubberTire);
  spareTire.position.set(-0.36, 1.17, -1.32);
  utv.add(spareTire);
  const bedCrate = createCargoCrate('UTV_Bed_Crate', 0.62, 0.44, 0.54, lib);
  bedCrate.position.set(0.38, 1.06, -1.28);
  utv.add(bedCrate);

  for (const sx of [-0.88, 0.88]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.92), ext.glassPane);
    sideWin.position.set(sx, 1.52, 0.14);
    utv.add(sideWin);
    const sideRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 1.34), lib.materials.ledgerWood);
    sideRail.position.set(sx, 1.24, -1.26);
    utv.add(sideRail);
    // Side mirror
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.1), lib.materials.agedIron);
    mirror.position.set(sx * 1.16, 1.32, 0.72);
    utv.add(mirror);
    // Taillight
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), ext.paintedHullRed);
    tail.position.set(sx * 0.78, 0.82, -2.01);
    utv.add(tail);
  }
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.28, 0.1), lib.materials.ledgerWood);
  tailgate.position.set(0, 1.24, -1.94);
  utv.add(tailgate);

  // Front steel bumper, radiator grille, headlights, amber turn signals & roof rack
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.18, 0.2), lib.materials.agedIron);
  bumper.position.set(0, 0.48, 2.04);
  utv.add(bumper);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.28, 0.08), lib.materials.agedIron);
  grille.position.set(0, 0.74, 2.01);
  utv.add(grille);
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, emissive: 0xe76f51, emissiveIntensity: 0.35 });
  for (const hx of [-0.68, 0.68]) {
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12),
      new THREE.MeshStandardMaterial({ color: 0xfff0c4, emissive: 0xffd278, emissiveIntensity: 0.45 }),
    );
    lamp.rotation.x = Math.PI * 0.5;
    lamp.position.set(hx, 0.76, 2.01);
    utv.add(lamp);
    const blink = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), amberMat);
    blink.position.set(hx + Math.sign(hx) * 0.14, 0.74, 2.01);
    utv.add(blink);
  }
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.08, 1.05), lib.materials.agedIron);
  roofRack.position.set(0, 1.98, 0.06);
  utv.add(roofRack);

  // Alloy hub tires grounded cleanly at Y = 0
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xc8cdd3, metalness: 0.85, roughness: 0.28 });
  for (const [wx, wz] of [[-0.98, 1.24], [0.98, 1.24], [-0.98, -1.24], [0.98, -1.24]]) {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.28, 16), ext.rubberTire);
    tire.rotation.z = Math.PI * 0.5;
    tire.position.set(wx, 0.4, wz);
    tire.castShadow = true;
    utv.add(tire);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 10), alloyMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(wx, 0.4, wz);
    utv.add(hub);
  }

  // Hinged driver-side door
  const utvDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.84, 0.94), ext.paintedHullBlue);
  utvDoor.name = 'UTV_Door_L';
  utvDoor.position.set(-0.96, 1.06, 0.14);
  utv.add(utvDoor);

  return { group: utv, door: utvDoor };
}

/**
 * Builds a complete diamond-frame Island Bicycle with wheels, rims, fork, stays, saddle,
 * crankset, curved handlebars, and rear luggage rack.
 */
function buildBicycle(lib: PbrMaterialLibrary, ext: ReturnType<typeof createExtendedMaterials>): THREE.Group {
  const bike = new THREE.Group();
  bike.name = 'Vehicle_Bicycle';
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xbac0c8, metalness: 0.8, roughness: 0.32 });

  const tube = (a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, r, 6, false), mat);
    m.castShadow = true;
    bike.add(m);
  };

  for (const wz of [-0.56, 0.56]) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.042, 8, 22), ext.rubberTire);
    tire.rotation.y = Math.PI * 0.5;
    tire.position.set(0, 0.4, wz);
    tire.castShadow = true;
    bike.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 6, 22), rimMat);
    rim.rotation.y = Math.PI * 0.5;
    rim.position.set(0, 0.4, wz);
    bike.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8), rimMat);
    hub.rotation.z = Math.PI * 0.5;
    hub.position.set(0, 0.4, wz);
    bike.add(hub);
  }
  const rearAxle = new THREE.Vector3(0, 0.4, -0.56);
  const frontAxle = new THREE.Vector3(0, 0.4, 0.56);
  const bb = new THREE.Vector3(0, 0.36, -0.08);
  const seatTop = new THREE.Vector3(0, 0.86, -0.2);
  const headTop = new THREE.Vector3(0, 0.88, 0.42);
  const headBot = new THREE.Vector3(0, 0.72, 0.46);

  tube(rearAxle, bb, 0.02, ext.paintedHullRed);
  tube(rearAxle, seatTop, 0.018, ext.paintedHullRed);
  tube(bb, seatTop, 0.024, ext.paintedHullRed);
  tube(seatTop, headTop, 0.022, ext.paintedHullRed);
  tube(bb, headBot, 0.026, ext.paintedHullRed);
  tube(headBot, headTop, 0.026, ext.paintedHullRed);
  tube(headBot, frontAxle, 0.02, rimMat);

  // Saddle & stem + handlebars
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.28), lib.materials.ledgerWood);
  saddle.position.set(0, 0.94, -0.22);
  bike.add(saddle);
  tube(seatTop, new THREE.Vector3(0, 0.92, -0.22), 0.016, rimMat);
  tube(headTop, new THREE.Vector3(0, 0.98, 0.4), 0.018, rimMat);
  tube(new THREE.Vector3(-0.3, 0.98, 0.38), new THREE.Vector3(0.3, 0.98, 0.38), 0.02, ext.rubberTire);

  // Chainring & kickstand
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), rimMat);
  ring.rotation.z = Math.PI * 0.5;
  ring.position.set(0.05, 0.36, -0.08);
  bike.add(ring);

  return bike;
}

/**
 * Pack 11: Characters, Wildlife, Vehicles & Interaction Props (36 × 22 m).
 */
export function buildEntities(lib: PbrMaterialLibrary): BuiltLocation {
  const sk = createLocationSkeleton('entities');
  const ext = createExtendedMaterials(lib.resolution, 2);
  const { structure, interiors, props, movingParts, anchors } = sk.groups;
  const col = sk.collisionGroup;
  const cols = sk.colliders;

  // Showcase deck (datum 0.0 m)
  placeBox(structure, 'Showcase_Deck', -18, 18, -0.35, 0, -22, 0, lib.materials.wornStonePaving, 2.8);
  addCollisionBox(col, cols, 'floor_showcase', 'Showcase Deck', -18, 18, -0.35, 0, -22, 0);

  // === 1. LEO, MAYA & 5 ADULT NPC ARCHETYPES ===
  const charSpecs: CharacterSpec[] = [
    { name: 'Leo', x: -13.5, z: -4.2, height: 1.82, shoulderW: 0.46, skin: 0xc99672, shirt: 0x355c7d, pants: 0x4b4237, hair: 0x2a1f18, hairStyle: 'short', hasPack: true },
    { name: 'Maya', x: -11.7, z: -4.2, height: 1.71, shoulderW: 0.4, skin: 0xbe8862, shirt: 0xb8683a, pants: 0x2d3748, hair: 0x1e1612, hairStyle: 'ponytail', hasPack: true },
    { name: 'NPC_HarborWorker', x: -9.8, z: -4.2, height: 1.79, shoulderW: 0.48, skin: 0xa4714e, shirt: 0x4c5f6b, pants: 0x323942, hair: 0x241d18, hairStyle: 'hat' },
    { name: 'NPC_Merchant', x: -8.0, z: -4.2, height: 1.74, shoulderW: 0.44, skin: 0xd09e78, shirt: 0x7c3e2e, pants: 0x5c4f3d, hair: 0x3b2c20, hairStyle: 'short' },
    { name: 'NPC_Researcher', x: -6.2, z: -4.2, height: 1.72, shoulderW: 0.4, skin: 0xd9b193, shirt: 0xc9be9e, pants: 0x3f473c, hair: 0x4a3322, hairStyle: 'bun' },
    { name: 'NPC_Local', x: -4.4, z: -4.2, height: 1.75, shoulderW: 0.42, skin: 0xb17b56, shirt: 0x2f6e62, pants: 0x5b5044, hair: 0x1d1714, hairStyle: 'short' },
    { name: 'NPC_Traveler', x: -2.6, z: -4.2, height: 1.8, shoulderW: 0.44, skin: 0xc5926c, shirt: 0x6b5b47, pants: 0x373c44, hair: 0x2f251e, hairStyle: 'hat', hasPack: true },
  ];
  for (const cs of charSpecs) {
    interiors.add(buildArticulatedCharacter(cs));
  }
  const animations = buildClipsForCharacters(charSpecs.map((c) => c.name));

  // === 2. SCULPTED WILDLIFE PACK (Tropical Macaw, Island Fox, Reef Fish) ===
  const wildlifeGroup = new THREE.Group();
  wildlifeGroup.name = 'Wildlife_Pack';
  wildlifeGroup.position.set(-11.0, 0, -10.5);

  // Tropical Macaw on T-perch
  const perchBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 12), lib.materials.coastalLimestone);
  perchBase.position.set(-2.0, 0.04, 0);
  wildlifeGroup.add(perchBase);
  const perch = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 1.08, 8), lib.materials.agedTimber);
  perch.position.set(-2.0, 0.56, 0);
  wildlifeGroup.add(perch);
  const perchBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), lib.materials.agedTimber);
  perchBar.rotation.z = Math.PI * 0.5;
  perchBar.position.set(-2.0, 1.1, 0);
  wildlifeGroup.add(perchBar);

  const bird = new THREE.Group();
  bird.position.set(-2.0, 1.24, 0);
  const birdBody = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.02, -0.22),
      new THREE.Vector2(0.11, -0.05),
      new THREE.Vector2(0.125, 0.08),
      new THREE.Vector2(0.08, 0.22),
      new THREE.Vector2(0.01, 0.27),
    ], 12),
    ext.paintedHullRed,
  );
  birdBody.rotation.x = 0.45;
  bird.add(birdBody);
  for (const sx of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), ext.paintedHullBlue);
    wing.scale.set(0.32, 0.72, 1.65);
    wing.position.set(sx * 0.11, 0.0, -0.04);
    wing.rotation.x = 0.35;
    bird.add(wing);
  }
  const tailFeather = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.42, 6), ext.paintedHullBlue);
  tailFeather.rotation.x = -2.2;
  tailFeather.position.set(0, -0.18, -0.22);
  bird.add(tailFeather);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.14, 6), ext.goldMetal);
  beak.rotation.x = Math.PI * 0.62;
  beak.position.set(0, 0.18, 0.16);
  bird.add(beak);
  wildlifeGroup.add(bird);

  // Sculpted Coastal Island Fox (tapered snout, pointed ears, bushy curved tail)
  const fox = new THREE.Group();
  const foxFur = new THREE.MeshStandardMaterial({ color: 0xb86d3c, roughness: 0.88 });
  const fTorso = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(0.04, -0.32),
      new THREE.Vector2(0.135, -0.14),
      new THREE.Vector2(0.12, 0.06),
      new THREE.Vector2(0.14, 0.22),
      new THREE.Vector2(0.06, 0.32),
    ], 12),
    foxFur,
  );
  fTorso.rotation.x = Math.PI * 0.5;
  fTorso.position.set(0, 0.34, 0);
  fTorso.castShadow = true;
  fox.add(fTorso);
  const fHead = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), foxFur);
  fHead.position.set(0, 0.45, 0.32);
  fox.add(fHead);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 8), foxFur);
  snout.rotation.x = Math.PI * 0.5;
  snout.position.set(0, 0.42, 0.44);
  fox.add(snout);
  for (const sx of [-0.065, 0.065]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.1, 6), lib.materials.barkRoot);
    ear.position.set(sx, 0.56, 0.28);
    fox.add(ear);
  }
  const fTailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.34, -0.28),
    new THREE.Vector3(0, 0.42, -0.52),
    new THREE.Vector3(0, 0.36, -0.68),
  ]);
  const fTail = new THREE.Mesh(new THREE.TubeGeometry(fTailCurve, 10, 0.065, 8, false), foxFur);
  fox.add(fTail);
  for (const [lx, lz] of [[-0.08, -0.18], [0.08, -0.18], [-0.08, 0.18], [0.08, 0.18]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.26, 6), lib.materials.barkRoot);
    l.position.set(lx, 0.13, lz);
    fox.add(l);
  }
  wildlifeGroup.add(fox);

  // Extruded Reef Fish on museum brass stand
  const fishShape = new THREE.Shape();
  fishShape.moveTo(-0.32, 0);
  fishShape.quadraticCurveTo(-0.08, 0.22, 0.28, 0.06);
  fishShape.lineTo(0.46, 0.2);
  fishShape.lineTo(0.38, 0);
  fishShape.lineTo(0.46, -0.2);
  fishShape.lineTo(0.28, -0.06);
  fishShape.quadraticCurveTo(-0.08, -0.22, -0.32, 0);
  const fishGeo = new THREE.ExtrudeGeometry(fishShape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  fishGeo.translate(0, 0, -0.04);
  fishGeo.rotateY(Math.PI * 0.5);
  const fish = new THREE.Mesh(fishGeo, ext.tealTrim);
  fish.position.set(2.2, 0.62, 0);
  wildlifeGroup.add(fish);
  const standStem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.45, 6), lib.materials.brass);
  standStem.position.set(2.2, 0.22, 0);
  wildlifeGroup.add(standStem);
  props.add(wildlifeGroup);

  // === 3. SCULPTED VEHICLES PACK ===
  const { group: ferry, rudder: fRudder } = buildDockedFerry(lib, ext, movingParts);
  ferry.position.set(11.4, 0, -14.2);
  structure.add(ferry);
  sk.movingParts.push({ id: 'veh_ferry_rudder', label: 'Ferry Rudder', object: fRudder, axis: 'rotY', closedValue: 0, openValue: 0.45 });

  const skiff = buildFishingSkiff(lib, ext);
  skiff.position.set(1.6, 0, -14.5);
  structure.add(skiff);

  const bike = buildBicycle(lib, ext);
  bike.position.set(0.8, 0, -5.8);
  props.add(bike);

  const { group: utv, door: utvDoor } = buildUtilityTruck(lib, ext);
  utv.position.set(5.4, 0, -5.6);
  utv.rotation.y = -0.36;
  structure.add(utv);
  sk.movingParts.push({ id: 'veh_utv_door', label: 'Utility Door', object: utvDoor, axis: 'rotY', closedValue: 0, openValue: 0.72 });

  // === 4. CARRY / INTERACTION & TREASURE PROPS TABLE ===
  placeBox(props, 'Props_Showcase_Table', -14.0, -5.0, 0, 0.85, -16.8, -14.8, lib.materials.ledgerWood, 1.8);
  const handLantern = createLantern('Prop_Brass_Lantern', lib, false);
  handLantern.position.set(-12.8, 1.14, -15.8);
  props.add(handLantern);

  const notebookCover = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.38), lib.materials.fabricIndigo);
  notebookCover.name = 'Prop_Field_Notebook';
  notebookCover.position.set(-11.4, 0.88, -15.8);
  props.add(notebookCover);
  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.042, 0.34), lib.materials.fabricCream);
  pages.position.set(-11.38, 0.88, -15.8);
  props.add(pages);

  const compass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.045, 18), lib.materials.brass);
  compass.name = 'Prop_Compass';
  compass.position.set(-10.1, 0.88, -15.8);
  props.add(compass);
  const compassDial = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.048, 16), ext.whiteStucco);
  compassDial.position.set(-10.1, 0.88, -15.8);
  props.add(compassDial);

  const lockbox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.38), lib.materials.agedIron);
  lockbox.name = 'Prop_Lockbox';
  lockbox.position.set(-8.6, 1.02, -15.8);
  props.add(lockbox);
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), lib.materials.brass);
  clasp.position.set(-8.6, 1.06, -15.59);
  props.add(clasp);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.1, 14), lib.materials.fabricIndigo);
  plinth.position.set(-6.8, 0.9, -15.8);
  props.add(plinth);
  const artifact = new THREE.Mesh(new THREE.TorusKnotGeometry(0.18, 0.048, 56, 10), ext.goldMetal);
  artifact.name = 'Prop_Treasure_Artifact';
  artifact.position.set(-6.8, 1.18, -15.8);
  props.add(artifact);

  const crate = createCargoCrate('Prop_Carry_Crate', 0.72, 0.56, 0.72, lib);
  crate.position.set(-4.2, 0, -15.8);
  props.add(crate);

  if (anchors) {
    addAnchorEmpty(anchors, 'ANCHOR_ENTITIES_FRONT', 0, 0, 0, 0);
    addAnchorEmpty(anchors, 'ANCHOR_CHAR_LEO', -13.5, 0, -4.2, 0);
    addAnchorEmpty(anchors, 'ANCHOR_CHAR_MAYA', -11.7, 0, -4.2, 0);
    addAnchorEmpty(anchors, 'ANCHOR_VEH_FERRY', 8.0, 0, -14.5, 0);
    addAnchorEmpty(anchors, 'ANCHOR_VEH_UTV', 9.5, 0, -5.2, 0);
  }

  sk.routeWaypoints.push(
    { id: 'en0', label: 'Showcase Entry', x: 0, y: 0, z: -1.5 },
    { id: 'en1', label: 'Showcase Mid Aisle', x: 0, y: 0, z: -8.5 },
  );

  return {
    ...sk,
    animations,
    getGroundHeight: () => 0,
    dispose: () => {
      disposeObjectTree(sk.root);
      disposeObjectTree(sk.collisionGroup);
      ext.dispose();
    },
  };
}
