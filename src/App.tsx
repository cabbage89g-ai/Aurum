import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Footprints,
  Grid3X3,
  Layers,
  Shield,
} from 'lucide-react';
import type * as THREE from 'three';
import type { User } from 'firebase/auth';
import { LOCATION_ORDER, LOCATION_SPECS } from './core/geometryRules';
import { generateVault100RoomCatalog } from './core/vaultCatalog';
import type {
  CameraPresetId,
  EntityAnimClipName,
  LocationId,
  ReimportVerificationReport,
  TextureResolution,
} from './core/types';
import {
  buildAndVerifyLocationGlb,
  createAllLocationsZipBlob,
  createSelectedLocationsZipBlob,
  createSinglePackZipBlob,
  downloadArrayBuffer,
  generateBlenderSetupScript,
  triggerBlobDownload,
  type ExportBundleResult,
} from './three/exportPipeline';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  deleteDriveFile,
  DriveAuthError,
  findOrCreateAurumFolder,
  listAurumDriveFiles,
  uploadFileToDriveResumable,
  type DriveFileItem,
} from './services/googleDrive';
import { AurumViewer, type AurumViewerHandle } from './components/AurumViewer';
import { ExportVerifyDrawer } from './components/ExportVerifyDrawer';

const PACK_GROUPS: Array<{ label: string; ids: LocationId[] }> = [
  { label: 'Coastal & Harbor (New: 04–06)', ids: ['village', 'beach', 'harbor'] },
  { label: 'City, Highlands & Temple (New: 07–09)', ids: ['city', 'highlands', 'caldera'] },
  { label: 'Underground Vault (New: 10)', ids: ['vault'] },
  { label: 'Characters, Wildlife & Vehicles (New: 11)', ids: ['entities'] },
  { label: 'Previously Delivered (01–03)', ids: ['warehouse', 'market', 'ruins'] },
];

const COASTAL_IDS: LocationId[] = ['village', 'beach', 'harbor'];
const REMAINING_IDS: LocationId[] = [
  'village',
  'beach',
  'harbor',
  'city',
  'highlands',
  'caldera',
  'vault',
  'entities',
];
const ANIM_CLIPS: EntityAnimClipName[] = ['idle', 'walk', 'jog', 'turn', 'interact'];

