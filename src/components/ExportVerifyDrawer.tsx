import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Camera,
  X,
  Box,
  Layers,
  ShieldCheck,
  FileCode2,
  FolderArchive,
  RefreshCw,
  CloudUpload,
  ExternalLink,
  LogOut,
  Trash2,
  FolderOpen,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  LocationSpec,
  ReimportVerificationReport,
  TextureResolution,
} from '../core/types';
import { formatBytes } from '../three/exportPipeline';
import type { DriveFileItem } from '../services/googleDrive';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ExportVerifyDrawerProps {
  open: boolean;
  onClose: () => void;
  spec: LocationSpec;
  textureResolution: TextureResolution;
  onTextureResolutionChange: (res: TextureResolution) => void;
  busyAction: string | null;
  errorMsg: string | null;
  report: ReimportVerificationReport | null;
  previewingReimport: boolean;
  onTogglePreviewReimport: () => void;
  onVerifyGlb: () => void;
  onDownloadMainGlb: () => void;
  onDownloadCollisionGlb: () => void;
  onDownloadLodGlb: () => void;
  onDownloadBlenderScript: () => void;
  onCaptureScreenshots: () => void;
  onDownloadPackZip: () => void;
  onDownloadAllPacksZip: () => void;
  onDownloadCoastalZip: () => void;
  onDownloadRemainingZip: () => void;
  onDownloadVaultCatalog: () => void;
  // Google Drive props
  driveUser: User | null;
  driveNeedsAuth: boolean;
  driveIsSigningIn: boolean;
  driveAuthNotice: string | null;
  driveFiles: DriveFileItem[];
  driveFolderUrl: string | null;
  driveLoading: boolean;
  driveError: string | null;
  driveUploadProgress: number | null;
  lastUploadedFile: DriveFileItem | null;
  onDriveSignIn: () => void;
  onDriveSignOut: () => void;
  onDriveRefresh: () => void;
  onDriveUploadAllZip: () => void;
  onDriveUploadPackZip: () => void;
  onDriveUploadMainGlb: () => void;
  onDriveDeleteFile: (file: DriveFileItem) => void;
}

