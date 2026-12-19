import React, { useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isPointInsideCollider, LOCATION_SPECS } from '../core/geometryRules';
import type { CameraPresetId, EntityAnimClipName, LocationId } from '../core/types';
import { buildLocationPack } from '../three/exportPipeline';
import type { BuiltLocation } from '../three/meshHelpers';

export interface AurumViewerHandle {
  getMaxAnisotropy: () => number;
  captureThreeScreenshots: () => Promise<Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>>;
  captureLocationScreenshots: (
    targetId: LocationId,
  ) => Promise<Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>>;
  renderPresetSnapshot: (preset: Exclude<CameraPresetId, 'walk'>) => string | null;
}

interface AurumViewerProps {
  locationId: LocationId;
  cameraPreset: CameraPresetId;
  roofVisible: boolean;
  upperFloorVisible: boolean;
  doorsOpen: boolean;
  showCollision: boolean;
  showGrid: boolean;
  activeAnimClip: EntityAnimClipName;
  reimportedScene: THREE.Group | null;
  previewingReimport: boolean;
  onWebglError: (msg: string | null) => void;
  onLocationReady: (id: LocationId) => void;
}

const SKY_THEMES: Record<
  LocationId,
  {
    bg: number;
    zenith: number;
    horizon: number;
    fog: number;
    sunColor: number;
    sunIntensity: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    sunPos: [number, number, number];
  }
> = {
  warehouse: { bg: 0xc2d4e3, zenith: 0x6c9ac4, horizon: 0xe6eef4, fog: 0xd9e3ec, sunColor: 0xffe4bc, sunIntensity: 2.35, hemiSky: 0xbad2ea, hemiGround: 0x6f6454, hemiIntensity: 0.72, sunPos: [30, 32, 22] },
  market: { bg: 0xb7d2ea, zenith: 0x5c90c2, horizon: 0xf0e8dc, fog: 0xe5dfd5, sunColor: 0xffebd0, sunIntensity: 2.5, hemiSky: 0xbfd8f0, hemiGround: 0x846c50, hemiIntensity: 0.76, sunPos: [28, 36, 18] },
  ruins: { bg: 0xb8cac3, zenith: 0x5e8a80, horizon: 0xdce6df, fog: 0xd0dcd5, sunColor: 0xf2e7cd, sunIntensity: 2.35, hemiSky: 0xb6cbc5, hemiGround: 0x434e3e, hemiIntensity: 0.74, sunPos: [26, 32, 14] },
  village: { bg: 0xbad6eb, zenith: 0x528cc0, horizon: 0xe8eff5, fog: 0xdbe6ef, sunColor: 0xfff0d4, sunIntensity: 2.5, hemiSky: 0xc8e0f5, hemiGround: 0x766c55, hemiIntensity: 0.74, sunPos: [30, 34, 24] },
  beach: { bg: 0xebd1b8, zenith: 0x6c8bb0, horizon: 0xf8c89e, fog: 0xf0ceb0, sunColor: 0xffc68f, sunIntensity: 2.6, hemiSky: 0xffdfbe, hemiGround: 0x8c7155, hemiIntensity: 0.78, sunPos: [32, 20, 18] },
  harbor: { bg: 0xb4cadc, zenith: 0x557fa8, horizon: 0xe0e8f0, fog: 0xd0dde8, sunColor: 0xffe7c6, sunIntensity: 2.45, hemiSky: 0xbad2e6, hemiGround: 0x5c646c, hemiIntensity: 0.74, sunPos: [32, 30, 22] },
  city: { bg: 0xbdd1e2, zenith: 0x5c8ab5, horizon: 0xe8edf2, fog: 0xdbe3eb, sunColor: 0xffeed6, sunIntensity: 2.45, hemiSky: 0xc4daf0, hemiGround: 0x6d675f, hemiIntensity: 0.72, sunPos: [34, 38, 22] },
  highlands: { bg: 0xaec6bf, zenith: 0x4d7e73, horizon: 0xd7e4de, fog: 0xc8d9d2, sunColor: 0xf5ebd2, sunIntensity: 2.4, hemiSky: 0xb8d4cc, hemiGround: 0x3f4e39, hemiIntensity: 0.75, sunPos: [28, 32, 20] },
  caldera: { bg: 0x9fa3a8, zenith: 0x3d414a, horizon: 0xb88b76, fog: 0x9e8f8a, sunColor: 0xffc694, sunIntensity: 2.35, hemiSky: 0xb5bbc2, hemiGround: 0x483834, hemiIntensity: 0.68, sunPos: [30, 28, 20] },
  vault: { bg: 0x12161d, zenith: 0x0b0e14, horizon: 0x202733, fog: 0x141820, sunColor: 0xffe0b2, sunIntensity: 1.9, hemiSky: 0x5a6d85, hemiGround: 0x242830, hemiIntensity: 0.68, sunPos: [24, 34, 18] },
  entities: { bg: 0xc6d2dc, zenith: 0x7192b2, horizon: 0xe7edf2, fog: 0xd8e0e8, sunColor: 0xfff5e6, sunIntensity: 2.55, hemiSky: 0xd8e4f0, hemiGround: 0x666d74, hemiIntensity: 0.74, sunPos: [22, 28, 20] },
};