export default function App() {
  const viewerRef = useRef<AurumViewerHandle | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Start on Pack 04 (Coastal Village — Elena's Home & Village Street) per brief
  const [locationId, setLocationId] = useState<LocationId>('village');
  const [packMenuOpen, setPackMenuOpen] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('overview');
  const [roofVisible, setRoofVisible] = useState(false);
  const [upperFloorVisible, setUpperFloorVisible] = useState(true);
  const [doorsOpen, setDoorsOpen] = useState(true);
  const [showCollision, setShowCollision] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [activeAnimClip, setActiveAnimClip] = useState<EntityAnimClipName>('idle');
  const [dockExpanded, setDockExpanded] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [textureResolution, setTextureResolution] = useState<TextureResolution>(2048);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [previewingReimport, setPreviewingReimport] = useState(false);

  const bundleCacheRef = useRef<Record<string, ExportBundleResult>>({});
  const [reports, setReports] = useState<Partial<Record<LocationId, ReimportVerificationReport>>>({});
  const [reimportedScenes, setReimportedScenes] = useState<Partial<Record<LocationId, THREE.Group>>>({});

  // Google Drive state (token strictly in memory)
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveNeedsAuth, setDriveNeedsAuth] = useState(true);
  const [driveIsSigningIn, setDriveIsSigningIn] = useState(false);
  const [driveAuthNotice, setDriveAuthNotice] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveFolderId, setDriveFolderId] = useState<string | null>(null);
  const [driveFolderUrl, setDriveFolderUrl] = useState<string | null>(null);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveUploadProgress, setDriveUploadProgress] = useState<number | null>(null);
  const [lastUploadedFile, setLastUploadedFile] = useState<DriveFileItem | null>(null);

  const spec = LOCATION_SPECS[locationId];
  const currentReport = reports[locationId] ?? null;
  const currentReimportedScene = reimportedScenes[locationId] ?? null;
  const currentIdx = LOCATION_ORDER.indexOf(locationId);

  const selectLocation = useCallback((id: LocationId) => {
    setLocationId(id);
    setPackMenuOpen(false);
    setCameraPreset('overview');
    setRoofVisible(id === 'entities');
    setUpperFloorVisible(true);
    setPreviewingReimport(false);
    setErrorMsg(null);
  }, []);

  const stepLocation = useCallback(
    (delta: number) => {
      const next = (currentIdx + delta + LOCATION_ORDER.length) % LOCATION_ORDER.length;
      selectLocation(LOCATION_ORDER[next]);
    },
    [currentIdx, selectLocation],
  );

  const selectCamera = useCallback((preset: CameraPresetId) => {
    setCameraPreset(preset);
    if (preset === 'overview') {
      setRoofVisible(locationId === 'entities');
    } else {
      setRoofVisible(true);
    }
  }, [locationId]);

  // Close pack dropdown on outside click
  useEffect(() => {
    if (!packMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setPackMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    return () => window.removeEventListener('mousedown', onDocClick);
  }, [packMenuOpen]);

  // Keyboard shortcuts: H hides/shows dock, E toggles doors/panels
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'KeyH') setDockExpanded((v) => !v);
      if (e.code === 'KeyE') setDoorsOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const ensureBundle = useCallback(
    async (id: LocationId, res: TextureResolution): Promise<ExportBundleResult> => {
      const cacheKey = `${id}_${res}`;
      if (bundleCacheRef.current[cacheKey]) {
        return bundleCacheRef.current[cacheKey];
      }
      const maxAniso = viewerRef.current?.getMaxAnisotropy() ?? 4;
      const result = await buildAndVerifyLocationGlb(id, res, maxAniso);
      bundleCacheRef.current[cacheKey] = result;
      setReports((prev) => ({ ...prev, [id]: result.report }));
      setReimportedScenes((prev) => ({ ...prev, [id]: result.reimportedScene }));
      return result;
    },
    [],
  );

  const handleVerifyGlb = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Exporting & reimporting ${spec.shortTitle} (${textureResolution === 2048 ? '2K' : '1K'})...`);
    try {
      await ensureBundle(locationId, textureResolution);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.shortTitle, textureResolution]);

  const handleDownloadMainGlb = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Packaging ${spec.filenameSlug}.glb (${textureResolution === 2048 ? '2K' : '1K'})...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      downloadArrayBuffer(bundle.mainGlb, `${spec.filenameSlug}.glb`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'GLB export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, textureResolution]);

  const handleDownloadCollisionGlb = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Packaging ${spec.filenameSlug}_collision.glb...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      downloadArrayBuffer(bundle.collisionGlb, `${spec.filenameSlug}_collision.glb`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Collision GLB export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, textureResolution]);

  const handleDownloadLodGlb = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Packaging ${spec.filenameSlug}_lod.glb...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      downloadArrayBuffer(bundle.lodGlb, `${spec.filenameSlug}_lod.glb`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'LOD GLB export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, textureResolution]);

  const handleDownloadBlenderScript = useCallback(() => {
    const py = generateBlenderSetupScript(locationId);
    triggerBlobDownload(new Blob([py], { type: 'text/x-python' }), `${spec.filenameSlug}_blender_setup.py`);
  }, [locationId, spec.filenameSlug]);

  const handleDownloadVaultCatalog = useCallback(() => {
    const json = JSON.stringify(generateVault100RoomCatalog(), null, 2);
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), 'obsidian_vault_100_rooms_catalog.json');
  }, []);

  const handleCaptureScreenshots = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction('Capturing 3 views (45° overview, entrance, key interior)...');
    try {
      const shots = await viewerRef.current?.captureThreeScreenshots();
      if (!shots || shots.length === 0) throw new Error('Viewer not ready for capture.');
      for (const shot of shots) {
        const res = await fetch(shot.dataUrl);
        const blob = await res.blob();
        triggerBlobDownload(blob, `${spec.filenameSlug}_${shot.label}.png`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Screenshot capture failed.');
    } finally {
      setBusyAction(null);
    }
  }, [spec.filenameSlug]);

  const handleDownloadPackZip = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Bundling ${spec.shortTitle} ZIP (${textureResolution === 2048 ? '2K' : '1K'})...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      const shots = (await viewerRef.current?.captureLocationScreenshots(locationId)) ?? [];
      const blob = await createSinglePackZipBlob(locationId, bundle, shots);
      triggerBlobDownload(blob, `${spec.filenameSlug}_pack.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ZIP bundle export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, spec.shortTitle, textureResolution]);

  const handleDownloadCoastalZip = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction('Bundling Coastal Village, Beach & Harbor packs (04–06)...');
    try {
      const blob = await createSelectedLocationsZipBlob(
        COASTAL_IDS,
        'Coastal & Harbor Packs (04–06)',
        textureResolution,
        ensureBundle,
        async (id) => (await viewerRef.current?.captureLocationScreenshots(id)) ?? [],
        (msg) => setBusyAction(msg),
      );
      triggerBlobDownload(blob, `isle_of_aurum_coastal_harbor_04_06_${textureResolution === 2048 ? '2k' : '1k'}.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Coastal ZIP export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, textureResolution]);

  const handleDownloadRemainingZip = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction('Bundling all 8 remaining packs (04–11)...');
    try {
      const blob = await createSelectedLocationsZipBlob(
        REMAINING_IDS,
        'Remaining 8 Asset Packs (04–11)',
        textureResolution,
        ensureBundle,
        async (id) => (await viewerRef.current?.captureLocationScreenshots(id)) ?? [],
        (msg) => setBusyAction(msg),
      );
      triggerBlobDownload(blob, `isle_of_aurum_remaining_04_11_${textureResolution === 2048 ? '2k' : '1k'}.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Remaining packs ZIP export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, textureResolution]);

  const handleDownloadAllPacksZip = useCallback(async () => {
    setErrorMsg(null);
    setBusyAction(`Building master ZIP with all 11 packs (${textureResolution === 2048 ? '2K' : '1K'})...`);
    try {
      const blob = await createAllLocationsZipBlob(
        textureResolution,
        ensureBundle,
        async (id) => (await viewerRef.current?.captureLocationScreenshots(id)) ?? [],
        (msg) => setBusyAction(msg),
      );
      triggerBlobDownload(blob, `isle_of_aurum_all_11_packs_${textureResolution === 2048 ? '2k' : '1k'}.zip`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Master ZIP export failed.');
    } finally {
      setBusyAction(null);
    }
  }, [ensureBundle, textureResolution]);

  // Google Drive integration
  const refreshDriveFiles = useCallback(async (tokenOverride?: string) => {
    const token = tokenOverride ?? getAccessToken();
    if (!token) {
      setDriveNeedsAuth(true);
      return;
    }
    setDriveLoading(true);
    setDriveError(null);
    try {
      const res = await listAurumDriveFiles(token);
      setDriveFolderId(res.folderId);
      setDriveFolderUrl(res.folderUrl ?? null);
      setDriveFiles(res.files);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        clearAccessToken();
        setDriveNeedsAuth(true);
        setDriveAuthNotice(err.message);
      } else {
        setDriveError(err instanceof Error ? err.message : 'Failed to load Google Drive files.');
      }
    } finally {
      setDriveLoading(false);
    }
  }, []);

  useEffect(() => {
    return initAuth(
      (signedInUser, accessToken) => {
        setDriveUser(signedInUser);
        setDriveNeedsAuth(false);
        void refreshDriveFiles(accessToken);
      },
      () => {
        setDriveUser(null);
        setDriveNeedsAuth(true);
        setDriveFiles([]);
        setDriveFolderId(null);
        setDriveFolderUrl(null);
      },
    );
  }, [refreshDriveFiles]);

  const handleDriveSignIn = useCallback(async () => {
    setDriveIsSigningIn(true);
    setDriveAuthNotice(null);
    setDriveError(null);
    try {
      const result = await googleSignIn();
      setDriveUser(result.user);
      setDriveNeedsAuth(false);
      await refreshDriveFiles(result.accessToken);
    } catch (err) {
      setDriveAuthNotice(
        err instanceof Error && err.message
          ? 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
          : 'Sign-in failed. Please try again.',
      );
    } finally {
      setDriveIsSigningIn(false);
    }
  }, [refreshDriveFiles]);

  const handleDriveSignOut = useCallback(async () => {
    await logout();
    setDriveUser(null);
    setDriveNeedsAuth(true);
    setDriveFiles([]);
    setDriveFolderId(null);
    setDriveFolderUrl(null);
    setLastUploadedFile(null);
    setDriveError(null);
  }, []);

  const uploadBlobToDrive = useCallback(
    async (blob: Blob, fileName: string, mimeType: string) => {
      const token = getAccessToken();
      if (!token) {
        setDriveNeedsAuth(true);
        setDriveAuthNotice('Please sign in with Google to upload files.');
        return;
      }
      setDriveError(null);
      setLastUploadedFile(null);
      setDriveUploadProgress(0);
      setBusyAction(`Uploading ${fileName} to Google Drive...`);
      try {
        let folderId = driveFolderId;
        if (!folderId) {
          const folder = await findOrCreateAurumFolder(token);
          folderId = folder.id;
          setDriveFolderId(folder.id);
          setDriveFolderUrl(folder.webViewLink ?? null);
        }
        const uploaded = await uploadFileToDriveResumable(
          token,
          blob,
          fileName,
          mimeType,
          folderId,
          (pct) => setDriveUploadProgress(pct),
        );
        setLastUploadedFile(uploaded);
        await refreshDriveFiles(token);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setDriveNeedsAuth(true);
          setDriveAuthNotice(err.message);
        } else {
          setDriveError(err instanceof Error ? err.message : 'Google Drive upload failed.');
        }
      } finally {
        setDriveUploadProgress(null);
        setBusyAction(null);
      }
    },
    [driveFolderId, refreshDriveFiles],
  );

  const handleDriveUploadAllZip = useCallback(async () => {
    setErrorMsg(null);
    setDriveError(null);
    setBusyAction(`Preparing remaining 8 packs (04–11) for Drive...`);
    try {
      const blob = await createSelectedLocationsZipBlob(
        REMAINING_IDS,
        'Remaining 8 Asset Packs (04–11)',
        textureResolution,
        ensureBundle,
        async (id) => (await viewerRef.current?.captureLocationScreenshots(id)) ?? [],
        (msg) => setBusyAction(msg),
      );
      await uploadBlobToDrive(
        blob,
        `isle_of_aurum_remaining_04_11_${textureResolution === 2048 ? '2k' : '1k'}.zip`,
        'application/zip',
      );
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Failed to prepare Drive ZIP.');
      setBusyAction(null);
    }
  }, [ensureBundle, textureResolution, uploadBlobToDrive]);

  const handleDriveUploadPackZip = useCallback(async () => {
    setErrorMsg(null);
    setDriveError(null);
    setBusyAction(`Preparing ${spec.shortTitle} ZIP...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      const shots = (await viewerRef.current?.captureLocationScreenshots(locationId)) ?? [];
      const blob = await createSinglePackZipBlob(locationId, bundle, shots);
      await uploadBlobToDrive(blob, `${spec.filenameSlug}_pack.zip`, 'application/zip');
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Failed to prepare pack ZIP.');
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, spec.shortTitle, textureResolution, uploadBlobToDrive]);

  const handleDriveUploadMainGlb = useCallback(async () => {
    setErrorMsg(null);
    setDriveError(null);
    setBusyAction(`Preparing ${spec.filenameSlug}.glb...`);
    try {
      const bundle = await ensureBundle(locationId, textureResolution);
      const blob = new Blob([bundle.mainGlb], { type: 'model/gltf-binary' });
      await uploadBlobToDrive(blob, `${spec.filenameSlug}.glb`, 'model/gltf-binary');
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Failed to prepare GLB.');
      setBusyAction(null);
    }
  }, [ensureBundle, locationId, spec.filenameSlug, textureResolution, uploadBlobToDrive]);

  const handleDriveDeleteFile = useCallback(
    async (file: DriveFileItem) => {
      const token = getAccessToken();
      if (!token) {
        setDriveNeedsAuth(true);
        setDriveAuthNotice('Please sign in with Google to manage Drive files.');
        return;
      }
      setDriveError(null);
      setBusyAction(`Deleting ${file.name} from Google Drive...`);
      try {
        await deleteDriveFile(token, file.id);
        setDriveFiles((prev) => prev.filter((item) => item.id !== file.id));
        if (lastUploadedFile?.id === file.id) {
          setLastUploadedFile(null);
        }
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearAccessToken();
          setDriveNeedsAuth(true);
          setDriveAuthNotice(err.message);
        } else {
          setDriveError(err instanceof Error ? err.message : 'Failed to delete file.');
        }
      } finally {
        setBusyAction(null);
      }
    },
    [lastUploadedFile],
  );

  return (
    <div
      className="relative w-screen h-screen overflow-hidden bg-[#11161C]"
      data-active-location={locationId}
      data-camera-preset={cameraPreset}
    >
      {/* Full-viewport 3D canvas */}
      <AurumViewer
        ref={viewerRef}
        locationId={locationId}
        cameraPreset={cameraPreset}
        roofVisible={roofVisible}
        upperFloorVisible={upperFloorVisible}
        doorsOpen={doorsOpen}
        showCollision={showCollision}
        showGrid={showGrid}
        activeAnimClip={activeAnimClip}
        reimportedScene={currentReimportedScene}
        previewingReimport={previewingReimport}
        onWebglError={setWebglError}
        onLocationReady={() => {}}
      />

      {webglError && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#11161C] p-6">
          <div className="max-w-md border border-[#E6D5B8]/20 bg-[#171E26] p-6 rounded-md text-center space-y-2">
            <h2 className="font-display text-lg text-[#F4EFE6]">3D Viewport Unavailable</h2>
            <p className="text-sm text-[#9AA6B2]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Top Bar — Strict 3-zone contract: Wordmark | Pack Switcher Dropdown | Primary Action */}
      <header className="fixed top-0 inset-x-0 z-30 h-14 px-5 flex items-center justify-between gap-4 bg-[#12171E]/95 border-b border-[#E6D5B8]/12">
        <span className="font-display text-base font-semibold tracking-tight text-[#F4EFE6] whitespace-nowrap shrink-0">
          Isle of Aurum
        </span>

        {/* Compact grouped pack switcher supporting all 11 packs without wrapping */}
        <div ref={menuRef} className="relative flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepLocation(-1)}
            aria-label="Previous asset pack"
            className="p-1.5 text-[#9AA6B2] hover:text-[#F4EFE6] hover:bg-white/8 rounded transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setPackMenuOpen((v) => !v)}
            aria-expanded={packMenuOpen}
            className="flex items-center gap-2.5 px-3.5 py-1.5 bg-[#1B232C] hover:bg-[#232D38] border border-[#E6D5B8]/20 rounded-md text-xs sm:text-sm font-medium text-[#F4EFE6] whitespace-nowrap cursor-pointer"
          >
            <span className="font-mono text-[11px] text-[#E6D5B8]">{spec.code}/11</span>
            <span>{spec.shortTitle}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#9AA6B2]" />
          </button>

          <button
            type="button"
            onClick={() => stepLocation(1)}
            aria-label="Next asset pack"
            className="p-1.5 text-[#9AA6B2] hover:text-[#F4EFE6] hover:bg-white/8 rounded transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {packMenuOpen && (
            <div className="absolute top-[calc(100%+8px)] left-1/2 -translate-x-1/2 w-[310px] max-h-[75vh] overflow-y-auto aurum-scroll bg-[#141A21] border border-[#E6D5B8]/20 rounded-md shadow-2xl p-2 z-50 space-y-2">
              {PACK_GROUPS.map((group) => (
                <div key={group.label} className="space-y-0.5">
                  <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#9AA6B2]">
                    {group.label}
                  </div>
                  {group.ids.map((id) => {
                    const p = LOCATION_SPECS[id];
                    const active = id === locationId;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => selectLocation(id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#E6D5B8] text-[#11161C] font-semibold'
                            : 'text-[#D8DEE4] hover:bg-white/8 hover:text-[#F4EFE6]'
                        }`}
                      >
                        <span className="truncate">{p.shortTitle}</span>
                        <span className={`font-mono text-[10px] shrink-0 ${active ? 'text-[#11161C]/80' : 'text-[#9AA6B2]'}`}>
                          {p.code}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          className="flex items-center gap-2 px-4 py-1.5 bg-[#E6D5B8] hover:bg-[#EFE2CB] text-[#11161C] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          Export GLB
        </button>
      </header>

      {/* Quiet Top-Left Scene Spec Caption */}
      <div className="fixed top-[68px] left-5 z-10 pointer-events-none select-none max-w-md">
        <div className="px-3 py-2 rounded-md bg-[#12171E]/85 border border-[#E6D5B8]/10">
          <div className="font-display text-sm font-medium text-[#F4EFE6] leading-snug">
            {spec.title}
          </div>
          <div className="text-[11px] text-[#B8C2CC] mt-0.5 font-mono tabular-nums">
            {spec.targetWidthX} × {spec.targetDepthZ} m ·{' '}
            {previewingReimport
              ? 'Fresh reimported GLB'
              : cameraPreset === 'walk'
              ? 'WASD move · Drag look · E doors'
              : 'Pack ' + spec.code + ' of 11'}
          </div>
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[96vw] transition-transform duration-200 ${
          drawerOpen ? 'lg:left-[calc(50%-210px)] lg:max-w-[calc(100vw-460px)]' : ''
        } ${dockExpanded ? 'translate-y-0' : 'translate-y-[calc(100%-30px)]'}`}
      >
        {/* Animation clip switcher shown cleanly on Pack 11 */}
        {locationId === 'entities' && dockExpanded && (
          <div className="mb-1.5 flex items-center gap-1 px-2 py-1 bg-[#12171E]/95 border border-[#E6D5B8]/15 rounded-md">
            <span className="text-[10px] font-mono text-[#9AA6B2] px-1">Clip:</span>
            {ANIM_CLIPS.map((clip) => (
              <button
                key={clip}
                type="button"
                onClick={() => setActiveAnimClip(clip)}
                className={`px-2 py-0.5 text-[11px] font-medium capitalize rounded transition-colors cursor-pointer ${
                  activeAnimClip === clip
                    ? 'bg-[#E6D5B8] text-[#11161C]'
                    : 'text-[#C2CBD4] hover:bg-white/8 hover:text-[#F4EFE6]'
                }`}
              >
                {clip}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          aria-expanded={dockExpanded}
          className="flex items-center gap-1.5 px-3 py-1 bg-[#12171E]/95 border border-b-0 border-[#E6D5B8]/15 rounded-t-md text-[11px] font-medium text-[#C7B390] hover:text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
        >
          {dockExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          {dockExpanded ? 'Hide Controls' : 'Show Controls'}
        </button>

        <div className="flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 px-3 py-2 bg-[#12171E]/95 border border-[#E6D5B8]/15 rounded-md shadow-2xl">
          <div className="flex items-center gap-1 pr-2 border-r border-[#E6D5B8]/12" role="group" aria-label="Camera views">
            {(['overview', 'entrance', 'interior'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => selectCamera(preset)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  cameraPreset === preset
                    ? 'bg-[#E6D5B8] text-[#11161C]'
                    : 'text-[#C2CBD4] hover:bg-white/8 hover:text-[#F4EFE6]'
                }`}
              >
                {spec.cameras[preset].label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => selectCamera('walk')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cameraPreset === 'walk'
                  ? 'bg-[#E6D5B8] text-[#11161C]'
                  : 'text-[#C2CBD4] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              <Footprints className="w-3.5 h-3.5 shrink-0" />
              Walk
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRoofVisible((v) => !v)}
              aria-pressed={roofVisible}
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                roofVisible
                  ? 'bg-[#1F2A35] border-[#E6D5B8]/30 text-[#F4EFE6]'
                  : 'bg-transparent border-transparent text-[#9AA6B2] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              {roofVisible ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
              Roof
            </button>

            <button
              type="button"
              onClick={() => setUpperFloorVisible((v) => !v)}
              aria-pressed={upperFloorVisible}
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                upperFloorVisible
                  ? 'bg-[#1F2A35] border-[#E6D5B8]/30 text-[#F4EFE6]'
                  : 'bg-transparent border-transparent text-[#9AA6B2] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              Floors
            </button>

            <button
              type="button"
              onClick={() => setDoorsOpen((v) => !v)}
              aria-pressed={doorsOpen}
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                doorsOpen
                  ? 'bg-[#1F2A35] border-[#E6D5B8]/30 text-[#F4EFE6]'
                  : 'bg-transparent border-transparent text-[#9AA6B2] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              {doorsOpen ? 'Close' : 'Open'}
            </button>

            <button
              type="button"
              onClick={() => setShowCollision((v) => !v)}
              aria-pressed={showCollision}
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showCollision
                  ? 'bg-[#1D3530] border-[#5FB89A]/45 text-[#D7F5EA]'
                  : 'bg-transparent border-transparent text-[#9AA6B2] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              Col
            </button>

            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              aria-pressed={showGrid}
              className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showGrid
                  ? 'bg-[#1F2A35] border-[#E6D5B8]/25 text-[#EAECEF]'
                  : 'bg-transparent border-transparent text-[#9AA6B2] hover:bg-white/8 hover:text-[#F4EFE6]'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5 shrink-0" />
              Grid
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(true);
                if (!currentReport) void handleVerifyGlb();
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded border border-[#E6D5B8]/20 text-[#E6D5B8] hover:bg-[#E6D5B8]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Verify
            </button>
          </div>
        </div>
      </div>

      {/* Export & Fresh-Scene Reimport Verification Drawer */}
      <ExportVerifyDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        spec={spec}
        textureResolution={textureResolution}
        onTextureResolutionChange={setTextureResolution}
        busyAction={busyAction}
        errorMsg={errorMsg}
        report={currentReport}
        previewingReimport={previewingReimport}
        onTogglePreviewReimport={() => setPreviewingReimport((v) => !v)}
        onVerifyGlb={() => void handleVerifyGlb()}
        onDownloadMainGlb={() => void handleDownloadMainGlb()}
        onDownloadCollisionGlb={() => void handleDownloadCollisionGlb()}
        onDownloadLodGlb={() => void handleDownloadLodGlb()}
        onDownloadBlenderScript={handleDownloadBlenderScript}
        onCaptureScreenshots={() => void handleCaptureScreenshots()}
        onDownloadPackZip={() => void handleDownloadPackZip()}
        onDownloadCoastalZip={() => void handleDownloadCoastalZip()}
        onDownloadRemainingZip={() => void handleDownloadRemainingZip()}
        onDownloadAllPacksZip={() => void handleDownloadAllPacksZip()}
        onDownloadVaultCatalog={handleDownloadVaultCatalog}
        driveUser={driveUser}
        driveNeedsAuth={driveNeedsAuth}
        driveIsSigningIn={driveIsSigningIn}
        driveAuthNotice={driveAuthNotice}
        driveFiles={driveFiles}
        driveFolderUrl={driveFolderUrl}
        driveLoading={driveLoading}
        driveError={driveError}
        driveUploadProgress={driveUploadProgress}
        lastUploadedFile={lastUploadedFile}
        onDriveSignIn={() => void handleDriveSignIn()}
        onDriveSignOut={() => void handleDriveSignOut()}
        onDriveRefresh={() => void refreshDriveFiles()}
        onDriveUploadAllZip={() => void handleDriveUploadAllZip()}
        onDriveUploadPackZip={() => void handleDriveUploadPackZip()}
        onDriveUploadMainGlb={() => void handleDriveUploadMainGlb()}
        onDriveDeleteFile={(file) => void handleDriveDeleteFile(file)}
      />
    </div>
  );
}
