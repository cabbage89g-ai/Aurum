export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  createdTime?: string;
  webViewLink?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Your Google Drive session expired. Please sign in again.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';
const AURUM_FOLDER_NAME = 'Isle of Aurum 3D Assets';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function checkResponse(res: Response): Promise<Response> {
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  if (!res.ok) {
    let message = `Google Drive request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      if (data?.error?.message) {
        message = data.error.message;
      }
    } catch {
      // Keep default status message
    }
    throw new Error(message);
  }
  return res;
}

export async function findOrCreateAurumFolder(accessToken: string): Promise<{
  id: string;
  webViewLink?: string;
}> {
  const q = encodeURIComponent(
    `name = '${AURUM_FOLDER_NAME}' and mimeType = '${FOLDER_MIME}' and trashed = false`,
  );
  const searchRes = await checkResponse(
    await fetch(`${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name,webViewLink)&pageSize=5`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),
  );
  const searchData = (await searchRes.json()) as { files?: Array<{ id: string; webViewLink?: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0];
  }

  const createRes = await checkResponse(
    await fetch(`${DRIVE_API_BASE}/files?fields=id,name,webViewLink`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: AURUM_FOLDER_NAME,
        mimeType: FOLDER_MIME,
      }),
    }),
  );
  return (await createRes.json()) as { id: string; webViewLink?: string };
}

export async function listAurumDriveFiles(accessToken: string): Promise<{
  folderId: string;
  folderUrl?: string;
  files: DriveFileItem[];
}> {
  const folder = await findOrCreateAurumFolder(accessToken);
  const q = encodeURIComponent(`'${folder.id}' in parents and trashed = false`);
  const fields = encodeURIComponent('files(id,name,mimeType,size,createdTime,webViewLink)');
  const res = await checkResponse(
    await fetch(
      `${DRIVE_API_BASE}/files?q=${q}&fields=${fields}&orderBy=createdTime%20desc&pageSize=30`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    ),
  );
  const data = (await res.json()) as { files?: DriveFileItem[] };
  return {
    folderId: folder.id,
    folderUrl: folder.webViewLink,
    files: data.files ?? [],
  };
}

/**
 * Uses Google Drive resumable upload so large 2K GLBs and master ZIP archives
 * upload reliably with live percentage progress.
 */
export async function uploadFileToDriveResumable(
  accessToken: string,
  blob: Blob,
  fileName: string,
  mimeType: string,
  parentFolderId: string,
  onProgress?: (percent: number) => void,
): Promise<DriveFileItem> {
  const initRes = await checkResponse(
    await fetch(
      `${DRIVE_UPLOAD_BASE}/files?uploadType=resumable&fields=id,name,mimeType,size,createdTime,webViewLink`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json; charset=UTF-8',
          'X-Upload-Content-Type': mimeType,
          'X-Upload-Content-Length': String(blob.size),
        },
        body: JSON.stringify({
          name: fileName,
          parents: [parentFolderId],
        }),
      },
    ),
  );

  const uploadUrl = initRes.headers.get('Location');
  if (!uploadUrl) {
    throw new Error('Google Drive did not return an upload session URL.');
  }

  return new Promise<DriveFileItem>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(new DriveAuthError());
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as DriveFileItem);
        } catch {
          reject(new Error('Unexpected response after Google Drive upload.'));
        }
        return;
      }
      let message = `Upload failed (${xhr.status})`;
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: { message?: string } };
        if (parsed?.error?.message) message = parsed.error.message;
      } catch {
        // Keep default status message
      }
      reject(new Error(message));
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading to Google Drive.'));
    };

    xhr.send(blob);
  });
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  await checkResponse(res);
}