function createSkyDome(): { mesh: THREE.Mesh; uniforms: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color }; uBottom: { value: THREE.Color } } } {
  const uniforms = {
    uTop: { value: new THREE.Color(0x528cc0) },
    uHorizon: { value: new THREE.Color(0xe8eff5) },
    uBottom: { value: new THREE.Color(0xb8c5cf) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y + 0.34;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uTop, pow(clamp(h * 1.15, 0.0, 1.0), 0.72))
          : mix(uHorizon, uBottom, pow(clamp(-h * 1.6, 0.0, 1.0), 0.75));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), mat);
  mesh.name = 'Studio_Sky_Dome';
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const AurumViewer = React.forwardRef<AurumViewerHandle, AurumViewerProps>(
  (
    {
      locationId,
      cameraPreset,
      roofVisible,
      upperFloorVisible,
      doorsOpen,
      showCollision,
      showGrid,
      activeAnimClip,
      reimportedScene,
      previewingReimport,
      onWebglError,
      onLocationReady,
    },
    ref,
  ) => {
    const mountRef = useRef<HTMLDivElement | null>(null);

    // Keep latest props in refs so WebGLRenderer mounts exactly once
    const propsRef = useRef({
      locationId,
      cameraPreset,
      roofVisible,
      upperFloorVisible,
      doorsOpen,
      showCollision,
      showGrid,
      activeAnimClip,
      reimportedScene,
      previewingReimport,
      onWebglError,
      onLocationReady,
    });
    propsRef.current = {
      locationId,
      cameraPreset,
      roofVisible,
      upperFloorVisible,
      doorsOpen,
      showCollision,
      showGrid,
      activeAnimClip,
      reimportedScene,
      previewingReimport,
      onWebglError,
      onLocationReady,
    };

    const apiRef = useRef<{
      applySceneState: (snapCamera?: boolean) => void;
      maxAniso: number;
      captureViews: () => Promise<Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>>;
      captureLocationViews: (
        targetId: LocationId,
      ) => Promise<Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>>;
      renderSingle: (preset: Exclude<CameraPresetId, 'walk'>) => string | null;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      getMaxAnisotropy: () => apiRef.current?.maxAniso ?? 4,
      captureThreeScreenshots: async () => (apiRef.current ? apiRef.current.captureViews() : []),
      captureLocationScreenshots: async (targetId: LocationId) =>
        apiRef.current ? apiRef.current.captureLocationViews(targetId) : [],
      renderPresetSnapshot: (preset) => (apiRef.current ? apiRef.current.renderSingle(preset) : null),
    }));

    // Mount Three.js renderer ONCE
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareWebGL();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
        });
      } catch {
        propsRef.current.onWebglError('WebGL is unavailable in this browser context.');
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.setAttribute('data-testid', 'aurum-webgl-canvas');
      container.appendChild(canvas);

      const onLost = (e: Event) => {
        e.preventDefault();
        propsRef.current.onWebglError('WebGL rendering context was interrupted.');
      };
      const onRestored = () => {
        propsRef.current.onWebglError(null);
        requestRender();
      };
      canvas.addEventListener('webglcontextlost', onLost);
      canvas.addEventListener('webglcontextrestored', onRestored);

      const maxAniso = isSoftwareGl ? 1 : renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      const skyDome = createSkyDome();
      scene.add(skyDome.mesh);
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
      scene.environment = envTex;
      pmrem.dispose();

      // Lighting rig (balanced sunlit key + subtle cool sky/ground fill + crisp rim)
      const hemi = new THREE.HemisphereLight(0xbfd6ec, 0x7b7162, 0.74);
      scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xffebd0, 2.45);
      sun.position.set(28, 34, 18);
      sun.castShadow = !isSoftwareGl;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.camera.left = -30;
      sun.shadow.camera.right = 30;
      sun.shadow.camera.top = 30;
      sun.shadow.camera.bottom = -30;
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 115;
      sun.shadow.bias = -0.00035;
      sun.shadow.normalBias = 0.025;
      scene.add(sun);
      scene.add(sun.target);
      sun.target.position.set(0, 0, -18);

      const rim = new THREE.DirectionalLight(0xaacbf0, 0.65);
      rim.position.set(-28, 18, -48);
      scene.add(rim);

      // Subtle architectural meter grid (NOT exported in GLB)
      const gridHelper = new THREE.GridHelper(64, 64, 0x6b7c8a, 0x9aa8b4);
      gridHelper.position.set(0, -0.02, -18);
      (gridHelper.material as THREE.Material).opacity = 0.24;
      (gridHelper.material as THREE.Material).transparent = true;
      scene.add(gridHelper);

      const camera = new THREE.PerspectiveCamera(
        46,
        (container.clientWidth || 1280) / (container.clientHeight || 720),
        0.1,
        240,
      );

      const controls = new OrbitControls(camera, canvas);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.minDistance = 2.0;
      controls.maxDistance = 85;

      // Scratch objects (zero GC inside render loop)
      const _targetCamPos = new THREE.Vector3();
      const _targetLook = new THREE.Vector3();
      const _moveFwd = new THREE.Vector3();
      const _moveRight = new THREE.Vector3();
      const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

      // Scene state
      let activeLocId: LocationId | null = null;
      let builtPack: { built: BuiltLocation; dispose: () => void } | null = null;
      let attachedReimport: THREE.Group | null = null;
      let animMixer: THREE.AnimationMixer | null = null;
      let currentAnimName: EntityAnimClipName | null = null;

      // Camera transition state
      let camTransitionActive = false;
      let walkPos = new THREE.Vector3(0, 0, 3.4);
      let walkYaw = 0;
      let walkPitch = -0.02;
      let doorProgress = 0;
      let lastTickTime = performance.now();

      // Input state for FPS walk mode
      const keys = new Set<string>();
      let isDraggingLook = false;
      let lastPointerX = 0;
      let lastPointerY = 0;

      // On-demand render + software-WebGL fence pacing
      let frameId = 0;
      let renderBusy = false;
      let renderDirty = false;
      let disposed = false;

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      function stepSimulation(dt: number): boolean {
        let keepRunning = false;

        // Smooth moving parts (doors, gates, sliding stone panel)
        const targetDoor = propsRef.current.doorsOpen ? 1 : 0;
        if (Math.abs(doorProgress - targetDoor) > 0.002) {
          doorProgress = isSoftwareGl
            ? targetDoor
            : THREE.MathUtils.damp(doorProgress, targetDoor, 5.2, dt);
          keepRunning = true;
        } else {
          doorProgress = targetDoor;
        }

        if (builtPack) {
          for (const mp of builtPack.built.movingParts) {
            const val = THREE.MathUtils.lerp(mp.closedValue, mp.openValue, doorProgress);
            if (mp.axis === 'rotY') mp.object.rotation.y = val;
            else if (mp.axis === 'rotZ') mp.object.rotation.z = val;
            else if (mp.axis === 'posX') mp.object.position.x = val;
            else if (mp.axis === 'posZ') mp.object.position.z = val;
          }
        }

        if (animMixer && !isSoftwareGl) {
          animMixer.update(dt);
          keepRunning = true;
        }

        // First-person walk movement
        if (propsRef.current.cameraPreset === 'walk' && builtPack) {
          const speed = 5.4;
          let fwdInput = 0;
          let sideInput = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) fwdInput += 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) fwdInput -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) sideInput += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) sideInput -= 1;

          if (fwdInput !== 0 || sideInput !== 0) {
            _moveFwd.set(-Math.sin(walkYaw), 0, -Math.cos(walkYaw));
            _moveRight.set(Math.cos(walkYaw), 0, -Math.sin(walkYaw));
            const dx = (_moveFwd.x * fwdInput + _moveRight.x * sideInput) * speed * dt;
            const dz = (_moveFwd.z * fwdInput + _moveRight.z * sideInput) * speed * dt;

            const nextX = walkPos.x + dx;
            const nextZ = walkPos.z + dz;
            const nextGround = builtPack.built.getGroundHeight(nextX, nextZ);

            // Check horizontal collision against solid boxes (allow doors when open)
            const blocked = builtPack.built.colliders.some((c) => {
              if (c.id.startsWith('floor_')) return false;
              return isPointInsideCollider(nextX, nextGround, nextZ, c, 0.34, propsRef.current.doorsOpen);
            });
            if (!blocked) {
              walkPos.x = THREE.MathUtils.clamp(nextX, -22, 22);
              walkPos.z = THREE.MathUtils.clamp(nextZ, -42, 10);
              walkPos.y = nextGround;
            }
            keepRunning = true;
          }

          camera.position.set(walkPos.x, walkPos.y + 1.66, walkPos.z);
          _tmpEuler.set(walkPitch, walkYaw, 0, 'YXZ');
          camera.quaternion.setFromEuler(_tmpEuler);
        } else if (camTransitionActive) {
          if (isSoftwareGl) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLook);
            camTransitionActive = false;
          } else {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6.0, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6.0, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6.0, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 6.0, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 6.0, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 6.0, dt);
            if (
              camera.position.distanceToSquared(_targetCamPos) < 0.01 &&
              controls.target.distanceToSquared(_targetLook) < 0.01
            ) {
              camera.position.copy(_targetCamPos);
              controls.target.copy(_targetLook);
              camTransitionActive = false;
            } else {
              keepRunning = true;
            }
          }
          controls.update();
        } else {
          controls.update();
        }

        return keepRunning;
      }

      function requestRender() {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          const now = performance.now();
          const dt = Math.min(0.05, Math.max(0.008, (now - lastTickTime) / 1000));
          lastTickTime = now;

          const active = stepSimulation(dt);
          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (active || renderDirty) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      }

      controls.addEventListener('start', () => {
        camTransitionActive = false;
      });
      controls.addEventListener('change', () => {
        if (!camTransitionActive) requestRender();
      });

      function loadLocationIfChanged() {
        const id = propsRef.current.locationId;
        if (id === activeLocId && builtPack) return false;
        if (builtPack) {
          scene.remove(builtPack.built.root);
          scene.remove(builtPack.built.collisionGroup);
          builtPack.dispose();
          builtPack = null;
        }
        animMixer = null;
        currentAnimName = null;
        activeLocId = id;
        const theme = SKY_THEMES[id];
        scene.background = new THREE.Color(theme.bg);
        skyDome.uniforms.uTop.value.setHex(theme.zenith);
        skyDome.uniforms.uHorizon.value.setHex(theme.horizon);
        skyDome.uniforms.uBottom.value.setHex(theme.bg).lerp(new THREE.Color(theme.zenith), 0.42);
        scene.fog = new THREE.Fog(theme.fog, 72, 185);
        sun.color.setHex(theme.sunColor);
        sun.intensity = theme.sunIntensity;
        sun.position.set(...theme.sunPos);
        hemi.color.setHex(theme.hemiSky);
        hemi.groundColor.setHex(theme.hemiGround);
        hemi.intensity = theme.hemiIntensity;

        // Preview uses 1024px (crisp PBR maps while staying responsive); GLB export builds full 2K!
        builtPack = buildLocationPack(id, 1024, maxAniso);
        scene.add(builtPack.built.root);
        scene.add(builtPack.built.collisionGroup);

        if (builtPack.built.animations && builtPack.built.animations.length > 0) {
          animMixer = new THREE.AnimationMixer(builtPack.built.root);
        }

        // Adjust studio reference grid elevation cleanly beneath ruins cliff base
        gridHelper.position.y = id === 'ruins' ? -6.2 : id === 'village' ? -2.72 : -0.02;

        const spec = LOCATION_SPECS[id];
        walkPos.set(spec.walkSpawn.position.x, spec.walkSpawn.position.y, spec.walkSpawn.position.z);
        walkYaw = spec.walkSpawn.yaw;
        walkPitch = spec.walkSpawn.pitch;
        doorProgress = propsRef.current.doorsOpen ? 1 : 0;

        propsRef.current.onLocationReady(id);
        return true;
      }

      function applySceneState(snapCamera = false) {
        const changed = loadLocationIfChanged();
        const p = propsRef.current;
        const spec = LOCATION_SPECS[p.locationId];

        if (attachedReimport && attachedReimport !== p.reimportedScene) {
          scene.remove(attachedReimport);
          attachedReimport = null;
        }
        if (p.previewingReimport && p.reimportedScene) {
          if (attachedReimport !== p.reimportedScene) {
            scene.add(p.reimportedScene);
            attachedReimport = p.reimportedScene;
          }
          attachedReimport.visible = true;
          const rObj = attachedReimport.getObjectByName('Roof');
          if (rObj) rObj.visible = p.roofVisible;
          const uObj = attachedReimport.getObjectByName('UpperFloor');
          if (uObj) uObj.visible = p.upperFloorVisible;
          if (builtPack) builtPack.built.root.visible = false;
        } else {
          if (attachedReimport) attachedReimport.visible = false;
          if (builtPack) builtPack.built.root.visible = true;
        }

        if (builtPack) {
          builtPack.built.groups.roof.visible = p.roofVisible;
          if (builtPack.built.groups.upperFloor) {
            builtPack.built.groups.upperFloor.visible = p.upperFloorVisible;
          }
          builtPack.built.collisionGroup.visible = p.showCollision;

          // Update active animation clip on Entities pack
          if (animMixer && builtPack.built.animations && currentAnimName !== p.activeAnimClip) {
            const clip = builtPack.built.animations.find((a) => a.name === p.activeAnimClip);
            if (clip) {
              animMixer.stopAllAction();
              const action = animMixer.clipAction(clip);
              action.reset().play();
              currentAnimName = p.activeAnimClip;
            }
          }
        }
        gridHelper.visible = p.showGrid;

        const isWalk = p.cameraPreset === 'walk';
        controls.enabled = !isWalk;

        if (p.cameraPreset === 'walk') {
          if (changed || snapCamera) {
            walkPos.set(spec.walkSpawn.position.x, spec.walkSpawn.position.y, spec.walkSpawn.position.z);
            walkYaw = spec.walkSpawn.yaw;
            walkPitch = spec.walkSpawn.pitch;
          }
          camTransitionActive = false;
        } else {
          const camSpec = spec.cameras[p.cameraPreset];
          _targetCamPos.set(camSpec.position.x, camSpec.position.y, camSpec.position.z);
          _targetLook.set(camSpec.target.x, camSpec.target.y, camSpec.target.z);
          if (changed || snapCamera || isSoftwareGl) {
            camera.position.copy(_targetCamPos);
            controls.target.copy(_targetLook);
            controls.update();
            camTransitionActive = false;
          } else {
            camTransitionActive = true;
          }
        }

        if (changed && !isSoftwareGl) {
          renderer.compile(scene, camera);
        }
        requestRender();
      }

      const renderSingle = (preset: Exclude<CameraPresetId, 'walk'>): string | null => {
        if (!builtPack) return null;
        const p = propsRef.current;
        const spec = LOCATION_SPECS[p.locationId];
        const prevPos = camera.position.clone();
        const prevQuat = camera.quaternion.clone();
        const prevTarget = controls.target.clone();
        const prevRoof = builtPack.built.groups.roof.visible;
        const prevGrid = gridHelper.visible;
        const prevCol = builtPack.built.collisionGroup.visible;

        const c = spec.cameras[preset];
        camera.position.set(c.position.x, c.position.y, c.position.z);
        camera.lookAt(c.target.x, c.target.y, c.target.z);
        builtPack.built.groups.roof.visible = !c.hideRoof;
        builtPack.built.collisionGroup.visible = false;
        gridHelper.visible = false;

        renderer.render(scene, camera);
        const dataUrl = canvas.toDataURL('image/png');

        camera.position.copy(prevPos);
        camera.quaternion.copy(prevQuat);
        controls.target.copy(prevTarget);
        builtPack.built.groups.roof.visible = prevRoof;
        builtPack.built.collisionGroup.visible = prevCol;
        gridHelper.visible = prevGrid;
        requestRender();
        return dataUrl;
      };

      const captureViews = async (): Promise<
        Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>
      > => {
        const order: Array<Exclude<CameraPresetId, 'walk'>> = ['overview', 'entrance', 'interior'];
        const results: Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }> = [];
        for (const preset of order) {
          const url = renderSingle(preset);
          if (url) results.push({ label: preset, dataUrl: url });
        }
        return results;
      };

      const captureLocationViews = async (
        targetId: LocationId,
      ): Promise<Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }>> => {
        if (targetId === activeLocId && builtPack) {
          return captureViews();
        }
        const order: Array<Exclude<CameraPresetId, 'walk'>> = ['overview', 'entrance', 'interior'];
        const results: Array<{ label: 'overview' | 'entrance' | 'interior'; dataUrl: string }> = [];
        const tempPack = buildLocationPack(targetId, 1024, maxAniso);
        const spec = LOCATION_SPECS[targetId];
        const targetTheme = SKY_THEMES[targetId];

        const prevPos = camera.position.clone();
        const prevQuat = camera.quaternion.clone();
        const prevTarget = controls.target.clone();
        const prevGrid = gridHelper.visible;
        const prevBg = scene.background instanceof THREE.Color ? scene.background.clone() : null;
        const prevSunColor = sun.color.clone();
        const prevSunInt = sun.intensity;
        const prevSunPos = sun.position.clone();
        const prevHemiSky = hemi.color.clone();
        const prevHemiGround = hemi.groundColor.clone();
        const prevMainVis = builtPack ? builtPack.built.root.visible : false;
        const prevColVis = builtPack ? builtPack.built.collisionGroup.visible : false;
        const prevReimportVis = attachedReimport ? attachedReimport.visible : false;

        if (builtPack) {
          builtPack.built.root.visible = false;
          builtPack.built.collisionGroup.visible = false;
        }
        if (attachedReimport) attachedReimport.visible = false;
        gridHelper.visible = false;

        scene.background = new THREE.Color(targetTheme.bg);
        skyDome.uniforms.uTop.value.setHex(targetTheme.zenith);
        skyDome.uniforms.uHorizon.value.setHex(targetTheme.horizon);
        skyDome.uniforms.uBottom.value.setHex(targetTheme.bg).lerp(new THREE.Color(targetTheme.zenith), 0.42);
        sun.color.setHex(targetTheme.sunColor);
        sun.intensity = targetTheme.sunIntensity;
        sun.position.set(...targetTheme.sunPos);
        hemi.color.setHex(targetTheme.hemiSky);
        hemi.groundColor.setHex(targetTheme.hemiGround);
        hemi.intensity = targetTheme.hemiIntensity;

        // Open moving parts (doors / sliding stone panel) cleanly for interior & entrance shots
        for (const mp of tempPack.built.movingParts) {
          if (mp.axis === 'rotY') mp.object.rotation.y = mp.openValue;
          else if (mp.axis === 'rotZ') mp.object.rotation.z = mp.openValue;
          else if (mp.axis === 'posX') mp.object.position.x = mp.openValue;
          else if (mp.axis === 'posZ') mp.object.position.z = mp.openValue;
        }
        scene.add(tempPack.built.root);

        for (const preset of order) {
          const c = spec.cameras[preset];
          camera.position.set(c.position.x, c.position.y, c.position.z);
          camera.lookAt(c.target.x, c.target.y, c.target.z);
          tempPack.built.groups.roof.visible = !c.hideRoof;
          renderer.render(scene, camera);
          results.push({ label: preset, dataUrl: canvas.toDataURL('image/png') });
        }

        scene.remove(tempPack.built.root);
        tempPack.dispose();

        if (prevBg) scene.background = prevBg;
        if (activeLocId) {
          const curTheme = SKY_THEMES[activeLocId];
          skyDome.uniforms.uTop.value.setHex(curTheme.zenith);
          skyDome.uniforms.uHorizon.value.setHex(curTheme.horizon);
          skyDome.uniforms.uBottom.value.setHex(curTheme.bg).lerp(new THREE.Color(curTheme.zenith), 0.42);
          hemi.intensity = curTheme.hemiIntensity;
        }
        sun.color.copy(prevSunColor);
        sun.intensity = prevSunInt;
        sun.position.copy(prevSunPos);
        hemi.color.copy(prevHemiSky);
        hemi.groundColor.copy(prevHemiGround);
        if (builtPack) {
          builtPack.built.root.visible = prevMainVis;
          builtPack.built.collisionGroup.visible = prevColVis;
        }
        if (attachedReimport) attachedReimport.visible = prevReimportVis;
        gridHelper.visible = prevGrid;
        camera.position.copy(prevPos);
        camera.quaternion.copy(prevQuat);
        controls.target.copy(prevTarget);
        requestRender();
        return results;
      };

      apiRef.current = { applySceneState, maxAniso, captureViews, captureLocationViews, renderSingle };

      // Keyboard & pointer listeners for Walk mode
      const onKeyDown = (e: KeyboardEvent) => {
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          keys.add(e.code);
          if (propsRef.current.cameraPreset === 'walk') {
            requestRender();
          }
        }
      };
      const onKeyUp = (e: KeyboardEvent) => {
        keys.delete(e.code);
      };
      const onPointerDown = (e: PointerEvent) => {
        if (propsRef.current.cameraPreset !== 'walk') return;
        isDraggingLook = true;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!isDraggingLook || propsRef.current.cameraPreset !== 'walk') return;
        const dx = e.clientX - lastPointerX;
        const dy = e.clientY - lastPointerY;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
        walkYaw -= dx * 0.0045;
        walkPitch = THREE.MathUtils.clamp(walkPitch - dy * 0.004, -1.1, 1.1);
        requestRender();
      };
      const onPointerUp = () => {
        isDraggingLook = false;
      };

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const onResize = () => {
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      };
      window.addEventListener('resize', onResize);

      // Initial mount load
      applySceneState(true);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        canvas.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('resize', onResize);
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onRestored);
        controls.dispose();
        if (builtPack) builtPack.dispose();
        skyDome.mesh.geometry.dispose();
        (skyDome.mesh.material as THREE.Material).dispose();
        envTex.dispose();
        renderer.dispose();
        if (canvas.parentNode === container) container.removeChild(canvas);
        apiRef.current = null;
      };
    }, []);

    // React to prop updates without tearing down renderer
    useEffect(() => {
      apiRef.current?.applySceneState(false);
    }, [locationId, cameraPreset, roofVisible, upperFloorVisible, doorsOpen, showCollision, showGrid, activeAnimClip, reimportedScene, previewingReimport]);

    return (
      <div
        ref={mountRef}
        className="w-full h-full absolute inset-0"
        data-location={locationId}
        data-camera={cameraPreset}
        data-roof={roofVisible ? 'visible' : 'hidden'}
        data-doors={doorsOpen ? 'open' : 'closed'}
      />
    );
  },
);

AurumViewer.displayName = 'AurumViewer';