export const ExportVerifyDrawer: React.FC<ExportVerifyDrawerProps> = ({
  open,
  onClose,
  spec,
  textureResolution,
  onTextureResolutionChange,
  busyAction,
  errorMsg,
  report,
  previewingReimport,
  onTogglePreviewReimport,
  onVerifyGlb,
  onDownloadMainGlb,
  onDownloadCollisionGlb,
  onDownloadLodGlb,
  onDownloadBlenderScript,
  onCaptureScreenshots,
  onDownloadPackZip,
  onDownloadAllPacksZip,
  onDownloadCoastalZip,
  onDownloadRemainingZip,
  onDownloadVaultCatalog,
  driveUser,
  driveNeedsAuth,
  driveIsSigningIn,
  driveAuthNotice,
  driveFiles,
  driveFolderUrl,
  driveLoading,
  driveError,
  driveUploadProgress,
  lastUploadedFile,
  onDriveSignIn,
  onDriveSignOut,
  onDriveRefresh,
  onDriveUploadAllZip,
  onDriveUploadPackZip,
  onDriveUploadMainGlb,
  onDriveDeleteFile,
}) => {
  const [filePendingDelete, setFilePendingDelete] = useState<DriveFileItem | null>(null);

  if (!open) return null;

  const isBusy = busyAction !== null;

  return (
    <aside
      role="dialog"
      aria-label={`Export and verify ${spec.shortTitle}`}
      className="fixed top-14 right-0 bottom-0 z-30 w-full max-w-[420px] bg-[#141A21] border-l border-[#E6D5B8]/12 flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E6D5B8]/12">
        <div className="min-w-0">
          <div className="text-xs text-[#C7B390] tracking-wide font-mono tabular-nums">
            Pack {spec.code} · {spec.targetWidthX} × {spec.targetDepthZ} m
          </div>
          <h2 className="mt-1 font-display text-lg font-medium text-[#F4EFE6] leading-snug">
            {spec.shortTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[#9AA6B2]">{spec.originNote}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export and verify panel"
          className="p-2 -mr-1 -mt-1 text-[#9AA6B2] hover:text-[#F4EFE6] hover:bg-white/5 rounded-md transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto aurum-scroll px-5 py-5 space-y-6">
        {/* Export texture resolution selector */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-medium text-[#D8DEE4]">Embedded PBR Texture Size</h3>
            <span className="text-[11px] font-mono text-[#9AA6B2]">Albedo · Normal · Roughness</span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E1318] rounded-md border border-[#E6D5B8]/10">
            {([1024, 2048] as TextureResolution[]).map((res) => (
              <button
                key={res}
                type="button"
                disabled={isBusy}
                onClick={() => onTextureResolutionChange(res)}
                className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  textureResolution === res
                    ? 'bg-[#E6D5B8] text-[#11161C]'
                    : 'text-[#9AA6B2] hover:text-[#F4EFE6]'
                }`}
              >
                {res === 1024 ? '1K (1024 px)' : '2K (2048 px)'}
              </button>
            ))}
          </div>
        </section>

        {/* Downloadable deliverables */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-medium text-[#D8DEE4]">Downloadable Files</h3>
          <div className="space-y-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onDownloadRemainingZip}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#E6D5B8] text-[#11161C] hover:bg-[#EFE2CB] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-sm font-semibold whitespace-nowrap">
                <FolderArchive className="w-4 h-4 shrink-0" />
                Download All 8 New Packs (.zip)
              </span>
              <span className="text-xs font-mono tabular-nums">04–11</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadCoastalZip}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#232D38] hover:bg-[#2B3745] border border-[#E6D5B8]/25 disabled:opacity-60 rounded-md text-xs font-medium text-[#F4EFE6] transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderArchive className="w-3.5 h-3.5 text-[#E6D5B8] shrink-0" />
                Coastal & Harbor
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadAllPacksZip}
                className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-xs font-medium text-[#EAECEF] transition-colors cursor-pointer whitespace-nowrap"
              >
                <FolderArchive className="w-3.5 h-3.5 text-[#C7B390] shrink-0" />
                All 11 Packs
              </button>
            </div>

            <button
              type="button"
              disabled={isBusy}
              onClick={onDownloadPackZip}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#232D38] hover:bg-[#2B3745] border border-[#E6D5B8]/30 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-[#F4EFE6] whitespace-nowrap">
                <FolderArchive className="w-4 h-4 text-[#E6D5B8] shrink-0" />
                This Pack — All Files (.zip)
              </span>
              <span className="text-[11px] font-mono text-[#C7B390] tabular-nums">GLB + Col + LOD</span>
            </button>

            {spec.id === 'vault' && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadVaultCatalog}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1D2530] hover:bg-[#263140] border border-[#C7B390]/35 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[#F4EFE6] whitespace-nowrap">
                  <FileCode2 className="w-4 h-4 text-[#E6D5B8] shrink-0" />
                  100 Vault Rooms Catalog
                </span>
                <span className="text-[11px] font-mono text-[#C7B390]">.json</span>
              </button>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={onDownloadMainGlb}
              className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs font-medium text-[#EAECEF] whitespace-nowrap">
                <Box className="w-4 h-4 text-[#C7B390] shrink-0" />
                Textured GLB Only
              </span>
              <span className="text-[11px] font-mono text-[#9AA6B2] tabular-nums">
                {report && report.textureResolution === textureResolution
                  ? formatBytes(report.glbByteSize)
                  : `${textureResolution === 2048 ? '2K' : '1K'} .glb`}
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadCollisionGlb}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[#EAECEF] whitespace-nowrap">
                  <ShieldCheck className="w-4 h-4 text-[#C7B390] shrink-0" />
                  Collision Mesh GLB
                </span>
                <span className="text-[11px] font-mono text-[#9AA6B2] tabular-nums">
                  {report ? formatBytes(report.collisionByteSize) : '_collision.glb'}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadLodGlb}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[#EAECEF] whitespace-nowrap">
                  <Layers className="w-4 h-4 text-[#C7B390] shrink-0" />
                  Mobile / Distance LOD GLB
                </span>
                <span className="text-[11px] font-mono text-[#9AA6B2] tabular-nums">
                  {report ? formatBytes(report.lodByteSize) : '_lod.glb'}
                </span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onDownloadBlenderScript}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[#EAECEF] whitespace-nowrap">
                  <FileCode2 className="w-4 h-4 text-[#C7B390] shrink-0" />
                  Blender Setup Script
                </span>
                <span className="text-[11px] font-mono text-[#9AA6B2]">.py → .blend</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={onCaptureScreenshots}
                className="w-full flex items-center justify-between gap-3 px-3.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-medium text-[#EAECEF] whitespace-nowrap">
                  <Camera className="w-4 h-4 text-[#C7B390] shrink-0" />
                  Save 3 View Screenshots
                </span>
                <span className="text-[11px] font-mono text-[#9AA6B2]">3 × PNG</span>
              </button>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-[#8D99A6]">
            Native binary <span className="font-mono text-[#C7B390]">.blend</span> files cannot be compiled in the browser because Blender is not installed on this host. Run the downloaded Python script alongside both GLBs in Blender 3.x/4.x to generate an organized <span className="font-mono">.blend</span> with collections and meter scale.
          </p>
        </section>

        {/* Busy or Error notice */}
        {busyAction && (
          <div className="space-y-2 px-3.5 py-2.5 bg-[#1E2731] border border-[#E6D5B8]/15 rounded-md text-xs text-[#F4EFE6]">
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#E6D5B8] shrink-0" />
              <span className="min-w-0 flex-1">{busyAction}</span>
              {driveUploadProgress !== null && (
                <span className="font-mono text-[11px] text-[#E6D5B8] tabular-nums">
                  {driveUploadProgress}%
                </span>
              )}
            </div>
            {driveUploadProgress !== null && (
              <div className="w-full h-1.5 bg-[#0E1318] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#E6D5B8] transition-all duration-150"
                  style={{ width: `${driveUploadProgress}%` }}
                />
              </div>
            )}
          </div>
        )}
        {errorMsg && (
          <div className="px-3.5 py-2.5 bg-[#3A1F1F] border border-[#D46B6B]/40 rounded-md text-xs text-[#FFD7D7]">
            {errorMsg}
          </div>
        )}

        {/* Save to Google Drive */}
        <section className="space-y-3 pt-2 border-t border-[#E6D5B8]/10">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-[#D8DEE4] flex items-center gap-2">
              <CloudUpload className="w-3.5 h-3.5 text-[#E6D5B8]" />
              Save to Google Drive
            </h3>
            {driveUser && !driveNeedsAuth && (
              <button
                type="button"
                onClick={onDriveSignOut}
                className="flex items-center gap-1 text-[11px] text-[#9AA6B2] hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                <LogOut className="w-3 h-3" />
                Sign out
              </button>
            )}
          </div>

          {driveNeedsAuth || !driveUser ? (
            <div className="p-3.5 bg-[#10161C] border border-[#E6D5B8]/12 rounded-md space-y-3">
              <p className="text-xs text-[#9AA6B2] leading-relaxed">
                Connect Google Drive to upload your Isle of Aurum 3D asset packs into an{' '}
                <span className="text-[#E6D5B8] font-medium">Isle of Aurum 3D Assets</span> folder.
                Only files created by this app are accessed.
              </p>
              <GoogleSignInButton
                onClick={onDriveSignIn}
                disabled={driveIsSigningIn}
                label={driveIsSigningIn ? 'Signing in...' : 'Sign in with Google'}
              />
              {driveAuthNotice && (
                <p className="text-[11px] text-[#F2B8B5] leading-snug">{driveAuthNotice}</p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Signed-in account & folder bar */}
              <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#10161C] border border-[#E6D5B8]/10 rounded-md text-xs">
                <div className="min-w-0">
                  <div className="text-[#F4EFE6] font-medium truncate">
                    {driveUser.displayName || driveUser.email}
                  </div>
                  {driveUser.displayName && driveUser.email && (
                    <div className="text-[11px] text-[#8D99A6] truncate">{driveUser.email}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {driveFolderUrl && (
                    <a
                      href={driveFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#E6D5B8] hover:bg-white/5 rounded transition-colors"
                      title="Open folder in Google Drive"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      Open
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={onDriveRefresh}
                    disabled={driveLoading || isBusy}
                    aria-label="Refresh Google Drive files"
                    className="p-1.5 text-[#9AA6B2] hover:text-[#F4EFE6] hover:bg-white/5 rounded transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${driveLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Upload actions */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onDriveUploadAllZip}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#263341] hover:bg-[#2F3F50] border border-[#E6D5B8]/35 disabled:opacity-60 rounded-md text-left transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-[#F4EFE6] whitespace-nowrap">
                    <CloudUpload className="w-4 h-4 text-[#E6D5B8] shrink-0" />
                    Send All 11 Packs (.zip)
                  </span>
                  <span className="text-[11px] font-mono text-[#C7B390]">Google Drive</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onDriveUploadPackZip}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-xs font-medium text-[#EAECEF] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <FolderArchive className="w-3.5 h-3.5 text-[#C7B390] shrink-0" />
                    This Pack .zip
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={onDriveUploadMainGlb}
                    className="flex items-center justify-center gap-1.5 px-2.5 py-2 bg-[#1A222B] hover:bg-[#222C38] border border-[#E6D5B8]/12 disabled:opacity-60 rounded-md text-xs font-medium text-[#EAECEF] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Box className="w-3.5 h-3.5 text-[#C7B390] shrink-0" />
                    This .glb Only
                  </button>
                </div>
              </div>

              {lastUploadedFile && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#162C26] border border-[#5FB89A]/35 rounded-md text-xs text-[#D7F5EA]">
                  <span className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-[#6CC09B] shrink-0" />
                    <span className="truncate">Saved: {lastUploadedFile.name}</span>
                  </span>
                  {lastUploadedFile.webViewLink && (
                    <a
                      href={lastUploadedFile.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#AEE8CE] hover:underline shrink-0"
                    >
                      View
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}

              {driveError && (
                <div className="px-3 py-2 bg-[#3A1F1F] border border-[#D46B6B]/40 rounded-md text-xs text-[#FFD7D7] space-y-2">
                  <p>{driveError}</p>
                  <button
                    type="button"
                    onClick={onDriveRefresh}
                    className="text-[11px] font-medium text-[#FFD7D7] underline cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Real uploaded files list */}
              <div className="space-y-1.5">
                <div className="text-[11px] text-[#8D99A6] font-medium">
                  Uploaded in your Drive folder
                </div>
                {driveLoading ? (
                  <div className="space-y-1.5">
                    <div className="h-9 bg-[#1A222B] rounded animate-pulse" />
                    <div className="h-9 bg-[#1A222B] rounded animate-pulse" />
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="px-3 py-3 bg-[#10161C] border border-[#E6D5B8]/10 rounded-md text-[11px] text-[#8D99A6]">
                    No files uploaded to this folder yet.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E6D5B8]/10 border border-[#E6D5B8]/10 rounded-md bg-[#10161C] max-h-48 overflow-y-auto aurum-scroll">
                    {driveFiles.map((file) => (
                      <div
                        key={file.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-[#EAECEF] truncate">{file.name}</div>
                          <div className="text-[10px] text-[#8D99A6] font-mono tabular-nums">
                            {file.size ? formatBytes(Number(file.size)) : 'Saved'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {file.webViewLink && (
                            <a
                              href={file.webViewLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open ${file.name} in Google Drive`}
                              className="p-1.5 text-[#C7B390] hover:text-[#F4EFE6] hover:bg-white/5 rounded transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setFilePendingDelete(file)}
                            aria-label={`Delete ${file.name} from Google Drive`}
                            className="p-1.5 text-[#9AA6B2] hover:text-[#E07A7A] hover:bg-white/5 rounded transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Fresh-Scene GLB Reimport Verification */}
        <section className="space-y-3 pt-2 border-t border-[#E6D5B8]/10">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-medium text-[#D8DEE4]">Fresh-Scene Reimport Check</h3>
            <button
              type="button"
              disabled={isBusy}
              onClick={onVerifyGlb}
              className="px-3 py-1.5 text-xs font-medium text-[#11161C] bg-[#C7B390] hover:bg-[#E6D5B8] disabled:opacity-60 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              {report ? 'Re-verify GLB' : 'Run Verification'}
            </button>
          </div>

          {!report && !busyAction && (
            <p className="text-xs text-[#8D99A6] leading-relaxed">
              Exports the binary GLB, reimports it into a fresh Three.js scene, and verifies meter scale, embedded textures, named groups, doorway clearances, stair landings, and the complete walking route.
            </p>
          )}

          {report && (
            <div className="space-y-3">
              {/* Summary metrics strip */}
              <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-[#0E1318] rounded-md border border-[#E6D5B8]/10 font-mono text-[11px] tabular-nums">
                <div>
                  <div className="text-[#8D99A6]">Meshes</div>
                  <div className="text-[#F4EFE6] text-sm">{report.meshCount}</div>
                </div>
                <div>
                  <div className="text-[#8D99A6]">Triangles</div>
                  <div className="text-[#F4EFE6] text-sm">{report.triangleCount.toLocaleString()}</div>
                </div>
                <div>
                  <div className="text-[#8D99A6]">Maps</div>
                  <div className="text-[#F4EFE6] text-sm">{report.embeddedTextureCount}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={onTogglePreviewReimport}
                className={`w-full py-2 px-3 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  previewingReimport
                    ? 'bg-[#213B35] border-[#5FB89A]/50 text-[#D7F5EA]'
                    : 'bg-[#1A222B] border-[#E6D5B8]/12 text-[#D8DEE4] hover:bg-[#222C38]'
                }`}
              >
                {previewingReimport
                  ? 'Viewing Fresh Reimported GLB (Click to return)'
                  : 'Inspect Fresh Reimported GLB in Viewport'}
              </button>

              <div className="divide-y divide-[#E6D5B8]/10 border-t border-b border-[#E6D5B8]/10">
                {report.checks.map((ch) => (
                  <div key={ch.id} className="py-2.5 flex items-start gap-2.5">
                    {ch.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#6CC09B] shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#E07A7A] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#EAECEF] leading-snug">
                        {ch.label}
                      </div>
                      <div className="text-[11px] text-[#8D99A6] leading-snug mt-0.5">
                        {ch.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Architecture Checklist Summary */}
        <section className="space-y-2 pt-2 border-t border-[#E6D5B8]/10">
          <h3 className="text-xs font-medium text-[#D8DEE4]">Pack Contents</h3>
          <ul className="space-y-1.5 text-xs text-[#9AA6B2] leading-relaxed">
            {spec.summaryPoints.map((pt, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true" className="text-[#C7B390] shrink-0">·</span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Explicit confirmation dialog before deleting a user's Google Drive file */}
      {filePendingDelete && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="Confirm file deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        >
          <div className="w-full max-w-sm bg-[#171E26] border border-[#E6D5B8]/20 rounded-md p-5 space-y-4 shadow-2xl">
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-medium text-[#F4EFE6]">
                Delete file from Google Drive?
              </h3>
              <p className="text-xs text-[#9AA6B2] leading-relaxed">
                This will permanently remove{' '}
                <span className="text-[#EAECEF] font-medium break-all">
                  {filePendingDelete.name}
                </span>{' '}
                from your Google Drive folder. This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setFilePendingDelete(null)}
                className="px-3 py-1.5 text-xs font-medium text-[#C2CBD4] hover:text-[#F4EFE6] bg-[#1F2A35] hover:bg-[#2A3745] rounded transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = filePendingDelete;
                  setFilePendingDelete(null);
                  onDriveDeleteFile(target);
                }}
                className="px-3 py-1.5 text-xs font-semibold text-[#11161C] bg-[#E07A7A] hover:bg-[#E89191] rounded transition-colors cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
